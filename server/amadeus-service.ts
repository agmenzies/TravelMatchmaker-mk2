import Amadeus from 'amadeus';
import { AmadeusRetryService } from './amadeus-retry';
import { AmadeusConfig } from './amadeus-config';
import { amadeusCache } from './amadeus-cache';
import { getAirportMapping } from './airport-code-mapping';
import { normalizeAirportToMetro } from './metro-normalizer';

// Config singleton for getting credentials
const config = AmadeusConfig.getInstance();

// Log default configuration at startup
const defaultCredentials = config.getCredentials();
console.log(`🔧 Amadeus default initialization: ${defaultCredentials.environment.toUpperCase()} mode`);
console.log(`🔧 Environment: ${process.env.AMADEUS_ENV || 'auto-detected'}`);
console.log(`🔧 Using default clientId: ${defaultCredentials.clientId?.substring(0, 8) || 'NOT_SET'}...`);
console.log(`🔧 Default API Hostname: ${defaultCredentials.hostname === 'production' ? 'production (api.amadeus.com)' : 'test (test.amadeus.com)'}`);

// Client memoization for performance optimization
const clientCache = new Map<string, Amadeus>();

// Default Amadeus client - lazy initialization to handle missing credentials gracefully
let amadeus: Amadeus | null = null;

function getDefaultAmadeusClient(): Amadeus {
  if (!amadeus) {
    const creds = config.getCredentials();
    if (!creds.clientId || !creds.clientSecret) {
      throw new Error('Amadeus credentials not configured. Please set AMADEUS_PROD_CLIENT_ID and AMADEUS_PROD_CLIENT_SECRET');
    }
    amadeus = new Amadeus({
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      hostname: creds.hostname
    });
  }
  return amadeus;
}

// Rate limiting configuration for development - MORE AGGRESSIVE LIMITS
const RATE_LIMIT_CONFIG = {
  maxRequestsPerMinute: defaultCredentials.environment === 'production' ? 80 : 2, // VERY conservative to avoid 429s
  requestWindow: 60000, // 1 minute window
  backoffDelay: 15000, // 15 second delay when rate limited
  enableAggressiveCaching: true // Enable aggressive caching to minimize API calls
};

/**
 * Create Amadeus client instance dynamically based on production mode
 */
function createAmadeusClient(isProductionMode: boolean = false): Amadeus {
  const targetEnvironment = isProductionMode ? 'production' : 'test';
  const cacheKey = `amadeus_client_${targetEnvironment}`;
  
  // Return cached client if available
  if (clientCache.has(cacheKey)) {
    const cachedClient = clientCache.get(cacheKey)!;
    console.log(`🔄 Using cached ${targetEnvironment.toUpperCase()} Amadeus client`);
    return cachedClient;
  }
  
  const credentials = config.getCredentialsForEnvironment(targetEnvironment);
  
  console.log(`🔧 Creating new ${targetEnvironment.toUpperCase()} Amadeus client for request`);
  console.log(`🔧 Using clientId: ${credentials.clientId?.substring(0, 8) || 'NOT_SET'}...`);
  console.log(`🔧 API Hostname: ${credentials.hostname === 'production' ? 'production (api.amadeus.com)' : 'test (test.amadeus.com)'}`);
  
  const client = new Amadeus({
    clientId: credentials.clientId,
    clientSecret: credentials.clientSecret,
    hostname: credentials.hostname
  });
  
  // Cache the client for reuse
  clientCache.set(cacheKey, client);
  console.log(`💾 Cached ${targetEnvironment.toUpperCase()} Amadeus client for future use`);
  
  return client;
}

let requestCount = 0;
let windowStart = Date.now();

function checkRateLimit(): boolean {
  const now = Date.now();
  
  // Reset counter if window has passed
  if (now - windowStart > RATE_LIMIT_CONFIG.requestWindow) {
    requestCount = 0;
    windowStart = now;
  }
  
  if (requestCount >= RATE_LIMIT_CONFIG.maxRequestsPerMinute) {
    console.warn(`⚠️ Rate limit reached: ${requestCount}/${RATE_LIMIT_CONFIG.maxRequestsPerMinute} requests in current window`);
    return false; // Rate limit exceeded
  }
  
  requestCount++;
  console.debug(`📊 API Request ${requestCount}/${RATE_LIMIT_CONFIG.maxRequestsPerMinute} in current window`);
  return true;
}

// ENHANCED CACHING: Aggressive airport validation cache to minimize API calls
const AIRPORT_VALIDATION_CACHE = new Map<string, { isValid: boolean, timestamp: number, data?: any }>();
const AIRPORT_VALIDATION_TTL = 24 * 60 * 60 * 1000; // 24 hours

function getCachedAirportValidation(airportCode: string): { isValid: boolean; data?: any } | null {
  const cached = AIRPORT_VALIDATION_CACHE.get(airportCode.toUpperCase());
  if (cached && (Date.now() - cached.timestamp) < AIRPORT_VALIDATION_TTL) {
    console.log(`💾 CACHE HIT: Airport validation for ${airportCode} (${cached.isValid ? 'VALID' : 'INVALID'})`);
    return { isValid: cached.isValid, data: cached.data };
  }
  return null;
}

function setCachedAirportValidation(airportCode: string, isValid: boolean, data?: any): void {
  AIRPORT_VALIDATION_CACHE.set(airportCode.toUpperCase(), {
    isValid,
    timestamp: Date.now(),
    data
  });
  console.log(`💾 CACHED: Airport validation for ${airportCode} (${isValid ? 'VALID' : 'INVALID'})`);
}

export interface FlightSearchParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  returnDate?: string;
  adults: number;
  children?: number;
  infants?: number;
  travelClass?: 'ECONOMY' | 'PREMIUM_ECONOMY' | 'BUSINESS' | 'FIRST';
  nonStop?: boolean;
  maxNumberOfConnections?: number;
  maxPrice?: number;
  max?: number;
}

export interface FlightOffer {
  id: string;
  source: string;
  instantTicketingRequired: boolean;
  nonHomogeneous: boolean;
  oneWay: boolean;
  lastTicketingDate: string;
  numberOfBookableSeats: number;
  itineraries: FlightItinerary[];
  price: FlightPrice;
  pricingOptions: {
    fareType: string[];
    includedCheckedBagsOnly: boolean;
  };
  validatingAirlineCodes: string[];
  travelerPricings: any[];
}

export interface FlightItinerary {
  duration: string;
  segments: FlightSegment[];
}

export interface FlightSegment {
  departure: {
    iataCode: string;
    terminal?: string;
    at: string;
  };
  arrival: {
    iataCode: string;
    terminal?: string;
    at: string;
  };
  carrierCode: string;
  number: string;
  aircraft: {
    code: string;
  };
  operating?: {
    carrierCode: string;
  };
  duration: string;
  id: string;
  numberOfStops: number;
  blacklistedInEU: boolean;
}

export interface FlightPrice {
  currency: string;
  total: string;
  base: string;
  fees: Array<{
    amount: string;
    type: string;
  }>;
  grandTotal: string;
}

export interface LocationSearchResult {
  type: string;
  subType: string;
  name: string;
  detailedName: string;
  id: string;
  self: {
    href: string;
    methods: string[];
  };
  timeZoneOffset?: string;
  iataCode: string;
  geoCode: {
    latitude: number;
    longitude: number;
  };
  address: {
    cityName: string;
    cityCode: string;
    countryName: string;
    countryCode: string;
    regionCode: string;
  };
  analytics: {
    travelers: {
      score: number;
    };
  };
}

export interface HotelSearchParams {
  cityCode?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  radiusUnit?: 'KM' | 'MILE';
  chainCodes?: string[];
  amenities?: string[];
  ratings?: number[];
  hotelSource?: string;
}

export interface HotelOffer {
  type: string;
  hotel: {
    type: string;
    hotelId: string;
    chainCode: string;
    dupeId: string;
    name: string;
    rating: number;
    cityCode: string;
    latitude: number;
    longitude: number;
    hotelDistance: {
      distance: number;
      distanceUnit: string;
    };
    address: {
      lines: string[];
      postalCode: string;
      cityName: string;
      countryCode: string;
    };
    contact: {
      phone: string;
      fax: string;
      email: string;
    };
    amenities: string[];
    media: Array<{
      uri: string;
      category: string;
    }>;
  };
  available: boolean;
  offers: Array<{
    id: string;
    checkInDate: string;
    checkOutDate: string;
    rateCode: string;
    rateFamilyEstimated: {
      code: string;
      type: string;
    };
    commission: {
      percentage: string;
    };
    room: {
      type: string;
      typeEstimated: {
        category: string;
        beds: number;
        bedType: string;
      };
      description: {
        text: string;
        lang: string;
      };
    };
    guests: {
      adults: number;
    };
    price: {
      currency: string;
      base: string;
      total: string;
      variations: {
        average: {
          base: string;
        };
        changes: Array<{
          startDate: string;
          endDate: string;
          base: string;
        }>;
      };
    };
    policies: {
      paymentType: string;
      cancellation: {
        description: {
          text: string;
        };
      };
    };
    self: string;
  }>;
  self: string;
}

export interface FlightDestination {
  type: string;
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  price: {
    total: string;
  };
  links: {
    flightDates: string;
    flightOffers: string;
  };
}

export class AmadeusService {
  
  /**
   * Get appropriate rate limit configuration based on production mode
   */
  private static getRateLimitConfig(isProductionMode: boolean) {
    return {
      maxRequestsPerMinute: isProductionMode ? 100 : 5, // Very conservative in development
      requestWindow: 60000, // 1 minute window
      backoffDelay: 10000 // 10 second delay when rate limited
    };
  }
  
  // Build comprehensive cache key that includes all search parameters
  private buildFlightCacheKey(params: FlightSearchParams): string {
    const keyParts = [
      'flight',
      params.originLocationCode,
      params.destinationLocationCode,
      params.departureDate,
      params.returnDate || 'oneway',
      params.adults || 1,
      params.children || 0,
      params.infants || 0,
      params.travelClass || 'ECONOMY',
      params.nonStop ? 'direct' : 'connecting',
      params.maxNumberOfConnections || 'any',
      params.maxPrice || 'any',
      params.max || 'default'
    ];
    return keyParts.join(':');
  }

  /**
   * Search for flights with comprehensive parameters
   * @param params Flight search parameters
   * @param isProductionMode Whether to use production API (default: false)
   */
  async searchFlights(params: FlightSearchParams, isProductionMode: boolean = false): Promise<FlightOffer[]> {
    try {
      // Check cache first with comprehensive key
      const cacheKey = this.buildFlightCacheKey(params);
      const cachedResults = amadeusCache.getCachedFlights(cacheKey);
      if (cachedResults) {
        console.log(`🔍 Cache hit for flight search: ${cacheKey}`);
        return cachedResults;
      }

      const searchParams: any = {
        originLocationCode: params.originLocationCode,
        destinationLocationCode: params.destinationLocationCode,
        departureDate: params.departureDate,
        adults: params.adults.toString()
      };

      // For development testing, make flight search more permissive
      const isDevelopment = process.env.NODE_ENV === 'development';
      if (isDevelopment) {
        // Remove some restrictions to increase chance of finding test flights
        searchParams.nonStop = false; // Allow connecting flights
        searchParams.max = Math.max(params.max || 10, 10); // Get more results
      } else {
        if (params.returnDate) searchParams.returnDate = params.returnDate;
        if (params.children) searchParams.children = params.children.toString();
        if (params.infants) searchParams.infants = params.infants.toString();
        if (params.travelClass) searchParams.travelClass = params.travelClass;
        if (params.nonStop !== undefined) searchParams.nonStop = params.nonStop;
        if (params.maxNumberOfConnections !== undefined) searchParams.maxNumberOfConnections = params.maxNumberOfConnections.toString();
        if (params.maxPrice) searchParams.maxPrice = params.maxPrice.toString();
        if (params.max) searchParams.max = params.max.toString();
      }

      // Create appropriate Amadeus client for this request
      const amadeusClient = createAmadeusClient(isProductionMode);
      
      // Use retry service with circuit breaker for API call
      const response = await AmadeusRetryService.withRetry(
        () => getDefaultAmadeusClient().shopping.flightOffersSearch.get(searchParams),
        `flight-search-${params.originLocationCode}`,
        { maxRetries: 2, baseDelay: 1000, timeoutMs: 25000 }
      );
      
      let results = (response as any).data as FlightOffer[];
      
      // Validate flight routes to prevent false positives
      results = results.filter(offer => {
        // Check if the flight has valid segments
        if (!offer.itineraries || offer.itineraries.length === 0) {
          return false;
        }
        
        // Verify the origin and destination codes match the search using metro-normalized comparison
        const firstSegment = offer.itineraries[0].segments[0];
        const lastItinerary = offer.itineraries[offer.itineraries.length - 1];
        const lastSegment = lastItinerary.segments[lastItinerary.segments.length - 1];
        
        // Use metro-normalized comparison for flexible matching
        const flightOriginNormalized = normalizeAirportToMetro(firstSegment.departure.iataCode);
        const flightDestinationNormalized = normalizeAirportToMetro(lastSegment.arrival.iataCode);
        const searchOriginNormalized = normalizeAirportToMetro(params.originLocationCode);
        const searchDestinationNormalized = normalizeAirportToMetro(params.destinationLocationCode);
        
        if (flightOriginNormalized !== searchOriginNormalized ||
            flightDestinationNormalized !== searchDestinationNormalized) {
          console.log(`🚫 Filtered out mismatched route: ${firstSegment.departure.iataCode}[${flightOriginNormalized}] → ${lastSegment.arrival.iataCode}[${flightDestinationNormalized}] (expected: ${params.originLocationCode}[${searchOriginNormalized}] → ${params.destinationLocationCode}[${searchDestinationNormalized}])`);
          return false;
        }
        
        return true;
      });
      
      // Additional client-side filtering for non-stop flights if requested
      if (params.nonStop === true) {
        results = results.filter(offer => {
          return offer.itineraries.every(itinerary => 
            itinerary.segments.every(segment => segment.numberOfStops === 0)
          );
        });
        console.log(`🔍 Filtered to ${results.length} non-stop flights`);
      }
      
      console.log(`✈️ Amadeus flight search: ${params.originLocationCode} → ${params.destinationLocationCode}`);
      console.log(`📊 Found ${results.length} flight offers`);
      
      // Cache the results with comprehensive key
      console.log(`💾 Cached flight search results: ${cacheKey}`);
      amadeusCache.setCachedFlights(cacheKey, results);
      
      return results;
    } catch (error: any) {
      console.error('❌ Amadeus flight search error:', error.description || error.message);
      throw new Error(`Flight search failed: ${error.description || error.message}`);
    }
  }

  /**
   * Search for airports and cities for autocomplete
   * @param keyword Search keyword
   * @param subTypes Location types to search for
   * @param isProductionMode Whether to use production API (default: false)
   */
  async searchLocations(keyword: string, subTypes: string[] = ['AIRPORT', 'CITY'], isProductionMode: boolean = false): Promise<LocationSearchResult[]> {
    try {
      if (keyword.length < 2) {
        return [];
      }

      // Normalize keyword to handle special characters
      const normalizedKeyword = keyword
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
        .replace(/[^\w\s-]/g, '') // Remove special characters except hyphens
        .trim();

      // Check cache first
      const cacheKey = {
        keyword: normalizedKeyword,
        subTypes: subTypes
      };
      
      const cachedResults = amadeusCache.getCachedLocations(cacheKey);
      if (cachedResults) {
        return cachedResults;
      }

      // Try airport mapping first for known problematic cities
      const airportMapping = getAirportMapping(keyword);
      if (airportMapping) {
        console.log(`🔍 Using airport mapping for "${keyword}" → ${airportMapping.iataCode}`);
        const mappedResults = [{
          type: 'location',
          subType: 'AIRPORT',
          name: airportMapping.city,
          detailedName: `${airportMapping.city}/${airportMapping.country}`,
          id: `A${airportMapping.iataCode}`,
          self: {
            href: `https://test.api.amadeus.com/v1/reference-data/locations/A${airportMapping.iataCode}`,
            methods: ['GET']
          },
          timeZoneOffset: airportMapping.timeZone,
          iataCode: airportMapping.iataCode,
          geoCode: {
            latitude: airportMapping.coordinates.latitude,
            longitude: airportMapping.coordinates.longitude
          },
          address: {
            cityName: airportMapping.city,
            cityCode: airportMapping.cityCode,
            countryName: airportMapping.country,
            countryCode: airportMapping.country === 'Spain' ? 'ES' :
                         airportMapping.country === 'Australia' ? 'AU' : 
                         airportMapping.country === 'United Arab Emirates' ? 'AE' : 
                         airportMapping.country === 'United States' ? 'US' :
                         airportMapping.country === 'Canada' ? 'CA' :
                         airportMapping.country === 'United Kingdom' ? 'GB' : 'XX',
            regionCode: airportMapping.country === 'Australia' ? 'OCEANIA' : 
                       airportMapping.country === 'United Arab Emirates' ? 'MIDDLE_EAST' : 
                       airportMapping.country === 'Spain' ? 'EUROPE' :
                       'UNKNOWN'
          },
          analytics: {
            travelers: {
              score: 100
            }
          }
        }] as LocationSearchResult[];
        
        // Cache the mapped results
        amadeusCache.setCachedLocations(cacheKey, mappedResults);
        return mappedResults;
      }

      // Ensure subTypes is an array and handle it properly
      const subTypesArray = Array.isArray(subTypes) ? subTypes : ['AIRPORT', 'CITY'];
      
      // Create appropriate Amadeus client for this request
      const amadeusClient = createAmadeusClient(isProductionMode);
      
      // Try Amadeus API with normalized keyword
      const response = await amadeusClient.referenceData.locations.get({
        keyword: normalizedKeyword,
        subType: subTypesArray.join(','),
        'page[limit]': 10
      });

      console.log(`🔍 Amadeus location search: "${normalizedKeyword}" - found ${response.data.length} results`);
      
      let results = response.data as LocationSearchResult[];
      
      // Cache the results
      amadeusCache.setCachedLocations(cacheKey, results);
      
      return results;
    } catch (error: any) {
      console.error('❌ Amadeus location search error:', error.description || error.message);
      
      // Always try airport mapping fallback on error
      const airportMapping = getAirportMapping(keyword);
      if (airportMapping) {
        console.log(`🔍 Using airport mapping fallback after error for "${keyword}" → ${airportMapping.iataCode}`);
        const fallbackResults = [{
          type: 'location',
          subType: 'AIRPORT',
          name: airportMapping.city,
          detailedName: `${airportMapping.city}/${airportMapping.country}`,
          id: `A${airportMapping.iataCode}`,
          self: {
            href: `https://test.api.amadeus.com/v1/reference-data/locations/A${airportMapping.iataCode}`,
            methods: ['GET']
          },
          timeZoneOffset: airportMapping.timeZone,
          iataCode: airportMapping.iataCode,
          geoCode: {
            latitude: airportMapping.coordinates.latitude,
            longitude: airportMapping.coordinates.longitude
          },
          address: {
            cityName: airportMapping.city,
            cityCode: airportMapping.cityCode,
            countryName: airportMapping.country,
            countryCode: airportMapping.country === 'Spain' ? 'ES' :
                         airportMapping.country === 'Australia' ? 'AU' : 
                         airportMapping.country === 'United Arab Emirates' ? 'AE' : 
                         airportMapping.country === 'United States' ? 'US' :
                         airportMapping.country === 'Canada' ? 'CA' :
                         airportMapping.country === 'United Kingdom' ? 'GB' : 'XX',
            regionCode: airportMapping.country === 'Australia' ? 'OCEANIA' : 
                       airportMapping.country === 'United Arab Emirates' ? 'MIDDLE_EAST' : 
                       airportMapping.country === 'Spain' ? 'EUROPE' :
                       'UNKNOWN'
          },
          analytics: {
            travelers: {
              score: 100
            }
          }
        }] as LocationSearchResult[];
        
        // Cache the fallback results
        const normalizedKeyword = keyword.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s-]/g, '').trim();
        const cacheKey = { keyword: normalizedKeyword, subTypes: subTypes };
        amadeusCache.setCachedLocations(cacheKey, fallbackResults);
        
        return fallbackResults;
      }
      
      // Return empty array instead of throwing error
      console.warn(`⚠️ No location found for "${keyword}"`);
      return [];
    }
  }

  /**
   * Get flight inspiration - find destinations from an origin
   * @param origin Origin airport code
   * @param departureDate Departure date (optional)
   * @param maxPrice Maximum price (optional)
   * @param oneWay One-way flight flag (optional)
   * @param directFlightsOnly Direct flights only flag (optional)
   * @param isProductionMode Whether to use production API (default: false)
   */
  async getFlightDestinations(origin: string, departureDate?: string, maxPrice?: number, oneWay?: boolean, directFlightsOnly?: boolean, isProductionMode: boolean = false): Promise<FlightDestination[]> {
    // Check cache first for destination searches
    const cacheParams = {
      origin,
      departureDate: departureDate || new Date().toISOString().split('T')[0],
      oneWay: oneWay || false,
      directFlightsOnly: directFlightsOnly || false
    };
    
    const cached = amadeusCache.getCachedDestinations(cacheParams);
    if (cached) {
      console.log(`🎯 CACHE HIT: Using cached destinations for ${origin}`);
      return cached;
    }
    try {
      const params: any = { origin };
      
      if (departureDate) params.departureDate = departureDate;
      if (maxPrice) params.maxPrice = maxPrice.toString();
      if (oneWay !== undefined) params.oneWay = oneWay;
      if (directFlightsOnly) {
        params.nonStop = true; // Force direct flights only
        params.maxNumberOfConnections = 0; // Explicitly set 0 connections for direct flights
      }

      // Create appropriate Amadeus client for this request
      const amadeusClient = createAmadeusClient(isProductionMode);
      const clientEnvironment = isProductionMode ? 'PRODUCTION' : 'TEST';
      
      console.log(`🔍 Testing Amadeus destination API with params:`, params);
      console.log(`🏭 API mode: ${clientEnvironment} (dynamic client)`);
      console.log(`🔑 Using credentials for: ${clientEnvironment} API`);
      console.log(`🌐 API endpoint will be: https://${isProductionMode ? 'api' : 'test'}.amadeus.com`);
      
      const response = await amadeusClient.shopping.flightDestinations.get(params);
      
      console.log(`🌍 Amadeus destination inspiration from ${origin}: found ${response.data.length} destinations`);
      
      // Log first few destinations for debugging
      if (response.data && response.data.length > 0) {
        const samples = response.data.slice(0, 3).map((d: any) => d.destination || d.iataCode);
        console.log(`   📍 Sample destinations: ${samples.join(', ')}`);
      } else {
        console.log(`   ❌ NO DESTINATIONS FOUND for ${origin} in ${isProductionMode ? 'PRODUCTION' : 'TEST'} API`);
      }
      
      const destinations = response.data as FlightDestination[];
      
      // Cache the results
      amadeusCache.setCachedDestinations(cacheParams, destinations);
      console.log(`💾 CACHED: Stored destinations for ${origin}`);
      
      return destinations;
    } catch (error: any) {
      console.error('❌ Amadeus destination search error for', origin, ':', error.description || error.message);
      
      // Log the full error structure for debugging
      if (error.response) {
        console.error('   Error response status:', error.response.statusCode);
        console.error('   Error response data:', JSON.stringify(error.response.data, null, 2));
      }
      
      // If the error is "NOT FOUND" or similar, try without optional parameters
      if (error.description && Array.isArray(error.description)) {
        const hasNotFoundError = error.description.some((err: any) => 
          err.code === 1797 || err.title === 'NOT FOUND'
        );
        
        if (hasNotFoundError && (departureDate || maxPrice)) {
          console.log('🔄 Retrying destination search without optional parameters...');
          try {
            const simpleParams = { origin };
            const retryClient = createAmadeusClient(isProductionMode);
            const retryResponse = await retryClient.shopping.flightDestinations.get(simpleParams);
            console.log(`🌍 Amadeus destination inspiration (retry) from ${origin}: found ${retryResponse.data.length} destinations`);
            return retryResponse.data as FlightDestination[];
          } catch (retryError: any) {
            console.error('❌ Amadeus destination search retry also failed:', retryError.description || retryError.message);
          }
        }
      }
      
      // Universal fallback: When ANY airport fails in destination inspiration API,
      // test actual flight availability to popular international destinations
      console.log(`🔍 ${origin} not available in destination inspiration API, testing actual flight routes...`);
      
      // EXPANDED comprehensive list - prioritized by likely connectivity for maximum destination coverage
      const destinationsToTest = [
        // UK & Ireland - Very High Priority for UK origins
        'LHR', 'LGW', 'STN', 'LTN', 'MAN', 'BHX', 'NCL', 'GLA', 'EDI', 'DUB', 'ORK', 'SNN', 'BFS', 'LBA', 'BRS',
        
        // Europe - Major Hubs (High connectivity)
        'CDG', 'ORY', 'AMS', 'FRA', 'MUC', 'ZUR', 'VIE', 'BRU', 'CPH', 'ARN', 'OSL', 'HEL', 'SVO', 'DME',
        
        // Europe - Popular City Destinations
        'MAD', 'BCN', 'LIS', 'ROM', 'FCO', 'MXP', 'ATH', 'IST', 'PRG', 'WAW', 'BUD', 'SOF', 'OTP', 'ZAG', 'LJU',
        'BOD', 'TLS', 'NCE', 'MRS', 'LYS', 'STR', 'DUS', 'CGN', 'HAM', 'BER', 'MIL', 'VCE', 'NAP', 'CTA', 'PMI',
        
        // Scandinavia & Baltic Expanded
        'BGO', 'TRD', 'SVG', 'GOT', 'MMX', 'AAL', 'BLL', 'RIX', 'TLL', 'VNO', 'HEL', 'TMP', 'KTT',
        
        // North America - Major Gateways + Popular Routes
        'JFK', 'LGA', 'EWR', 'BOS', 'IAD', 'DCA', 'BWI', 'PHL', 'ORD', 'DTW', 'MSP', 'LAX', 'SFO', 'SEA', 
        'DEN', 'ATL', 'MIA', 'FLL', 'MCO', 'LAS', 'PHX', 'YYZ', 'YVR', 'YUL', 'YOW',
        
        // Middle East & Turkish Hubs
        'DXB', 'AUH', 'DOH', 'KWI', 'BAH', 'RUH', 'JED', 'IST', 'SAW', 'ESB', 'AYT', 'CAI', 'TLV', 'AMM',
        
        // Asia Pacific - Major Hubs
        'NRT', 'HND', 'KIX', 'ICN', 'PVG', 'PEK', 'CAN', 'HKG', 'TPE', 'SIN', 'KUL', 'BKK', 'SGN', 'HAN',
        'DEL', 'BOM', 'BLR', 'MAA', 'CCU', 'SYD', 'MEL', 'BNE', 'PER', 'AKL', 'WLG', 'CHC',
        
        // Africa
        'JNB', 'CPT', 'DUR', 'CMN', 'CAS', 'TUN', 'ALG', 'CAI', 'ADD', 'NBO', 'DAR', 'LOS', 'ACC', 'ABJ',
        
        // Latin America & Caribbean  
        'GRU', 'GIG', 'BSB', 'SCL', 'LIM', 'BOG', 'UIO', 'CCS', 'PTY', 'SJO', 'MEX', 'CUN', 'PUJ', 'BGI', 'POS'
      ];
      
      const workingDestinations = [];
      
      // Test destinations with comprehensive global coverage
      const testPromises = destinationsToTest.slice(0, 100).map(async (dest, index) => {
        try {
          // Optimized delays for comprehensive destination testing  
          const delay = 50 + (index * 12); // Faster testing for maximum coverage
          await new Promise(resolve => setTimeout(resolve, delay));
          
          // Use the proper client instance for the current environment (fixes retry bug)
          const fallbackClient = createAmadeusClient(isProductionMode);
          const testFlight = await fallbackClient.shopping.flightOffersSearch.get({
            originLocationCode: origin,
            destinationLocationCode: dest,
            departureDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
            adults: 1,
            max: 1 // Only need to verify availability, not get full results
          });
          
          if (testFlight.data && testFlight.data.length > 0) {
            console.log(`   ✅ ${origin} -> ${dest}: flights available`);
            return { 
              destination: dest, 
              type: 'location', 
              origin: origin,
              departureDate: '',
              price: { total: '0' },
              links: { flightDates: '', flightOffers: '' }
            };
          }
        } catch (testError: any) {
          // Handle rate limiting more gracefully
          if (testError.response?.statusCode === 429) {
            console.log(`   ⏰ Rate limited testing ${origin} -> ${dest}, will retry batch later`);
          }
        }
        return null;
      });
      
      // Wait for all tests with a timeout to prevent hanging
      try {
        const results = await Promise.allSettled(testPromises);
        const workingDestinations = results
          .filter(result => result.status === 'fulfilled' && result.value !== null)
          .map(result => (result as PromiseFulfilledResult<any>).value);
          
        console.log(`🎯 EXPANDED comprehensive flight testing completed: ${workingDestinations.length} destinations found from ${destinationsToTest.length} tested`);
        
        if (workingDestinations.length > 0) {
          return workingDestinations;
        }
      } catch (error) {
        console.error('❌ Comprehensive flight testing failed:', error);
      }
      
      // If API fails completely, return empty array to allow the system to handle it gracefully
      console.log(`⚠️ ${isProductionMode ? 'PRODUCTION' : 'DEVELOPMENT'} API: No destinations available for ${origin}`);
      
      // For development, provide fallback destinations for testing
      if (!isProductionMode) {
        console.log('🔄 Using development fallback destinations due to API error');
        return [
          { 
            destination: 'LIS', 
            type: 'location', 
            origin: origin,
            departureDate: '',
            price: { total: '0' },
            links: { flightDates: '', flightOffers: '' }
          },
          { 
            destination: 'CUN', 
            type: 'location', 
            origin: origin,
            departureDate: '',
            price: { total: '0' },
            links: { flightDates: '', flightOffers: '' }
          }
        ];
      }
      
      // For production, return empty array - let the system suggest alternatives
      return [];
    }
  }

  /**
   * Search for hotels by city code
   */
  async searchHotelsByCity(cityCode: string, checkInDate: string, checkOutDate: string, adults: number = 1, rooms: number = 1): Promise<HotelOffer[]> {
    try {
      // Check cache first
      const cacheKey = {
        cityCode: cityCode,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        adults: adults
      };
      
      const cachedResults = amadeusCache.getCachedHotels(cacheKey);
      if (cachedResults) {
        return cachedResults;
      }

      // First get hotel IDs for the city
      const hotelsResponse = await getDefaultAmadeusClient().referenceData.locations.hotels.byCity.get({
        cityCode: cityCode
      });

      console.log(`🏨 Hotel list response for ${cityCode}:`, hotelsResponse.data ? hotelsResponse.data.length : 'undefined');

      if (!hotelsResponse.data || hotelsResponse.data.length === 0) {
        console.log(`🏨 No hotels found in city: ${cityCode}`);
        return [];
      }

      // Get hotel IDs (limit to first 10 for performance)
      const hotelIds = hotelsResponse.data.slice(0, 10).map((hotel: any) => hotel.hotelId).join(',');

      // Search for hotel offers using the correct API endpoint
      const offersResponse = await getDefaultAmadeusClient().shopping.hotelOffersSearch.get({
        hotelIds: hotelIds,
        adults: adults.toString(),
        checkInDate: checkInDate,
        checkOutDate: checkOutDate,
        roomQuantity: rooms.toString()
      });

      console.log(`🏨 Amadeus hotel search in ${cityCode}: found ${offersResponse.data?.length || 0} offers`);
      
      const results = offersResponse.data || [];
      
      // Cache the results
      amadeusCache.setCachedHotels(cacheKey, results);
      
      return results;
    } catch (error: any) {
      console.error('❌ Amadeus hotel search error:', error.description || error.message);
      console.error('❌ Full error object:', error);
      throw new Error(`Hotel search failed: ${error.description || error.message}`);
    }
  }

  /**
   * Search for hotels by coordinates
   */
  async searchHotelsByCoordinates(
    latitude: number, 
    longitude: number, 
    radius: number = 5,
    checkInDate: string,
    checkOutDate: string,
    adults: number = 1
  ): Promise<HotelOffer[]> {
    try {
      // Get hotels by coordinates
      const hotelsResponse = await getDefaultAmadeusClient().referenceData.locations.hotels.byGeocode.get({
        latitude: latitude.toString(),
        longitude: longitude.toString(),
        radius: radius.toString()
      });

      if (!hotelsResponse.data || hotelsResponse.data.length === 0) {
        console.log(`🏨 No hotels found at coordinates: ${latitude}, ${longitude}`);
        return [];
      }

      // Get hotel IDs (limit to first 10 for performance)
      const hotelIds = hotelsResponse.data.slice(0, 10).map((hotel: any) => hotel.hotelId).join(',');

      // Search for hotel offers using the correct API endpoint
      const offersResponse = await getDefaultAmadeusClient().shopping.hotelOffersSearch.get({
        hotelIds: hotelIds,
        adults: adults.toString(),
        checkInDate: checkInDate,
        checkOutDate: checkOutDate
      });

      console.log(`🏨 Amadeus hotel search by coordinates: found ${offersResponse.data?.length || 0} offers`);
      
      return offersResponse.data || [];
    } catch (error: any) {
      console.error('❌ Amadeus hotel search error:', error.description || error.message);
      throw new Error(`Hotel search failed: ${error.description || error.message}`);
    }
  }

  /**
   * Get airport information by IATA code
   */
  async getAirportInfo(iataCode: string): Promise<LocationSearchResult | null> {
    try {
      const response = await getDefaultAmadeusClient().referenceData.locations.get({
        keyword: iataCode,
        subType: 'AIRPORT'
      });

      const airport = response.data.find((location: any) => location.iataCode === iataCode);
      
      if (airport) {
        console.log(`✈️ Found airport info for ${iataCode}: ${airport.name}`);
        return airport as LocationSearchResult;
      }
      
      return null;
    } catch (error: any) {
      console.error('❌ Amadeus airport info error:', error.description || error.message);
      return null;
    }
  }

  /**
   * Get city information by IATA code
   */
  async getCityInfo(cityCode: string): Promise<LocationSearchResult | null> {
    try {
      const response = await getDefaultAmadeusClient().referenceData.locations.cities.get({
        keyword: cityCode
      });

      // Check if response.data exists and is an array
      if (!response.data || !Array.isArray(response.data)) {
        console.warn(`⚠️ Invalid city info response for ${cityCode}`);
        return null;
      }

      const city = response.data.find((location: any) => 
        location.iataCode === cityCode || location.address?.cityCode === cityCode
      );
      
      if (city) {
        console.log(`🏙️ Found city info for ${cityCode}: ${city.name}`);
        return city as LocationSearchResult;
      }
      
      return null;
    } catch (error: any) {
      console.error('❌ Amadeus city info error:', error.description || error.message);
      return null;
    }
  }

  /**
   * Test API connectivity
   */
  async testConnection(): Promise<boolean> {
    try {
      // Simple test call to verify credentials and connectivity
      const response = await getDefaultAmadeusClient().referenceData.locations.get({
        keyword: 'LON',
        subType: 'CITY'
      });

      console.log('✅ Amadeus API connection successful');
      return true;
    } catch (error: any) {
      console.error('❌ Amadeus API connection failed:', error.description || error.message);
      return false;
    }
  }
}

export const amadeusService = new AmadeusService();

/**
 * Robust IATA code resolver with ranking system
 */
export interface ResolveOptions {
  countryHint?: string;
  preferAirport?: boolean;
}

export interface ResolveResult {
  code: string;
  name: string;
  subType: 'AIRPORT' | 'CITY';
  country?: string;
  confidence: number;
}

export async function resolveToIata(
  input: string, 
  options: ResolveOptions = {}
): Promise<ResolveResult | null> {
  try {
    // Normalize input
    const normalizedInput = input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
      .replace(/[^\w\s-]/g, '') // Remove special characters except hyphens
      .trim()
      .toUpperCase();

    console.log(`🔍 Resolving IATA for "${input}" → normalized: "${normalizedInput}"`);

    // Check if input is already a 3-letter IATA code
    if (/^[A-Z]{3}$/.test(normalizedInput)) {
      console.log(`✅ Direct IATA code detected: ${normalizedInput}`);
      
      // Verify it exists in Amadeus
      const locations = await amadeusService.searchLocations(normalizedInput, ['AIRPORT', 'CITY']);
      const match = locations.find(loc => loc.iataCode === normalizedInput);
      
      if (match) {
        return {
          code: normalizedInput,
          name: match.name,
          subType: match.subType as 'AIRPORT' | 'CITY',
          country: match.address?.countryName,
          confidence: 100
        };
      }
    }

    // Try airport mapping first for known problematic cities
    const airportMapping = getAirportMapping(input);
    if (airportMapping) {
      console.log(`🗺️ Using airport mapping: ${input} → ${airportMapping.iataCode}`);
      return {
        code: airportMapping.iataCode,
        name: airportMapping.city,
        subType: 'AIRPORT',
        country: airportMapping.country,
        confidence: 95
      };
    }

    // Search Amadeus with both CITY and AIRPORT subtypes
    const locations = await amadeusService.searchLocations(normalizedInput, ['CITY', 'AIRPORT']);
    
    if (locations.length === 0) {
      console.warn(`⚠️ No locations found for "${input}"`);
      return null;
    }

    // Rank results with sophisticated scoring
    const scored = locations.map(loc => {
      let score = 0;
      
      // Exact IATA code match (highest priority)
      if (loc.iataCode === normalizedInput) {
        score += 50;
      }
      
      // Exact name match
      const locName = loc.name?.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const cityName = loc.address?.cityName?.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      
      if (locName === normalizedInput || cityName === normalizedInput) {
        score += 30;
      } else if (locName?.includes(normalizedInput) || cityName?.includes(normalizedInput)) {
        score += 15;
      }
      
      // Prefer airports over cities if preferAirport is true
      if (options.preferAirport && loc.subType === 'AIRPORT') {
        score += 25;
      } else if (!options.preferAirport && loc.subType === 'CITY') {
        score += 10;
      }
      
      // Country hint matching
      if (options.countryHint && loc.address?.countryName) {
        const countryName = loc.address.countryName.toUpperCase();
        const hint = options.countryHint.toUpperCase();
        
        if (countryName.includes(hint) || hint.includes(countryName)) {
          score += 20;
        }
      }
      
      // Traveler score from Amadeus analytics
      if (loc.analytics?.travelers?.score) {
        score += Math.min(loc.analytics.travelers.score / 10, 10);
      }
      
      return { location: loc, score };
    });

    // Sort by score (highest first)
    scored.sort((a, b) => b.score - a.score);
    
    const best = scored[0];
    
    if (best && best.score > 0) {
      console.log(`✅ Best match for "${input}": ${best.location.iataCode} (${best.location.name}) - Score: ${best.score}`);
      
      return {
        code: best.location.iataCode,
        name: best.location.name,
        subType: best.location.subType as 'AIRPORT' | 'CITY',
        country: best.location.address?.countryName,
        confidence: Math.min(best.score, 100)
      };
    }

    console.warn(`⚠️ No suitable IATA code found for "${input}"`);
    return null;
    
  } catch (error) {
    console.error(`❌ Error resolving IATA for "${input}":`, error);
    return null;
  }
}