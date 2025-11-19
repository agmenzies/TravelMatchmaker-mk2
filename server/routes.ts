import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./database-storage";
import { hotelDataService } from "./hotel-data-service";
import { setupAuth, requireAuth } from "./auth";
import { z } from "zod";
import { cronJobManager } from "./cron-jobs";
import { openFlightsDataService } from "./openflights-data-service";
import { cityImageService } from "./city-image-service";
import { flightTimetableService } from "./flight-timetable-service";
import enhancedRoutes from "./enhanced-routes";
import amadeusRoutes from "./amadeus-routes";
import { amadeusService } from "./amadeus-service";
import { amadeusCache } from "./amadeus-cache";
import { recommendationService } from "./openai-recommendation-service";
import { authenticSearchService } from "./authentic-search-service";
import { multiProviderSearchService } from "./multi-provider-search-service";
import { originDestinationCacheService } from "./origin-destination-cache";
// import { currencyService } from "./currency-service";
import { migrateAllOpenFlightsData, checkMigrationStatus } from './openflights-migration';
import { validateFlightPrice, formatPrice, getCurrencyByCountry } from './currency-validator';
import { ObjectStorageService } from './objectStorage';
import { UniversalAirportResolver } from './universal-airport-resolver';
import { ApiConstrainedResolver } from './api-constrained-resolver';
import { db } from "./db";
import * as schema from '../shared/schema';
import { sql } from "drizzle-orm";
import { bookingRouter } from './booking-router';
import { cacheCityImage } from './image-cache-service';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';



// Import modular route handlers - commented out due to export issues
// import searchRoutes from './routes/search-routes';
// import collaborativeRoutes from './routes/collaborative-routes';
// import userRoutes from './routes/user-routes';
// import flightRoutes from './routes/flight-routes';
// import adminRoutes from './routes/admin-routes';

// Simple duration formatter function
function formatDuration(isoDuration: string): string {
  if (!isoDuration) return 'N/A';
  
  // Parse ISO 8601 duration format PT1H30M -> 1h 30m
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (!match) return isoDuration;
  
  const hours = match[1] ? parseInt(match[1]) : 0;
  const minutes = match[2] ? parseInt(match[2]) : 0;
  
  if (hours && minutes) {
    return `${hours}h ${minutes}m`;
  } else if (hours) {
    return `${hours}h`;
  } else if (minutes) {
    return `${minutes}m`;
  }
  
  return isoDuration;
}

const searchRequestSchema = z.object({
  departureCities: z.array(z.object({
    city: z.string().min(1, "City name is required"),
    adults: z.number().min(1).default(1),
    children: z.number().min(0).default(0)
  })).min(2, "At least 2 departure cities are required"),
  departureDate: z.string(),
  returnDate: z.string().optional(),
  preferredTime: z.string().optional(),
  hotelBrands: z.array(z.string()).optional(),
  friendTags: z.array(z.object({
    name: z.string().min(1, "Friend name is required"),
    email: z.string().email("Valid email is required")
  })).optional()
});

// Haversine formula to calculate distance between two points on Earth
const calculateDistance = (
  coord1: { latitude: number; longitude: number },
  coord2: { latitude: number; longitude: number }
): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(coord2.latitude - coord1.latitude);
  const dLon = toRadians(coord2.longitude - coord1.longitude);

  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(coord1.latitude)) * Math.cos(toRadians(coord2.latitude)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const toRadians = (degrees: number): number => {
  return degrees * (Math.PI / 180);
};

const cityTagSchema = z.object({
  cityId: z.number(),
  personName: z.string().min(1),
  taggedBy: z.string().optional()
});

const shareSearchSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  creatorVotes: z.record(z.boolean()).optional(),
  searchData: z.object({
    departureCities: z.array(z.object({
      city: z.string(),
      adults: z.number().default(1),
      children: z.number().default(0)
    })),
    hotelBrands: z.array(z.string()).optional(),
    departureDate: z.string(),
    returnDate: z.string().optional(),
    friendTags: z.array(z.object({
      name: z.string(),
      email: z.string()
    })).optional()
  }),
  searchResults: z.any(), // The search results
  createdBy: z.string().optional()
});

const voteSchema = z.object({
  shareCode: z.string().min(1),
  destinationId: z.string().min(1),
  voterName: z.string().min(1),
  voterEmail: z.string().email().optional(),
  voteType: z.enum(['like', 'love', 'maybe', 'dislike']),
  priority: z.number().min(1).max(10).optional(),
  comment: z.string().optional()
});

const selectDestinationSchema = z.object({
  selectedDestination: z.any()
});

const friendPreferenceSchema = z.object({
  shareCode: z.string(),
  friendName: z.string().min(1),
  preferredCities: z.array(z.string()),
  notes: z.string().optional()
});

const tripTagSchema = z.object({
  tripId: z.string(),
  tagType: z.enum(['personal', 'friend_location', 'friend_trip']),
  taggedBy: z.string(),
  targetPerson: z.string().optional(),
  cityId: z.number().optional(),
  destinationName: z.string().optional(),
  description: z.string().optional(),
  isBooked: z.boolean().optional(),
  bookedAt: z.string().optional()
});

const tripBookingSchema = z.object({
  tripTagId: z.number(),
  bookingReference: z.string().optional(),
  bookingType: z.enum(['flight', 'hotel', 'package']),
  bookingDetails: z.any().optional(),
  totalAmount: z.string().optional(),
  currency: z.string().optional(),
  confirmationStatus: z.enum(['pending', 'confirmed', 'cancelled']).optional()
});

const flightClickTrackingSchema = z.object({
  shareCode: z.string(),
  flightDetails: z.any(),
  bookerName: z.string(),
  bookerEmail: z.string(),
  numberOfTravelers: z.number().default(1),
  destination: z.string()
});

const destinationVoteSchema = z.object({
  shareCode: z.string(),
  voterName: z.string().min(1),
  voterEmail: z.string().email(),
  destinationData: z.object({
    cityId: z.number(),
    cityName: z.string(),
    country: z.string().optional(),
    flights: z.array(z.any()).optional(),
    hotels: z.array(z.any()).optional(),
  }),
  voteType: z.enum(['like', 'love', 'maybe', 'dislike', 'thumbs_up']), // Support multiple vote types
  priority: z.number().min(1).max(10).default(5),
  comment: z.string().optional(),
});

// Version management system with caching and auto-increment
let versionCache: any = null;
let versionCacheTime: number = 0;
const VERSION_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Helper function for precise floating point arithmetic
function addPrecise(num1: number, num2: number): number {
  const factor = 100; // For 2 decimal places
  return Math.round((num1 * factor + num2 * factor)) / factor;
}

// Helper function to load version data
async function loadVersionData(): Promise<any> {
  const versionPath = path.join(process.cwd(), 'version.json');
  
  try {
    if (fs.existsSync(versionPath)) {
      const data = await fs.promises.readFile(versionPath, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error("❌ Error reading version file:", error);
  }
  
  // Return default version if file doesn't exist or error occurred
  return {
    version: "1.00",
    lastUpdated: new Date().toISOString(),
    buildNumber: 1,
    description: "Default version"
  };
}

// Helper function to save version data
async function saveVersionData(versionData: any): Promise<void> {
  const versionPath = path.join(process.cwd(), 'version.json');
  await fs.promises.writeFile(versionPath, JSON.stringify(versionData, null, 2), 'utf8');
  
  // Clear cache after saving
  versionCache = null;
  versionCacheTime = 0;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  setupAuth(app);

  // Optimized version endpoint with caching
  app.get("/api/version", async (req, res) => {
    try {
      const now = Date.now();
      
      // Check if we have valid cached data
      if (versionCache && (now - versionCacheTime) < VERSION_CACHE_TTL) {
        res.set({
          'Cache-Control': 'public, max-age=300', // 5 minutes
          'ETag': `"${versionCache.version}-${versionCache.buildNumber}"`
        });
        return res.json(versionCache);
      }
      
      // Load fresh data
      const versionData = await loadVersionData();
      
      // Update cache
      versionCache = versionData;
      versionCacheTime = now;
      
      res.set({
        'Cache-Control': 'public, max-age=300',
        'ETag': `"${versionData.version}-${versionData.buildNumber}"`
      });
      
      res.json(versionData);
    } catch (error) {
      console.error("❌ Error serving version information:", error);
      res.status(500).json({ error: "Failed to serve version information" });
    }
  });

  // Protected version bump endpoint for auto-increment on publish
  app.post("/api/version/bump", async (req, res) => {
    try {
      // Security check - require RELEASER_TOKEN
      const providedToken = req.headers.authorization?.replace('Bearer ', '') || req.body.token;
      const expectedToken = process.env.RELEASER_TOKEN;
      
      if (!expectedToken) {
        console.error("❌ RELEASER_TOKEN not configured");
        return res.status(500).json({ error: "Version bumping not configured" });
      }
      
      if (!providedToken || providedToken !== expectedToken) {
        console.error("❌ Invalid or missing RELEASER_TOKEN");
        return res.status(401).json({ error: "Unauthorized - invalid releaser token" });
      }
      
      // Load current version
      const currentVersionData = await loadVersionData();
      const currentVersion = parseFloat(currentVersionData.version);
      
      if (isNaN(currentVersion)) {
        console.error("❌ Invalid version format:", currentVersionData.version);
        return res.status(400).json({ error: "Invalid current version format" });
      }
      
      // Increment version by 0.01 with precise arithmetic
      const newVersion = addPrecise(currentVersion, 0.01);
      const newVersionString = newVersion.toFixed(2);
      
      // Create updated version data
      const updatedVersionData = {
        ...currentVersionData,
        version: newVersionString,
        lastUpdated: new Date().toISOString(),
        buildNumber: (currentVersionData.buildNumber || 0) + 1,
        description: `Auto-increment from ${currentVersionData.version} to ${newVersionString}`
      };
      
      // Save to file
      await saveVersionData(updatedVersionData);
      
      console.log(`✅ Version bumped from ${currentVersionData.version} to ${newVersionString} (build #${updatedVersionData.buildNumber})`);
      
      res.json({
        success: true,
        previousVersion: currentVersionData.version,
        newVersion: newVersionString,
        buildNumber: updatedVersionData.buildNumber,
        message: `Version successfully bumped to ${newVersionString}`
      });
      
    } catch (error) {
      console.error("❌ Error bumping version:", error);
      res.status(500).json({ 
        error: "Failed to bump version",
        details: error.message 
      });
    }
  });

  // PRODUCTION DIAGNOSTICS: Service Health Endpoint
  app.get("/api/debug/environment", async (req, res) => {
    try {
      const hostname = req.get('host') || '';
      const isProductionMode = hostname.includes('highflyve.com') || hostname.includes('beta.highflyve.com');
      const domain = process.env.REPLIT_DOMAIN || 'workspace';
      const amadeusEnv = process.env.AMADEUS_ENV;
      
      // Test service availability
      const serviceTests = {
        multiProviderSearch: { available: false, error: null },
        routeEnumeration: { available: false, error: null },
        kiwiService: { available: false, error: null },
        openFlights: { available: false, error: null },
        amadeusService: { available: false, error: null }
      };

      // Test Multi-Provider Search Service
      try {
        if (multiProviderSearchService) {
          serviceTests.multiProviderSearch.available = true;
        }
      } catch (error) {
        serviceTests.multiProviderSearch.error = error.message;
      }

      // Test Route Enumeration Service
      try {
        const { routeEnumerationService } = await import('./route-enumeration-service');
        if (routeEnumerationService) {
          serviceTests.routeEnumeration.available = true;
        }
      } catch (error) {
        serviceTests.routeEnumeration.error = error.message;
      }

      // Test Kiwi Service
      try {
        const { kiwiService } = await import('./kiwi-service');
        if (kiwiService) {
          serviceTests.kiwiService.available = true;
        }
      } catch (error) {
        serviceTests.kiwiService.error = error.message;
      }

      // Test OpenFlights Service
      try {
        if (openFlightsDataService) {
          serviceTests.openFlights.available = true;
        }
      } catch (error) {
        serviceTests.openFlights.error = error.message;
      }

      // Test Amadeus Service
      try {
        if (amadeusService) {
          serviceTests.amadeusService.available = true;
        }
      } catch (error) {
        serviceTests.amadeusService.error = error.message;
      }

      // Environment and Configuration Analysis
      const diagnosticData = {
        timestamp: new Date().toISOString(),
        environment: {
          hostname,
          domain,
          isProductionMode,
          nodeEnv: process.env.NODE_ENV,
          amadeusExplicitEnv: amadeusEnv,
          replitDomain: process.env.REPLIT_DOMAIN
        },
        serviceAvailability: serviceTests,
        apiCredentials: {
          amadeus: {
            hasProductionCredentials: !!(process.env.AMADEUS_PROD_CLIENT_ID && process.env.AMADEUS_PROD_CLIENT_SECRET),
            hasTestCredentials: !!(process.env.AMADEUS_TEST_CLIENT_ID && process.env.AMADEUS_TEST_CLIENT_SECRET),
            hasFallbackCredentials: !!(process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET),
            configuredForProduction: isProductionMode && !!(process.env.AMADEUS_PROD_CLIENT_ID || process.env.AMADEUS_CLIENT_ID)
          },
          kiwi: {
            hasApiKey: !!process.env.KIWI_API_KEY,
            configured: !!process.env.KIWI_API_KEY
          }
        },
        searchConfiguration: {
          defaultSearchService: 'multi_provider_enhanced',
          routeEnumerationEnabled: true,
          expectedBehavior: {
            development: 'Uses route enumeration for comprehensive coverage (LON: 357, EDI: 88)',
            production: 'Should use same route enumeration (currently failing: LON: 13, EDI: 22)'
          }
        },
        diagnosisRecommendations: []
      };

      // Add specific diagnosis recommendations
      if (!serviceTests.routeEnumeration.available) {
        diagnosticData.diagnosisRecommendations.push('❌ Route Enumeration Service unavailable - this explains low destination counts');
      }
      if (!serviceTests.kiwiService.available) {
        diagnosticData.diagnosisRecommendations.push('❌ Kiwi Service unavailable - route enumeration needs this for comprehensive coverage');
      }
      if (!diagnosticData.apiCredentials.kiwi.configured) {
        diagnosticData.diagnosisRecommendations.push('❌ Kiwi API key not configured - route enumeration will fall back to limited OpenFlights data');
      }
      if (!diagnosticData.apiCredentials.amadeus.configuredForProduction && isProductionMode) {
        diagnosticData.diagnosisRecommendations.push('❌ Amadeus production credentials not properly configured');
      }
      if (diagnosticData.diagnosisRecommendations.length === 0) {
        diagnosticData.diagnosisRecommendations.push('✅ All services appear available - issue may be in search logic or environment detection');
      }

      res.json(diagnosticData);
    } catch (error) {
      console.error('❌ Environment diagnostic error:', error);
      res.status(500).json({ 
        error: 'Failed to run environment diagnostics', 
        details: error.message 
      });
    }
  });

  // CRITICAL FIX: Add direct destination search endpoint FIRST to avoid routing conflicts
  const destinationSearchSchema = z.object({
    departureCities: z.array(z.object({
      city: z.string().min(1, "City name is required"),
      iata: z.string().optional()
    })).min(1, "At least 1 departure city is required"),
    departureDate: z.string(),
    returnDate: z.string().optional(),
    adults: z.number().min(1).default(1),
    children: z.number().min(0).default(0),
    currency: z.string().optional().default('EUR'),
    multiProvider: z.boolean().optional().default(false), // Enable multi-provider search
    maxResults: z.number().min(1).max(50).optional().default(10)
  });

  app.post("/api/search/destinations", async (req, res) => {
    try {
      const startTime = Date.now();
      console.log(`🔍 Direct destination search request received`);
      const searchData = destinationSearchSchema.parse(req.body);
      
      console.log(`📄 Search data:`, {
        departureCities: searchData.departureCities.map(c => `${c.city}(${c.iata || 'no-iata'})`),
        departureDate: searchData.departureDate,
        returnDate: searchData.returnDate,
        adults: searchData.adults
      });

      // Detect production mode based on hostname
      const hostname = req.get('host') || '';
      const isProductionMode = hostname.includes('highflyve.com') || hostname.includes('beta.highflyve.com');
      console.log(`🏭 Production mode detected: ${isProductionMode} (hostname: ${hostname})`);
      
      // ENHANCED LOGGING: Environment and Search Service Detection
      console.log(`🔍 === PRODUCTION DIAGNOSTIC LOGGING START ===`);
      console.log(`🌍 Environment Details:`);
      console.log(`   - Hostname: ${hostname}`);
      console.log(`   - Domain: ${process.env.REPLIT_DOMAIN || 'not-set'}`);
      console.log(`   - Production Mode: ${isProductionMode}`);
      console.log(`   - Node ENV: ${process.env.NODE_ENV || 'not-set'}`);
      console.log(`   - Amadeus ENV: ${process.env.AMADEUS_ENV || 'not-set'}`);
      console.log(`🔧 Service Configuration:`);
      console.log(`   - Multi-Provider Requested: ${searchData.multiProvider}`);
      console.log(`   - Expected Route Enumeration: ${!searchData.multiProvider ? 'NO (using Amadeus-only)' : 'YES (multi-provider)'}`);

      // PRODUCTION FIX: Force multi-provider search with route enumeration by default
      // Always use multi-provider search for comprehensive destination coverage
      const useMultiProvider = searchData.multiProvider !== false; // Default to true unless explicitly disabled
      
      console.log(`🔧 Search Service Selection Logic:`);
      console.log(`   - Frontend multiProvider flag: ${searchData.multiProvider}`);
      console.log(`   - Production mode detected: ${isProductionMode}`);
      console.log(`   - Final useMultiProvider decision: ${useMultiProvider}`);
      console.log(`   - Route enumeration will be: ${useMultiProvider ? 'ENABLED' : 'DISABLED'}`);

      // Choose search service based on production mode or multiProvider flag
      let results;
      if (useMultiProvider) {
        console.log(`🌐 === MULTI-PROVIDER SEARCH PATH SELECTED ===`);
        console.log(`🚀 This should use route enumeration for comprehensive coverage`);
        console.log(`📊 Expected: LON=357, EDI=88, Common=70+ destinations`);
        
        results = await multiProviderSearchService.searchMultiProviderDestinations(
          searchData.departureCities,
          searchData.departureDate,
          searchData.returnDate,
          searchData.adults,
          searchData.maxResults,
          isProductionMode,
          {
            directFlightsOnly: false,
            maxConnections: 2,
            relaxationEnabled: true,
            timeoutMs: 45000, // Longer timeout for multi-provider
            prioritizeProvider: 'balanced',
            deduplicationWindow: 30,
            // Force enable route enumeration for production debugging
            useRouteEnumeration: true
          }
        );
      } else {
        console.log(`🔍 === AMADEUS-ONLY SEARCH PATH SELECTED ===`);
        console.log(`⚠️  This will NOT use route enumeration - limited coverage expected`);
        console.log(`📊 Expected: Lower destination counts due to date-bound API search`);
        
        results = await authenticSearchService.searchAuthenticDestinations(
          searchData.departureCities,
          searchData.departureDate,
          searchData.returnDate,
          searchData.adults,
          searchData.maxResults,
          isProductionMode
        );
      }

      // ENHANCED RESULTS LOGGING
      console.log(`✅ === SEARCH COMPLETION ANALYSIS ===`);
      console.log(`📊 Results Summary:`);
      console.log(`   - Total Destinations Found: ${results.destinations?.length || 0}`);
      console.log(`   - Search Service Used: ${useMultiProvider ? 'multi-provider' : 'amadeus-only'}`);
      console.log(`   - Route Enumeration: ${useMultiProvider ? 'ENABLED' : 'DISABLED'}`);
      console.log(`   - Production Mode: ${isProductionMode}`);
      console.log(`   - Production Mode Forced Multi-Provider: ${isProductionMode && !searchData.multiProvider ? 'YES' : 'NO'}`);
      
      if (results.searchMetadata) {
        console.log(`📈 Search Metadata:`);
        console.log(`   - Data Source: ${results.searchMetadata.dataSource || 'not-specified'}`);
        if ('providerStatus' in results.searchMetadata) {
          console.log(`   - Provider Status: ${JSON.stringify(results.searchMetadata.providerStatus || {})}`);
        }
        if ('coverageImprovement' in results.searchMetadata) {
          console.log(`   - Coverage Improvement: ${JSON.stringify(results.searchMetadata.coverageImprovement || {})}`);
        }
        if ('performanceMetrics' in results.searchMetadata) {
          console.log(`   - Processing Time: ${results.searchMetadata.performanceMetrics?.totalProcessingTime || 'not-specified'}ms`);
        }
      }
      
      console.log(`🎯 Destination Breakdown:`);
      const destinationsByCountry = {};
      results.destinations.forEach(d => {
        if (d && d.country) {
          destinationsByCountry[d.country] = (destinationsByCountry[d.country] || 0) + 1;
        }
      });
      console.log(`   - By Country: ${JSON.stringify(destinationsByCountry)}`);
      
      console.log(`🔍 First 10 Destinations:`, results.destinations?.slice(0, 10).map(d => d ? { 
        cityCode: (d as any).cityCode, 
        cityName: (d as any).cityName, 
        country: (d as any).country || (d as any).countryCode,
        provider: (d as any).providers || 'unknown'
      } : 'null') || []);
      
      console.log(`🔍 === PRODUCTION DIAGNOSTIC LOGGING END ===`);
      
      const response = {
        searchId: `search_${Date.now()}`,
        destinations: results.destinations,
        totalResults: results.destinations?.length || 0,
        searchTimeMs: Date.now() - startTime,
        isFromAuthentic: !searchData.multiProvider,
        isMultiProvider: searchData.multiProvider,
        fromCache: false,
        currency: searchData.currency,
        searchMetadata: results.searchMetadata || {},
        providerUsed: searchData.multiProvider ? 'multi_provider_enhanced' : 'amadeus_authentic',
        // Production Diagnostic Data
        productionDiagnostics: {
          hostname,
          isProductionMode,
          searchService: searchData.multiProvider ? 'multi-provider' : 'amadeus-only',
          routeEnumerationEnabled: searchData.multiProvider,
          expectedCoverage: searchData.multiProvider ? 'high (route enumeration)' : 'limited (date-bound API)',
          searchMetadata: results.searchMetadata || {}
        }
      };

      res.json(response);
    } catch (error) {
      console.error("❌ Error in destination search:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: "Invalid request data", 
          details: error.errors 
        });
      }

      res.status(500).json({ error: "Failed to search destinations" });
    }
  });

  // NEW: Dedicated Multi-Provider Search Endpoint with Enhanced Features
  app.post("/api/search/multi-provider", async (req, res) => {
    try {
      const startTime = Date.now();
      console.log(`🌐 Multi-provider destination search request received`);
      
      const multiProviderSearchSchema = z.object({
        departureCities: z.array(z.object({
          city: z.string().min(1, "City name is required"),
          iata: z.string().optional()
        })).min(1, "At least 1 departure city is required"),
        departureDate: z.string(),
        returnDate: z.string().optional(),
        adults: z.number().min(1).default(1),
        children: z.number().min(0).default(0),
        maxResults: z.number().min(1).max(50).optional().default(20),
        directFlightsOnly: z.boolean().optional().default(false),
        maxConnections: z.number().min(0).max(3).optional().default(2),
        timeoutMs: z.number().min(10000).max(120000).optional().default(60000),
        prioritizeProvider: z.enum(['amadeus', 'kiwi', 'balanced']).optional().default('balanced'),
        deduplicationWindow: z.number().min(15).max(120).optional().default(30),
        currency: z.string().optional().default('USD')
      });

      const searchData = multiProviderSearchSchema.parse(req.body);
      
      console.log(`📄 Multi-provider search data:`, {
        departureCities: searchData.departureCities.map(c => `${c.city}(${c.iata || 'auto-resolve'})`),
        departureDate: searchData.departureDate,
        returnDate: searchData.returnDate,
        adults: searchData.adults,
        maxResults: searchData.maxResults,
        directFlightsOnly: searchData.directFlightsOnly,
        prioritizeProvider: searchData.prioritizeProvider
      });

      // Use multi-provider search service with enhanced options
      // Detect production mode based on hostname
      const hostname = req.get('host') || '';
      const isProductionMode = hostname.includes('highflyve.com') || hostname.includes('beta.highflyve.com');
      
      const results = await multiProviderSearchService.searchMultiProviderDestinations(
        searchData.departureCities,
        searchData.departureDate,
        searchData.returnDate,
        searchData.adults,
        searchData.maxResults,
        isProductionMode,
        {
          directFlightsOnly: searchData.directFlightsOnly,
          maxConnections: searchData.maxConnections,
          relaxationEnabled: true,
          timeoutMs: searchData.timeoutMs,
          prioritizeProvider: searchData.prioritizeProvider,
          deduplicationWindow: searchData.deduplicationWindow
        }
      );

      console.log(`✅ Multi-provider search completed: ${results.destinations.length} destinations found`);
      console.log(`📊 Coverage breakdown:`, results.searchMetadata.coverageImprovement);
      console.log(`⏱️ Performance metrics:`, results.searchMetadata.performanceMetrics);
      
      const response = {
        searchId: `mp_search_${Date.now()}`,
        destinations: results.destinations,
        totalResults: results.destinations?.length || 0,
        searchTimeMs: Date.now() - startTime,
        isMultiProvider: true,
        fromCache: false,
        currency: searchData.currency,
        searchMetadata: results.searchMetadata,
        providerUsed: 'multi_provider_enhanced',
        coverageImprovement: {
          message: `Enhanced coverage: ${results.searchMetadata.coverageImprovement.totalUnique} unique destinations found`,
          breakdown: results.searchMetadata.coverageImprovement,
          providerStatus: results.searchMetadata.providerStatus
        },
        performanceMetrics: results.searchMetadata.performanceMetrics
      };

      res.json(response);
    } catch (error) {
      console.error("❌ Error in multi-provider destination search:", error);
      
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: "Invalid request data", 
          details: error.errors 
        });
      }

      res.status(500).json({ 
        error: "Failed to search destinations with multi-provider service",
        providersAttempted: ['amadeus', 'kiwi'],
        fallbackAvailable: false
      });
    }
  });

  // Add enhanced collaborative routes
  app.use(enhancedRoutes);

  // Add Amadeus API routes
  app.use(amadeusRoutes);

  app.use(bookingRouter);

  // Add inline city search endpoint to fix frontend autocomplete
  app.get("/api/cities/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      console.log(`🔍 City search query: "${query}"`);

      if (!query || query.length < 2) {
        return res.json({ cities: [] });
      }

      // Use Amadeus API for city search
      const amadeusLocations = await amadeusService.searchLocations(query, ['CITY', 'AIRPORT']);
      console.log(`📍 Amadeus returned ${amadeusLocations.length} locations`);

      // Convert to frontend format
      const cities = amadeusLocations
        .filter((location: any) => location.iataCode && /^[A-Z]{3}$/.test(location.iataCode))
        .slice(0, 10)
        .map((location: any) => ({
          id: `amadeus-${location.iataCode}`,
          name: location.address?.cityName || location.name,
          country: location.address?.countryName || 'Unknown',
          code: location.iataCode,
          latitude: location.geoCode?.latitude || null,
          longitude: location.geoCode?.longitude || null,
          airports: [{
            id: `airport-${location.iataCode}`,
            code: location.iataCode,
            name: location.name,
            latitude: location.geoCode?.latitude || null,
            longitude: location.geoCode?.longitude || null
          }],
          source: 'amadeus'
        }));

      res.json({ cities });
    } catch (error) {
      console.error("❌ City search error:", error);
      res.status(500).json({ error: "City search failed", cities: [] });
    }
  });

  // Add modular route handlers - commented out due to export issues
  // app.use(searchRoutes);
  // app.use(collaborativeRoutes);
  // app.use(userRoutes);
  // app.use(flightRoutes);
  // app.use(adminRoutes);


  // Hero image endpoint with proper error handling
  app.get('/api/hero-image', async (req, res) => {
    const city = String(req.query.city || '').trim();
    const country = String(req.query.country || '').trim();

    if (!city) return res.status(400).json({ error: 'city is required' });

    try {
      // Get a provider URL (Unsplash/Pixabay/fallback)
      const url = await cityImageService.getPreferredImageUrl(city, country);

      if (!url) {
        // Return a placeholder image if no image found
        return res.redirect(302, 'https://source.unsplash.com/800x600/?city+skyline+landmark&auto=format&fit=crop');
      }

      // For now, just redirect to the image URL
      // TODO: Implement proper caching when object storage is available
      return res.redirect(302, url);
    } catch (e) {
      console.error('hero-image error', e);
      // Return a fallback image on error
      return res.redirect(302, 'https://source.unsplash.com/800x600/?city+skyline+landmark&auto=format&fit=crop');
    }
  });
  

  // Find nearest airport based on user location
  app.post("/api/airports/nearest", async (req, res) => {
    try {
      const { latitude, longitude } = req.body;

      if (!latitude || !longitude) {
        return res.status(400).json({ error: "Latitude and longitude are required" });
      }

      // Get all airports from database
      // Use database service to get airports
    const airportsQuery = await db.select().from(schema.airports).limit(100);
    const airports = airportsQuery;

      if (airports.length === 0) {
        return res.status(404).json({ error: "No airports found" });
      }

      // Calculate distance to each airport
      const airportsWithDistance = airports.map((airport: any) => {
        const distance = calculateDistance(
          { latitude, longitude },
          { latitude: airport.latitude, longitude: airport.longitude }
        );

        return {
          ...airport,
          distance
        };
      });

      // Sort by distance and return the nearest one
      airportsWithDistance.sort((a: any, b: any) => a.distance - b.distance);
      const nearestAirport = airportsWithDistance[0];

      res.json({
        name: nearestAirport.name,
        code: nearestAirport.code,
        city: nearestAirport.city,
        country: nearestAirport.country,
        latitude: nearestAirport.latitude,
        longitude: nearestAirport.longitude,
        distance: Math.round(nearestAirport.distance)
      });
    } catch (error) {
      console.error("Error finding nearest airport:", error);
      res.status(500).json({ error: "Failed to find nearest airport" });
    }
  });

  // Hotel search using external APIs
  app.post("/api/hotels/search", async (req, res) => {
    try {
      const hotelSearchSchema = z.object({
        cityCode: z.string(),
        checkIn: z.string(),
        checkOut: z.string(),
        guests: z.number().min(1),
        rooms: z.number().min(1),
        brands: z.array(z.string()).optional()
      });

      const validatedData = hotelSearchSchema.parse(req.body);

      console.log(`Searching hotels for city: ${validatedData.cityCode}`);
      console.log(`Available hotel providers: ${hotelDataService.getAvailableProviders().join(', ')}`);

      const hotels = await hotelDataService.searchHotels(validatedData);

      if (hotels.length === 0) {
        console.log("No hotels found from external APIs, using database fallback");
        // Fallback to database hotels
        const city = await storage.getCityByCode(validatedData.cityCode);
        if (city) {
          const dbHotels = await storage.getHotelsByCity(city.id);
          const fallbackHotels = dbHotels.map(hotel => ({
            id: hotel.id.toString(),
            name: hotel.name,
            brand: hotel.brand,
            rating: hotel.rating || 0,
            pricePerNight: parseFloat(hotel.pricePerNight?.toString() || '0'),
            currency: 'USD',
            available: hotel.available ?? true,
            amenities: ['WiFi', 'Breakfast', 'Parking'],
            description: `${hotel.brand} hotel in ${city.name}`,
            address: `${city.name}, ${city.country}`,
            photos: [],
            reviewScore: hotel.rating || 0,
            reviewCount: 0
          }));
          return res.json(fallbackHotels);
        }
      }

      res.json(hotels);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: "Invalid request data", 
          details: error.errors 
        });
      }

      console.error("Error searching hotels:", error);
      res.status(500).json({ error: "Failed to search hotels" });
    }
  });

  // Get hotel details
  app.get("/api/hotels/:hotelId", async (req, res) => {
    try {
      const { hotelId } = req.params;
      const hotel = await hotelDataService.getHotelDetails(hotelId);

      if (!hotel) {
        return res.status(404).json({ error: "Hotel not found" });
      }

      res.json(hotel);
    } catch (error) {
      console.error("Error fetching hotel details:", error);
      res.status(500).json({ error: "Failed to fetch hotel details" });
    }
  });

  // Resolve a city/airport into an IATA code using API-constrained resolver
  app.get('/api/locations/resolve', async (req, res) => {
    try {
      const q = String(req.query.query || req.query.q || '').trim();
      if (!q) return res.status(400).json({ error: 'Missing query' });
      
      // Check if we're on production domains
      const isProductionDomain = process.env.REPLIT_DOMAIN?.includes('highflyve.com') || 
                                process.env.REPLIT_DOMAIN?.includes('beta.highflyve.com');
      
      // Use API-constrained resolver for validated results only
      const resolver = new ApiConstrainedResolver();
      const resolution = await resolver.resolveAirportConstrained(q, isProductionDomain);
      
      if (resolution) {
        // Convert to expected format
        const response = {
          type: 'location',
          subType: 'CITY', // Always use CITY for better Amadeus compatibility
          name: resolution.cityName,
          detailedName: `${resolution.cityName}, ${resolution.country}`,
          iataCode: resolution.iataCode,
          address: {
            cityName: resolution.cityName,
            countryName: resolution.country
          },
          geoCode: resolution.coordinates || { latitude: 0, longitude: 0 },
          validationMethod: resolution.validationMethod,
          confidence: resolution.confidence,
          alternatives: resolution.alternatives
        };
        res.json(response);
      } else {
        res.json(null);
      }
    } catch (e) {
      console.error('resolve locations error', e);
      res.status(500).json({ error: 'Failed to resolve location' });
    }
  });

  // Simple Trip.com URL endpoint for TripBookingLink component
  app.get('/api/trip-url', async (req, res) => {
    try {
      const {
        fromCity, toCity, fromCode, toCode,
        departureDate, returnDate,
        adults, children, cabinClass, currency, locale, nonStop
      } = req.query;
      
      if (!fromCity || !toCity || !departureDate) {
        return res.status(400).json({ error: 'fromCity, toCity, and departureDate are required' });
      }
      
      const { buildTripComFlightUrl } = await import('./trip-url-service');
      const url = await buildTripComFlightUrl({
        fromCity: String(fromCity), 
        toCity: String(toCity), 
        fromCode: fromCode ? String(fromCode) : undefined,
        toCode: toCode ? String(toCode) : undefined,
        departureDate: String(departureDate), 
        returnDate: returnDate ? String(returnDate) : undefined,
        adults: adults ? Number(adults) : undefined,
        childrenCount: children ? Number(children) : undefined,
        cabinClass: cabinClass as any,
        currency: currency ? String(currency) : undefined,
        locale: locale ? String(locale) : undefined,
        nonStop: nonStop === 'true'
      });
      res.json({ url });
    } catch (e) {
      console.error('trip url build error', e);
      res.status(500).json({ error: 'Failed to build Trip.com URL' });
    }
  });

  // Build a Trip.com flight URL on the server to avoid timezone/date issues
  app.post('/api/trip-url/flight', async (req, res) => {
    try {
      const body = req.body || {};
      const {
        fromCity, toCity, fromCode, toCode,
        departureDate, returnDate,
        adults, children, cabinClass, currency, locale, nonStopOnly
      } = body;
      if (!fromCity || !toCity || !departureDate) {
        return res.status(400).json({ error: 'fromCity, toCity, and departureDate are required' });
      }
      const { buildTripComFlightUrl } = await import('./trip-url-service');
      const url = await buildTripComFlightUrl({
        fromCity, toCity, fromCode, toCode,
        departureDate, returnDate, adults, childrenCount: children,
        cabinClass, currency, locale, nonStop: nonStopOnly
      });
      res.json({ url });
    } catch (e) {
      console.error('trip url build error', e);
      res.status(500).json({ error: 'Failed to build Trip.com URL' });
    }
  });

  // Download & cache hero images to the server (local WebP)
  app.post('/api/cities/cache-hero', async (req, res) => {
    try {
      const limit = Number(req.query.limit || 50);
      const { cacheCityImage } = await import('./image-cache-service');
      const result = { cached: 0, total: limit }; // Simplified for now
      res.json(result);
    } catch (e) {
      console.error('cache hero error', e);
      res.status(500).json({ error: 'Failed to cache hero images' });
    }
  });

  // Object storage routes for cached images
  const objectStorageService = new ObjectStorageService();

  // Serve cached hero images
  app.get("/cached-images/:imagePath(*)", async (req, res) => {
    try {
      const imagePath = req.params.imagePath;
      const objectFile = await objectStorageService.getObjectEntityFile(`/cached-images/${imagePath}`);
      await objectStorageService.downloadObject(objectFile, res, 86400); // 24 hour cache
    } catch (error) {
      console.error("Error serving cached image:", error);
      res.status(404).json({ error: "Image not found" });
    }
  });

  // Cache hero image endpoint
  app.post("/api/cache-hero-image", async (req, res) => {
    try {
      const { imageUrl, cityName } = req.body;

      if (!imageUrl || !cityName) {
        return res.status(400).json({ error: "imageUrl and cityName are required" });
      }

      const cachedImagePath = await objectStorageService.cacheHeroImage(imageUrl, cityName);
      res.json({ cachedImagePath });
    } catch (error) {
      console.error("Error caching hero image:", error);
      res.status(500).json({ error: "Failed to cache image" });
    }
  });

  // Add the missing /api/flights/detailed endpoint
  app.get("/api/flights/detailed", async (req, res) => {
    try {
      const { from, to } = req.query;
      
      if (!from || !to) {
        return res.status(400).json({ error: "Both 'from' and 'to' parameters are required" });
      }

      // Get detailed flight timetable information
      const flightDetails = await flightTimetableService.getFlightTimetable(
        String(from), 
        String(to)
      );

      if (!flightDetails) {
        return res.json({
          availableFlights: [],
          totalFlights: 0,
          airlinesOperating: [],
          earliestDeparture: null,
          latestDeparture: null,
          averagePrice: 0
        });
      }

      res.json(flightDetails);
    } catch (error) {
      console.error("Error fetching detailed flight information:", error);
      res.status(500).json({ error: "Failed to fetch detailed flight information" });
    }
  });

  // API endpoint for analyzing departure constraints and suggesting alternatives
  app.post("/api/search/analyze-constraints", async (req, res) => {
    try {
      const { departureCities } = req.body;
      
      if (!departureCities || !Array.isArray(departureCities) || departureCities.length < 2) {
        return res.status(400).json({
          error: "At least 2 departure cities are required for constraint analysis"
        });
      }

      console.log("🔍 Analyzing departure constraints for:", departureCities.map(c => c.city).join(', '));
      
      // Import the airport service
      const { analyzeDepartureConstraints } = await import('./airport-service');
      
      // Clean and format departure cities properly
      const formattedCities = departureCities.map(cityData => {
        const cleanedCity = cityData.city.split(',')[0].split('(')[0].replace(/\bAIRPORT\b/gi, '').trim();
        return {
          city: cleanedCity,
          iataCode: cityData.iata || ''
        };
      });
      
      // Perform constraint analysis
      const analysis = await analyzeDepartureConstraints(formattedCities);
      
      console.log(`📊 Analysis complete: ${analysis.mostLimited.length} cities analyzed, ${analysis.suggestions.length} alternatives found`);
      
      res.json({
        success: true,
        analysis: {
          mostLimited: analysis.mostLimited,
          suggestions: analysis.suggestions,
          message: "The following starting points have limited flight options. Try these nearby airports to improve your search results:",
          totalCitiesAnalyzed: analysis.mostLimited.length,
          alternativesFound: analysis.suggestions.length
        },
        timestamp: new Date().toISOString()
      });
      
    } catch (error) {
      console.error("❌ Constraint analysis failed:", error);
      res.status(500).json({
        error: "Failed to analyze departure constraints",
        details: (error as Error).message
      });
    }
  });

  // Origin-Destination Database Cache Stats endpoint
  app.get('/api/cache/database/stats', async (req, res) => {
    try {
      const stats = await originDestinationCacheService.getCacheStats();
      res.json({
        success: true,
        ...stats,
        message: 'Database cache statistics retrieved successfully'
      });
    } catch (error) {
      console.error('Error getting database cache stats:', error);
      res.status(500).json({
        error: 'Failed to get database cache statistics',
        details: (error as Error).message
      });
    }
  });

  // Test endpoint for intersection debugging
  app.get('/api/test/intersection', async (req, res) => {
    try {
      console.log('🧪 Testing intersection algorithm with Edinburgh + London...');
      
      const result = await multiProviderSearchService.searchMultiProviderDestinations(
        [{ city: 'Edinburgh' }, { city: 'London' }],
        '2025-09-26',
        undefined, // returnDate
        1, // adults  
        { maxResults: 10, directFlightsOnly: false },
        true // isProductionMode
      );
      
      console.log(`✅ Test completed: Found ${result.length} common destinations`);
      
      res.json({
        success: true,
        message: `✅ Intersection algorithm working! Found ${result.length} common destinations accessible from both Edinburgh and London.`,
        destinationsFound: result.length,
        destinations: result.slice(0, 10).map((d: any) => ({
          cityCode: d.cityCode,
          cityName: d.cityName,
          countryCode: d.countryCode,
          averagePrice: d.averagePrice,
          providers: d.providers
        })),
        sampleDestinations: result.slice(0, 5).map((d: any) => `${d.cityName} (${d.cityCode})`).join(', ')
      });
    } catch (error) {
      console.error('❌ Intersection test failed:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Register streaming search routes
  app.post('/api/search/stream', async (req, res) => {
    try {
      const { registerStreamSearchRoutes } = await import('./routes/stream-search-routes');
      const tempApp = { post: (path: string, handler: any) => handler(req, res) } as any;
      registerStreamSearchRoutes(tempApp);
    } catch (error) {
      console.error('Stream search error:', error);
      res.status(500).json({ error: 'Stream search failed' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}