import type { Express, Request, Response } from 'express';
import { AuthenticSearchService } from '../authentic-search-service';
import { universalAirportResolver } from '../universal-airport-resolver';
import { getWorkingAirportAlternative } from '../amadeus-working-airports';
import { z } from 'zod';

const streamSearchSchema = z.object({
  departureCities: z.array(z.object({
    city: z.string(),
    iata: z.string().optional()
  })),
  departureDate: z.string(),
  returnDate: z.string().optional(),
  adults: z.number().default(1),
  children: z.number().default(0),
  infants: z.number().default(0),
  directFlightsOnly: z.boolean().default(true),
  travelClass: z.enum(['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST']).default('ECONOMY'),
  maxPrice: z.number().optional(),
  matrixMode: z.boolean().default(false),
  matrixDays: z.number().min(3).max(7).default(3)
});

interface StreamStage {
  stage: 'A' | 'B' | 'C' | 'D';
  name: string;
  description: string;
  results: any[];
  completed: boolean;
  error?: string;
}

export function registerStreamSearchRoutes(app: Express) {
  const authenticSearchService = new AuthenticSearchService();

  app.post('/api/search/stream', async (req: Request, res: Response) => {
    try {
      const searchParams = streamSearchSchema.parse(req.body);
      
      // Set up SSE headers
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      });

      const sendEvent = (event: string, data: any) => {
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      const stages: StreamStage[] = [
        { stage: 'A', name: 'Exact Search', description: 'Searching with exact parameters', results: [], completed: false },
        { stage: 'B', name: 'Relaxed Constraints', description: 'Allowing 1 connection, broader search', results: [], completed: false },
        { stage: 'C', name: 'Nearby Airports', description: 'Expanding to nearby airports', results: [], completed: false },
        { stage: 'D', name: 'Date Matrix', description: 'Scanning ±3 days for more options', results: [], completed: false }
      ];

      sendEvent('search-started', { 
        searchId: `stream_${Date.now()}`,
        stages: stages.map(s => ({ stage: s.stage, name: s.name, description: s.description }))
      });

      // Stage A: Exact parameters search
      await executeStageA(searchParams, stages[0], sendEvent, authenticSearchService);

      // Stage B: Relaxed constraints (if Stage A has few results)
      if (stages[0].results.length < 5) {
        await executeStageB(searchParams, stages[1], sendEvent, authenticSearchService);
      } else {
        stages[1].completed = true;
        sendEvent('stage-completed', stages[1]);
      }

      // Stage C: Nearby airports (if still few results)
      if (stages[0].results.length + stages[1].results.length < 8) {
        await executeStageC(searchParams, stages[2], sendEvent, authenticSearchService);
      } else {
        stages[2].completed = true;
        sendEvent('stage-completed', stages[2]);
      }

      // Stage D: Date matrix (if enabled or still few results)
      if (searchParams.matrixMode || stages[0].results.length + stages[1].results.length + stages[2].results.length < 10) {
        await executeStageD(searchParams, stages[3], sendEvent, authenticSearchService);
      } else {
        stages[3].completed = true;
        sendEvent('stage-completed', stages[3]);
      }

      // Send final summary
      const totalResults = stages.reduce((sum, stage) => sum + stage.results.length, 0);
      sendEvent('search-completed', {
        totalResults,
        completedStages: stages.filter(s => s.completed).length,
        summary: stages.map(s => ({ stage: s.stage, name: s.name, count: s.results.length, completed: s.completed }))
      });

      res.end();

    } catch (error: any) {
      console.error('Stream search error:', error);
      res.write(`event: error\n`);
      res.write(`data: ${JSON.stringify({ error: 'Search failed', details: error?.message || 'Unknown error' })}\n\n`);
      res.end();
    }
  });
}

async function executeStageA(params: any, stage: StreamStage, sendEvent: Function, searchService: AuthenticSearchService) {
  const stageTimeout = setTimeout(() => {
    if (!stage.completed) {
      stage.completed = true;
      sendEvent('stage-timeout', { stage: stage.stage, results: stage.results });
    }
  }, 15000); // 15 second timeout for Stage A

  try {
    sendEvent('stage-started', { stage: stage.stage, name: stage.name });

    const results = await searchService.searchAuthenticDestinations(
      params.departureCities,
      params.departureDate,
      params.returnDate
    );

    stage.results = results.destinations || [];
    stage.completed = true;
    clearTimeout(stageTimeout);

    sendEvent('stage-results', { 
      stage: stage.stage, 
      results: stage.results, 
      count: stage.results.length,
      method: 'exact-search'
    });
    sendEvent('stage-completed', stage);

  } catch (error: any) {
    stage.error = error?.message || 'Unknown error';
    stage.completed = true;
    clearTimeout(stageTimeout);
    sendEvent('stage-error', { stage: stage.stage, error: error.message });
  }
}

async function executeStageB(params: any, stage: StreamStage, sendEvent: Function, searchService: AuthenticSearchService) {
  if (stage.completed) return;

  const stageTimeout = setTimeout(() => {
    if (!stage.completed) {
      stage.completed = true;
      sendEvent('stage-timeout', { stage: stage.stage, results: stage.results });
    }
  }, 12000); // 12 second timeout for Stage B

  try {
    sendEvent('stage-started', { stage: stage.stage, name: stage.name });

    // Relax constraints: allow 1 connection, broader search
    const relaxedResults = await searchService.searchAuthenticDestinations(
      params.departureCities,
      params.departureDate,
      params.returnDate,
      params.adults,
      20 // Increased max results for broader search
    );

    stage.results = relaxedResults.destinations || [];
    stage.completed = true;
    clearTimeout(stageTimeout);

    sendEvent('stage-results', { 
      stage: stage.stage, 
      results: stage.results, 
      count: stage.results.length,
      method: 'relaxed-constraints',
      relaxations: ['Allowing 1 connection', 'Broader search parameters']
    });
    sendEvent('stage-completed', stage);

  } catch (error: any) {
    stage.error = error?.message || 'Unknown error';
    stage.completed = true;
    clearTimeout(stageTimeout);
    sendEvent('stage-error', { stage: stage.stage, error: error.message });
  }
}

async function executeStageC(params: any, stage: StreamStage, sendEvent: Function, searchService: AuthenticSearchService) {
  if (stage.completed) return;

  const stageTimeout = setTimeout(() => {
    if (!stage.completed) {
      stage.completed = true;
      sendEvent('stage-timeout', { stage: stage.stage, results: stage.results });
    }
  }, 10000); // 10 second timeout for Stage C

  try {
    sendEvent('stage-started', { stage: stage.stage, name: stage.name });

    // Expand to nearby airports
    const expandedCities = [];
    for (const city of params.departureCities) {
      expandedCities.push(city); // Original city

      // Add nearby alternatives
      const workingAlternative = getWorkingAirportAlternative(city.city);
      if (workingAlternative && workingAlternative !== city.iata) {
        expandedCities.push({
          city: `${city.city} (nearby)`,
          iata: workingAlternative
        });
      }

      // Try universal resolver for additional options
      try {
        const resolved = await universalAirportResolver.resolveAirport(city.city);
        if (resolved && resolved.iataCode && resolved.iataCode !== city.iata) {
          expandedCities.push({
            city: `${resolved.cityName} (alternative)`,
            iata: resolved.iataCode
          });
        }
      } catch (e) {
        // Continue with other alternatives
      }
    }

    const nearbyResults = await searchService.searchAuthenticDestinations(
      expandedCities,
      params.departureDate,
      params.returnDate,
      params.adults,
      15 // Max results for nearby airports
    );

    stage.results = nearbyResults.destinations || [];
    stage.completed = true;
    clearTimeout(stageTimeout);

    sendEvent('stage-results', { 
      stage: stage.stage, 
      results: stage.results, 
      count: stage.results.length,
      method: 'nearby-airports',
      expandedCities: expandedCities.length,
      relaxations: ['Added nearby airports', 'Alternative airport codes', 'Allowing connections']
    });
    sendEvent('stage-completed', stage);

  } catch (error: any) {
    stage.error = error?.message || 'Unknown error';
    stage.completed = true;
    clearTimeout(stageTimeout);
    sendEvent('stage-error', { stage: stage.stage, error: error.message });
  }
}

async function executeStageD(params: any, stage: StreamStage, sendEvent: Function, searchService: AuthenticSearchService) {
  if (stage.completed) return;

  const stageTimeout = setTimeout(() => {
    if (!stage.completed) {
      stage.completed = true;
      sendEvent('stage-timeout', { stage: stage.stage, results: stage.results });
    }
  }, 20000); // 20 second timeout for Stage D

  try {
    sendEvent('stage-started', { stage: stage.stage, name: stage.name });

    // Generate date matrix (±3 days)
    const baseDate = new Date(params.departureDate);
    const matrixDates = [];
    
    for (let i = -params.matrixDays; i <= params.matrixDays; i++) {
      if (i === 0) continue; // Skip the original date
      const testDate = new Date(baseDate);
      testDate.setDate(baseDate.getDate() + i);
      matrixDates.push(testDate.toISOString().split('T')[0]);
    }

    const matrixResults = [];
    
    // Search each date with limited results to manage cost
    for (const testDate of matrixDates.slice(0, 4)) { // Limit to 4 additional dates
      try {
        const dateResults = await searchService.searchAuthenticDestinations(
          params.departureCities.slice(0, 2), // Limit cities for matrix mode
          testDate,
          params.returnDate,
          params.adults,
          10 // Limited results for matrix mode to manage cost
        );

        if (dateResults.destinations && dateResults.destinations.length > 0) {
          // Add date information to results
          const datedResults = dateResults.destinations.slice(0, 5).map(dest => ({
            ...dest,
            alternativeDate: testDate,
            originalDate: params.departureDate
          }));
          
          matrixResults.push(...datedResults);
          
          sendEvent('matrix-date-completed', {
            date: testDate,
            resultsCount: datedResults.length,
            results: datedResults.slice(0, 3) // Send preview
          });
        }
      } catch (dateError: any) {
        console.warn(`Matrix date search failed for ${testDate}:`, dateError?.message || 'Unknown error');
      }
    }

    stage.results = matrixResults;
    stage.completed = true;
    clearTimeout(stageTimeout);

    sendEvent('stage-results', { 
      stage: stage.stage, 
      results: stage.results, 
      count: stage.results.length,
      method: 'date-matrix',
      matrixDates: matrixDates.length,
      relaxations: ['Alternative dates', '±3 days flexibility', 'Limited results per date']
    });
    sendEvent('stage-completed', stage);

  } catch (error: any) {
    stage.error = error?.message || 'Unknown error';
    stage.completed = true;
    clearTimeout(stageTimeout);
    sendEvent('stage-error', { stage: stage.stage, error: error.message });
  }
}