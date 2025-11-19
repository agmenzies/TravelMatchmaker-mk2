import { Router } from "express";
import { z } from "zod";
import { storage } from "../database-storage";
import { amadeusService } from "../amadeus-service";
import { authenticSearchService } from "../authentic-search-service";
import { MultiProviderSearchService } from "../multi-provider-search-service";
import { APIResponseOptimizer } from '../api-response-optimizer';
import { performanceService } from '../performance-optimization-service';
import { amadeusCache } from '../amadeus-cache';
import { AmadeusService } from "../amadeus-service";

const router = Router();

// Initialize multi-provider search service for improved destination coverage
const multiProviderSearchService = new MultiProviderSearchService();

const searchRequestSchema = z.object({
  departureCities: z.array(z.object({
    city: z.string().min(1, "City name is required"),
    iata: z.string().optional(), // Add IATA code capture from client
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
  })).optional(),
  currency: z.string().optional() // Add currency field
});

// Enhanced search cities for autocomplete with multi-source lookup
router.get("/api/cities/search", async (req, res) => {
  try {
    const query = req.query.q as string;
    console.log(`🔍 Enhanced city search query: "${query}"`);

    if (!query || query.length < 2) {
      console.log("❌ Query too short or empty");
      return res.json({ cities: [] });
    }

    let cities: any[] = [];

    // Always try Amadeus API first for better international coverage
    try {
      console.log(`🌐 Searching Amadeus API for: "${query}"`);
      const amadeusLocations = await amadeusService.searchLocations(query, ['CITY', 'AIRPORT']);
      console.log(`📍 Amadeus returned ${amadeusLocations.length} locations`);

      // Convert Amadeus results to our format and filter to IATA-safe entries only
      const amadeusCities = amadeusLocations
        .filter((location: any) => {
          const hasValidCode = location.iataCode && /^[A-Z]{3}$/.test(location.iataCode);
          const isValidType = location.subType === 'AIRPORT' || location.subType === 'CITY';
          console.log(`🔍 Location: ${location.name} (${location.iataCode}) - Valid: ${hasValidCode && isValidType}`);
          return hasValidCode && isValidType;
        })
        .slice(0, 10)
        .map((location: any) => ({
          id: `amadeus-${location.iataCode}`,
          name: location.address?.cityName || location.name,
          country: location.address?.countryName || 'Unknown',
          code: location.iataCode,
          latitude: location.geoCode?.latitude || null,
          longitude: location.geoCode?.longitude || null,
          thumbnailUrl: null,
          airports: [{
            id: `airport-${location.iataCode}`,
            code: location.iataCode,
            name: location.name,
            cityId: 0,
            latitude: location.geoCode?.latitude || null,
            longitude: location.geoCode?.longitude || null
          }],
          source: 'amadeus'
        }));

      cities = amadeusCities;
      console.log(`✅ Processed ${cities.length} cities from Amadeus`);

    } catch (amadeusError) {
      console.warn(`⚠️ Amadeus search failed: ${amadeusError}`);
    }

    // If Amadeus didn't return enough results, try database
    if (cities.length < 5) {
      try {
        console.log(`🏛️ Enhancing with database search...`);
        const dbCities = await storage.searchCities(query);
        console.log(`🏛️ Database found ${dbCities.length} cities`);

        // Merge results, avoiding duplicates by IATA code
        const existingCodes = new Set(cities.map(c => c.code));
        const newDbCities = dbCities.filter(dc => dc.code && !existingCodes.has(dc.code));
        cities = [...cities, ...newDbCities];

        console.log(`✅ Total after database enhancement: ${cities.length} cities`);
      } catch (dbError) {
        console.warn(`⚠️ Database search failed: ${dbError}`);
      }
    }

    // Sort results by relevance (exact matches first, then partial matches)
    const queryLower = query.toLowerCase();
    cities.sort((a, b) => {
      const aNameLower = a.name.toLowerCase();
      const bNameLower = b.name.toLowerCase();

      // Exact name matches first
      if (aNameLower === queryLower && bNameLower !== queryLower) return -1;
      if (bNameLower === queryLower && aNameLower !== queryLower) return 1;

      // Starts with query second
      if (aNameLower.startsWith(queryLower) && !bNameLower.startsWith(queryLower)) return -1;
      if (bNameLower.startsWith(queryLower) && !aNameLower.startsWith(queryLower)) return 1;

      // Alphabetical for remaining
      return aNameLower.localeCompare(bNameLower);
    });

    // Limit to top 15 results for performance
    const limitedCities = cities.slice(0, 15);

    console.log(`✅ Returning ${limitedCities.length} cities for query: "${query}"`);
    limitedCities.forEach(city => console.log(`  - ${city.name}, ${city.country} (${city.code})`));

    res.json({ cities: limitedCities });
  } catch (error) {
    console.error("Error searching cities:", error);
    res.status(500).json({ error: "Failed to search cities" });
  }
});

// Main search endpoint
router.post("/api/search", async (req, res) => {
  const searchStartTime = Date.now();
  try {
    const { page = 1, limit = 20, ...searchData } = req.body;
    const validatedData = searchRequestSchema.parse(searchData);

    console.log(`📄 Search pagination: page=${page}, limit=${limit}`);
    console.log(`⏱️ Search started at: ${new Date().toISOString()}`);

    // Extract city names from DepartureCityData objects and parse them
    const cityNames = validatedData.departureCities.map(cityData => {
      // Extract just the city name from formats like "London, UK (LHR, LGW)"
      const cityName = cityData.city.split(',')[0].trim();
      return cityName;
    });

    console.log(`🔍 Searching destinations with filters: departure=${validatedData.departureDate}, return=${validatedData.returnDate || 'one-way'}, time=${validatedData.preferredTime || 'anytime'}`);

    // Try Amadeus API first, fallback to database if no results
    console.log("🔄 Starting search with Amadeus API, database fallback available");
    let results: any = {
      destinations: [],
      searchData: {
        departureCities: cityNames,
        hotelBrands: validatedData.hotelBrands || [],
        departureDate: validatedData.departureDate,
        returnDate: validatedData.returnDate
      },
      departureCities: cityNames,
      source: "multi_provider_enhanced",
      totalResults: 0
    };

    try {
      console.log("🌐 Using enhanced multi-provider search service for maximum destination coverage...");

      // Check if we're on production domains - must use only authentic data
      const isProductionDomain = process.env.REPLIT_DOMAIN?.includes('highflyve.com') || 
                                process.env.REPLIT_DOMAIN?.includes('beta.highflyve.com');

      console.log(`🏭 Domain detection: REPLIT_DOMAIN=${process.env.REPLIT_DOMAIN}, isProductionDomain=${isProductionDomain}`);

      if (isProductionDomain) {
        console.log("🏭 Production domain detected - using authentic Amadeus data with smart fallbacks");
      } else {
        console.log("🛠️ Development domain detected - using test API with fallbacks");
      }

      // Convert departure cities to proper format
      const departureCityInputs = validatedData.departureCities.map(cityData => ({
        city: cityData.city.split(',')[0].trim(),
        iata: cityData.iata
      }));

      // Use the enhanced multi-provider search service for maximum destination coverage
      const multiProviderResults = await multiProviderSearchService.searchMultiProviderDestinations(
        departureCityInputs,
        validatedData.departureDate,
        validatedData.returnDate,
        1, // adults
        20, // max results
        isProductionDomain // production mode
      );

      // Convert multi-provider results to expected format
      results = {
        destinations: multiProviderResults.destinations.map(dest => ({
          id: dest.cityCode,
          city: {
            id: parseInt(dest.cityCode.replace(/[^0-9]/g, '') || '0'),
            name: dest.cityName,
            country: dest.countryName,
            continent: '', // Will be derived from country
            coordinates: dest.coordinates
          },
          flights: dest.flights.map(flight => ({
            origin: flight.originCity,
            price: flight.price,
            duration: flight.duration,
            airline: flight.airline,
            departureTime: flight.departureTime,
            arrivalTime: flight.arrivalTime,
            stops: flight.stops
          })),
          averagePrice: dest.averagePrice,
          currency: dest.currency,
          isFromAmadeus: dest.providers.includes('amadeus'),
          synthetic: false, // Multi-provider uses authentic data from real APIs
          providers: dest.providers, // Which providers confirmed this destination
          confidence: dest.confidence, // Confidence score from multi-provider validation
          coverageScore: dest.coverageScore // How well covered this destination is
        })),
        searchData: {
          departureCities: cityNames,
          hotelBrands: validatedData.hotelBrands || [],
          departureDate: validatedData.departureDate,
          returnDate: validatedData.returnDate
        },
        departureCities: cityNames,
        source: "multi_provider_enhanced",
        metadata: multiProviderResults.searchMetadata,
        providerCoverage: multiProviderResults.searchMetadata.coverageImprovement
      };

      console.log(`🌐 Multi-provider search found ${results.destinations.length} destinations with enhanced coverage`);
      console.log(`📊 Provider coverage: Amadeus-only: ${multiProviderResults.searchMetadata.coverageImprovement.amadeusOnly}, Kiwi-only: ${multiProviderResults.searchMetadata.coverageImprovement.kiwiOnly}, Both providers: ${multiProviderResults.searchMetadata.coverageImprovement.bothProviders}`);
      console.log(`🎯 Total unique destinations: ${multiProviderResults.searchMetadata.coverageImprovement.totalUnique}`);
      console.log(`⚡ Performance: Amadeus: ${multiProviderResults.searchMetadata.performanceMetrics.amadeusResponseTime}ms, Kiwi: ${multiProviderResults.searchMetadata.performanceMetrics.kiwiResponseTime}ms, Total: ${multiProviderResults.searchMetadata.performanceMetrics.totalProcessingTime}ms`);

    } catch (error) {
      console.error("❌ Amadeus search failed:", error);

      // Check if we're on production domains - must use only authentic data
      const isProductionDomain = process.env.REPLIT_DOMAIN?.includes('highflyve.com') || 
                                process.env.REPLIT_DOMAIN?.includes('beta.highflyve.com');

      if (isProductionDomain) {
        console.log("🚫 Production domain: No database fallback allowed, returning error");
        results = {
          destinations: [],
          searchData: results.searchData,
          departureCities: cityNames,
          source: "amadeus_error",
          error: "Flight search temporarily unavailable. Please try again later.",
          totalResults: 0
        };
      }
    }

    // Save search to user history if user is authenticated
    if (req.user && (req.user as any).id) {
      try {
        await storage.createUserSearchHistory({
          userId: (req.user as any).id,
          searchData: JSON.stringify(validatedData),
          searchResults: JSON.stringify(results),
          title: `${validatedData.departureCities.length} cities search - ${validatedData.departureDate}`,
          isFavorite: false
        });
      } catch (historyError) {
        console.error("Error saving search history (non-blocking):", historyError);
        // Don't fail the search if history saving fails
      }
    }

    const searchEndTime = Date.now();
    const totalSearchTime = searchEndTime - searchStartTime;
    console.log(`⏱️ Total search time: ${totalSearchTime}ms`);

    res.json({
      ...results,
      currentPage: page,
      totalPages: Math.ceil((results.totalResults || results.destinations.length) / limit),
      totalDestinations: results.totalResults || results.destinations.length,
      itemsPerPage: limit
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: "Invalid request data", 
        details: error.errors 
      });
    }

    console.error("Error searching destinations:", error);
    res.status(500).json({ error: "Failed to search destinations" });
  }
});

// Progressive search endpoint for lazy loading
router.post("/api/search/progressive", async (req, res) => {
  try {
    // Ensure we always return JSON
    res.setHeader('Content-Type', 'application/json');

    const { departureCities, batch = 1, batchSize = 3 } = req.body;

    console.log('🔄 Progressive search request:', { departureCities, batch, batchSize });

    // Validate input
    if (!departureCities || !Array.isArray(departureCities) || departureCities.length === 0) {
      return res.status(400).json({ 
        error: "Invalid departure cities", 
        destinations: [], 
        batch, 
        batchSize, 
        totalResults: 0, 
        hasMore: false, 
        totalBatches: 0 
      });
    }

    // Extract city names from the request
    const cityNames = departureCities.map((dc: any) => 
      typeof dc === 'string' ? dc : dc.city
    ).map((cityName: string) => {
      // Clean city name (remove country/airport codes)
      return cityName.split(',')[0].trim();
    });

    console.log('🌍 Cleaned departure cities:', cityNames);

    let validatedData;
    try {
      validatedData = searchRequestSchema.parse(req.body);
    } catch (validationError) {
      console.error('❌ Validation error:', validationError);
      return res.status(400).json({ 
        error: "Invalid request data", 
        destinations: [], 
        batch, 
        batchSize, 
        totalResults: 0, 
        hasMore: false, 
        totalBatches: 0,
        details: validationError instanceof Error ? validationError.message : 'Validation failed'
      });
    }

    // Clean city names consistently before passing to search service
    const cleanedDepartureCities = cityNames.map(cleanCity => ({ city: cleanCity }));

    // Detect production mode from request headers
    const host = req.get('host') || '';
    const isProductionMode = host.includes('highflyve.com') || host.includes('beta.highflyve.com');

    console.log(`🏠 Request host: ${host}, production mode: ${isProductionMode}`);

    const results = await authenticSearchService.searchDestinations(
      cleanedDepartureCities,
      validatedData.departureDate,
      validatedData.returnDate,
      isProductionMode
    );

    // Ensure results is valid
    const destinations = results?.destinations || [];
    const totalResults = results?.totalResults || destinations.length;

    // Calculate pagination
    const startIndex = (batch - 1) * batchSize;
    const endIndex = startIndex + batchSize;
    const batchDestinations = destinations.slice(startIndex, endIndex);
    const hasMore = endIndex < destinations.length;
    const totalBatches = Math.ceil(destinations.length / batchSize);

    const response = {
      destinations: batchDestinations,
      batch,
      batchSize,
      totalResults,
      hasMore,
      totalBatches,
      searchTime: results?.searchTime || 100,
      source: "progressive-search"
    };

    console.log(`✅ Progressive search response: ${batchDestinations.length} destinations, batch ${batch}/${totalBatches}`);
    res.json(response);

  } catch (error) {
    console.error('❌ Progressive search error:', error);
    
    // Always return valid JSON even on error
    res.setHeader('Content-Type', 'application/json');
    res.status(500).json({ 
      error: "Progressive search failed", 
      details: error instanceof Error ? error.message : 'Unknown error',
      destinations: [], 
      batch: req.body?.batch || 1, 
      batchSize: req.body?.batchSize || 3, 
      totalResults: 0, 
      hasMore: false, 
      totalBatches: 0,
      searchTime: 0,
      source: "progressive-search"
    });
  }
});

// Optimized search endpoints
router.post("/api/search/optimized", async (req, res) => {
  try {
    const { page = 1, limit = 20, ...searchData } = req.body;
    const validatedData = searchRequestSchema.parse(searchData);

    console.log(`🚀 Starting optimized search for ${validatedData.departureCities.length} cities`);

    const startTime = Date.now();
    const results = await authenticSearchService.searchDestinations(
      validatedData.departureCities.map(c => ({ city: c.city })),
      validatedData.departureDate,
      validatedData.returnDate
    );

    const endTime = Date.now();
    console.log(`⚡ Optimized search completed in ${endTime - startTime}ms`);

    const responseData = {
      ...results,
      currentPage: page,
      totalPages: Math.ceil(results.totalResults / limit),
      totalDestinations: results.totalResults,
      itemsPerPage: limit,
      searchTime: endTime - startTime
    };

    res.json(responseData);

  } catch (error) {
    console.error("❌ Optimized search failed:", error);
    res.status(500).json({ error: "Optimized search failed" });
  }
});

// Set intersection optimized search endpoint
router.post("/api/search/set-intersection", async (req, res) => {
  try {
    const { page = 1, limit = 20, ...searchData } = req.body;

    console.log(`🔍 Set intersection search request - Page ${page}, Limit ${limit}`);

    // Validate the search data
    const validatedData = searchRequestSchema.parse(searchData);

    console.log(`🚀 Starting set intersection search for ${validatedData.departureCities.length} cities`);

    const startTime = Date.now();
    const amadeusResults = await authenticSearchService.searchDestinations(
      validatedData.departureCities.map(c => ({ city: c.city })),
      validatedData.departureDate,
      validatedData.returnDate
    );

    // Transform Amadeus results to match expected response format
    const results = {
      destinations: amadeusResults.destinations,
      additionalDestinations: [],
      totalResults: amadeusResults.totalResults,
      totalMatching: amadeusResults.totalResults,
      totalAdditional: 0,
      searchTime: amadeusResults.searchTime
    };

    const endTime = Date.now();
    console.log(`⚡ Set intersection search completed in ${endTime - startTime}ms`);

    const responseData = {
      ...results,
      currentPage: page,
      totalPages: Math.ceil(results.totalResults / limit),
      totalDestinations: results.totalResults,
      itemsPerPage: limit,
      searchTime: endTime - startTime,
      searchData: validatedData, // Include for future pagination
      source: 'amadeus-only' // Indicate this is authentic data only
    };

    res.json(responseData);

  } catch (error) {
    console.error("❌ Set intersection search failed:", error);

    if (error instanceof z.ZodError) {
      console.error("Validation errors:", error.errors);
      return res.status(400).json({ 
        error: "Invalid search parameters", 
        details: error.errors,
        message: "Please check your search criteria and try again"
      });
    }

    res.status(500).json({ 
      error: "Set intersection search failed",
      message: "An internal server error occurred. Please try again."
    });
  }
});

// Amadeus-only search endpoint
router.post("/api/search/amadeus-only", async (req, res) => {
  try {
    console.log('🚀 Starting Amadeus-only search...');

    const validatedParams = searchRequestSchema.parse(req.body);
    const results = await authenticSearchService.searchDestinations(
      validatedParams.departureCities.map(c => ({ city: c.city })),
      validatedParams.departureDate,
      validatedParams.returnDate
    );

    console.log(`✅ Amadeus-only search completed: ${results.destinations.length} destinations found`);

    res.json({
      success: true,
      destinations: results.destinations.map(dest => ({
        city: dest.city,
        flights: dest.flights,
        source: 'amadeus',
        // Format for compatibility with frontend
        name: dest.city.name,
        cityName: dest.city.name,
        code: dest.city.code,
        country: dest.city.country,
        thumbnailUrl: dest.city.thumbnailUrl
      })),
      totalResults: results.totalResults,
      searchTime: results.searchTime,
      dataSource: 'amadeus-api-only',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("❌ Amadeus-only search failed:", error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: "Invalid search parameters",
        details: error.errors 
      });
    }

    res.status(500).json({ 
      error: "Amadeus search failed",
      details: error instanceof Error ? error.message : "Unknown error",
      dataSource: 'amadeus-api-only'
    });
  }
});


// Test flight search endpoint for debugging
router.get("/api/test-flight-search", async (req, res) => {
  try {
    const { origin = 'MAD', destination = 'BCN', departureDate = '2025-08-23' } = req.query;
    console.log(`🧪 Testing flight search: ${origin} → ${destination} on ${departureDate}`);

    const amadeusService = new AmadeusService();
    const flights = await amadeusService.searchFlights({
      originLocationCode: origin as string,
      destinationLocationCode: destination as string,
      departureDate: departureDate as string,
      adults: 1,
      max: 5
    });

    console.log(`📊 Test flight search returned ${flights.length} results`);
    res.json({
      route: `${origin} → ${destination}`,
      date: departureDate,
      flightCount: flights.length,
      flights: flights.slice(0, 3) // Return first 3 for debugging
    });
  } catch (error) {
    console.error('Test flight search failed:', error);
    res.status(500).json({ 
      error: 'Flight search failed',
      details: error instanceof Error ? error.message : String(error)
    });
  }
});



// New direct destination search endpoint
const destinationSearchSchema = z.object({
  departureCities: z.array(z.object({
    city: z.string().min(1, "City name is required"),
    iata: z.string().optional()
  })).min(1, "At least 1 departure city is required"),
  departureDate: z.string(),
  returnDate: z.string().optional(),
  adults: z.number().min(1).default(1),
  children: z.number().min(0).default(0),
  currency: z.string().optional().default('EUR')
});

// Enhanced destination search endpoint with authentic Amadeus data
router.post("/api/search/destinations", async (req, res) => {
  try {
    console.log("🚀 Starting enhanced destination search...");

    const searchData = searchRequestSchema.parse(req.body);
    console.log("✅ Search data validated");

    const startTime = Date.now();

    // Record performance metrics
    performanceService.recordRequest(true);

    // Use the authentic search service for real Amadeus data with performance optimizations
    const results = await authenticSearchService.searchDestinations(
      searchData.departureCities.map(c => ({ city: c.city })),
      searchData.departureDate,
      searchData.returnDate,
      false // not production mode for now
    );

    const searchTime = Date.now() - startTime;
    console.log(`✅ Search completed: ${results.destinations.length} destinations found in ${searchTime}ms`);

    // Record API performance
    performanceService.recordApiCall(searchTime, results.destinations.length > 0);

    const response = {
      searchId: `search_${Date.now()}`,
      destinations: results.destinations || [],
      totalResults: results.destinations?.length || 0,
      searchTime: searchTime,
      isFromAuthentic: true,
      cacheInfo: results.cacheInfo,
      currency: searchData.currency || 'EUR',
      performance: {
        searchTime: searchTime,
        cached: results.cacheInfo?.cached || false,
        optimized: true
      }
    };

    // Ensure we always return valid JSON
    res.setHeader('Content-Type', 'application/json');
    res.json(response);
  } catch (error) {
    console.error("❌ Error in destination search:", error);

    // Record failed request
    performanceService.recordRequest(false);

    // Ensure we always return valid JSON even for errors
    res.setHeader('Content-Type', 'application/json');

    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: "Invalid request data", 
        details: error.errors 
      });
    }

    // Provide more specific error messages
    let errorMessage = "Failed to search destinations";
    if (error instanceof Error) {
      if (error.message.includes("No common destinations")) {
        errorMessage = "No destinations found that are reachable from all departure cities. Please try different cities or dates.";
      } else if (error.message.includes("resolve")) {
        errorMessage = "Unable to find airports for one or more departure cities. Please check your city names.";
      } else if (error.message.includes("API")) {
        errorMessage = "Flight data service temporarily unavailable. Please try again later.";
      } else {
        errorMessage = error.message;
      }
    }

    res.status(500).json({ 
      error: errorMessage,
      searchId: `error_${Date.now()}`,
      destinations: [],
      totalResults: 0
    });
  }
});

// Performance monitoring endpoint
router.get("/api/search/performance", async (req, res) => {
  try {
    const performanceSummary = performanceService.getPerformanceSummary();
    const recommendations = performanceService.getOptimizationRecommendations();

    res.json({
      performance: performanceSummary,
      recommendations: recommendations,
      cacheStats: amadeusCache.getCacheStats?.() || {},
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("❌ Error getting performance data:", error);
    res.status(500).json({ error: "Failed to get performance data" });
  }
});


// Export the router
export { router as searchRoutes };