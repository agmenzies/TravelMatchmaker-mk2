import { FlightOffer, HotelOffer, LocationSearchResult } from './amadeus-service';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

interface FlightCacheKey {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  adults: number;
}

interface HotelCacheKey {
  cityCode: string;
  checkIn: string;
  checkOut: string;
  adults: number;
}

interface LocationCacheKey {
  keyword: string;
  subTypes: string[];
}

interface DestinationCacheKey {
  origin: string;
  departureDate: string;
  oneWay?: boolean;
}

interface CitySearchCacheKey {
  cityName: string;
  airports: string[];
  searchDate: string;
  searchType: 'locations' | 'destinations' | 'flights';
}

interface CacheMetrics {
  hits: number;
  misses: number;
  totalRequests: number;
  hitRate: number;
  lastReset: number;
}

export class AmadeusCache {
  private flightCache = new Map<string, CacheEntry<FlightOffer[]>>();
  private hotelCache = new Map<string, CacheEntry<HotelOffer[]>>();
  private locationCache = new Map<string, CacheEntry<LocationSearchResult[]>>();
  private destinationCache = new Map<string, CacheEntry<any[]>>();
  private citySearchCache = new Map<string, CacheEntry<any>>();
  private multiAirportCache = new Map<string, CacheEntry<LocationSearchResult[]>>();
  
  // Cache metrics for performance monitoring
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    totalRequests: 0,
    hitRate: 0,
    lastReset: Date.now()
  };
  
  // Cache durations in milliseconds
  private readonly FLIGHT_CACHE_DURATION = 30 * 60 * 1000; // 30 minutes
  private readonly HOTEL_CACHE_DURATION = 60 * 60 * 1000; // 1 hour
  private readonly LOCATION_CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours
  private readonly DESTINATION_CACHE_DURATION = 60 * 60 * 1000; // 1 hour
  private readonly CITY_SEARCH_CACHE_DURATION = 6 * 60 * 60 * 1000; // 6 hours for city-level searches
  private readonly MULTI_AIRPORT_CACHE_DURATION = 12 * 60 * 60 * 1000; // 12 hours for multi-airport city data

  private generateFlightCacheKey(params: FlightCacheKey): string {
    return `flight:${params.origin}:${params.destination}:${params.departureDate}:${params.returnDate || 'oneway'}:${params.adults}`;
  }

  private generateHotelCacheKey(params: HotelCacheKey): string {
    return `hotel:${params.cityCode}:${params.checkIn}:${params.checkOut}:${params.adults}`;
  }

  private generateLocationCacheKey(params: LocationCacheKey): string {
    return `location:${params.keyword}:${params.subTypes.join(',')}`;
  }

  private generateDestinationCacheKey(params: DestinationCacheKey): string {
    return `destination:${params.origin}:${params.departureDate}:${params.oneWay ? 'oneway' : 'roundtrip'}`;
  }

  private generateCitySearchCacheKey(params: CitySearchCacheKey): string {
    const airportsList = params.airports.sort().join(',');
    return `city_search:${params.cityName}:${airportsList}:${params.searchType}:${params.searchDate}`;
  }

  private generateMultiAirportCacheKey(cityName: string, airports: string[]): string {
    const airportsList = airports.sort().join(',');
    return `multi_airport:${cityName}:${airportsList}`;
  }

  private isExpired(entry: CacheEntry<any>): boolean {
    return Date.now() > entry.expiresAt;
  }

  private recordCacheHit(): void {
    this.metrics.hits++;
    this.metrics.totalRequests++;
    this.updateHitRate();
  }

  private recordCacheMiss(): void {
    this.metrics.misses++;
    this.metrics.totalRequests++;
    this.updateHitRate();
  }

  private updateHitRate(): void {
    if (this.metrics.totalRequests > 0) {
      this.metrics.hitRate = (this.metrics.hits / this.metrics.totalRequests) * 100;
    }
  }

  private cleanupExpiredEntries(): void {
    const now = Date.now();
    let totalCleaned = 0;
    
    // Clean flight cache
    const flightKeysToDelete: string[] = [];
    Array.from(this.flightCache.entries()).forEach(([key, entry]) => {
      if (now > entry.expiresAt) {
        flightKeysToDelete.push(key);
      }
    });
    flightKeysToDelete.forEach(key => this.flightCache.delete(key));
    totalCleaned += flightKeysToDelete.length;
    
    // Clean hotel cache  
    const hotelKeysToDelete: string[] = [];
    Array.from(this.hotelCache.entries()).forEach(([key, entry]) => {
      if (now > entry.expiresAt) {
        hotelKeysToDelete.push(key);
      }
    });
    hotelKeysToDelete.forEach(key => this.hotelCache.delete(key));
    totalCleaned += hotelKeysToDelete.length;
    
    // Clean location cache
    const locationKeysToDelete: string[] = [];
    Array.from(this.locationCache.entries()).forEach(([key, entry]) => {
      if (now > entry.expiresAt) {
        locationKeysToDelete.push(key);
      }
    });
    locationKeysToDelete.forEach(key => this.locationCache.delete(key));
    totalCleaned += locationKeysToDelete.length;
    
    // Clean destination cache
    const destinationKeysToDelete: string[] = [];
    Array.from(this.destinationCache.entries()).forEach(([key, entry]) => {
      if (now > entry.expiresAt) {
        destinationKeysToDelete.push(key);
      }
    });
    destinationKeysToDelete.forEach(key => this.destinationCache.delete(key));
    totalCleaned += destinationKeysToDelete.length;
    
    // Clean city search cache
    const citySearchKeysToDelete: string[] = [];
    Array.from(this.citySearchCache.entries()).forEach(([key, entry]) => {
      if (now > entry.expiresAt) {
        citySearchKeysToDelete.push(key);
      }
    });
    citySearchKeysToDelete.forEach(key => this.citySearchCache.delete(key));
    totalCleaned += citySearchKeysToDelete.length;
    
    // Clean multi-airport cache
    const multiAirportKeysToDelete: string[] = [];
    Array.from(this.multiAirportCache.entries()).forEach(([key, entry]) => {
      if (now > entry.expiresAt) {
        multiAirportKeysToDelete.push(key);
      }
    });
    multiAirportKeysToDelete.forEach(key => this.multiAirportCache.delete(key));
    totalCleaned += multiAirportKeysToDelete.length;
    
    if (totalCleaned > 0) {
      console.log(`🧹 Cleaned ${totalCleaned} expired cache entries`);
    }
  }

  // Flight caching methods
  getCachedFlights(key: string): FlightOffer[] | null {
    const entry = this.flightCache.get(key);
    
    if (entry && !this.isExpired(entry)) {
      console.log(`🔍 Cache hit for flight search: ${key}`);
      this.recordCacheHit();
      return entry.data;
    }
    
    if (entry && this.isExpired(entry)) {
      this.flightCache.delete(key);
    }
    
    this.recordCacheMiss();
    return null;
  }

  setCachedFlights(key: string, flights: FlightOffer[]): void {
    const now = Date.now();
    
    this.flightCache.set(key, {
      data: flights,
      timestamp: now,
      expiresAt: now + this.FLIGHT_CACHE_DURATION
    });
    
    console.log(`💾 Cached flight search results: ${key}`);
  }

  // Hotel caching methods
  getCachedHotels(params: HotelCacheKey): HotelOffer[] | null {
    const key = this.generateHotelCacheKey(params);
    const entry = this.hotelCache.get(key);
    
    if (entry && !this.isExpired(entry)) {
      console.log(`🔍 Cache hit for hotel search: ${key}`);
      return entry.data;
    }
    
    if (entry && this.isExpired(entry)) {
      this.hotelCache.delete(key);
    }
    
    return null;
  }

  setCachedHotels(params: HotelCacheKey, hotels: HotelOffer[]): void {
    const key = this.generateHotelCacheKey(params);
    const now = Date.now();
    
    this.hotelCache.set(key, {
      data: hotels,
      timestamp: now,
      expiresAt: now + this.HOTEL_CACHE_DURATION
    });
    
    console.log(`💾 Cached hotel search results: ${key}`);
  }

  // Location caching methods
  getCachedLocations(params: LocationCacheKey): LocationSearchResult[] | null {
    const key = this.generateLocationCacheKey(params);
    const entry = this.locationCache.get(key);
    
    if (entry && !this.isExpired(entry)) {
      console.log(`🔍 Cache hit for location search: ${key}`);
      return entry.data;
    }
    
    if (entry && this.isExpired(entry)) {
      this.locationCache.delete(key);
    }
    
    return null;
  }

  setCachedLocations(params: LocationCacheKey, locations: LocationSearchResult[]): void {
    const key = this.generateLocationCacheKey(params);
    const now = Date.now();
    
    this.locationCache.set(key, {
      data: locations,
      timestamp: now,
      expiresAt: now + this.LOCATION_CACHE_DURATION
    });
    
    console.log(`💾 Cached location search results: ${key}`);
  }

  // Destination caching methods
  getCachedDestinations(params: DestinationCacheKey): any[] | null {
    const key = this.generateDestinationCacheKey(params);
    const entry = this.destinationCache.get(key);
    
    if (entry && !this.isExpired(entry)) {
      console.log(`🔍 Cache hit for destination search: ${key}`);
      return entry.data;
    }
    
    if (entry && this.isExpired(entry)) {
      this.destinationCache.delete(key);
    }
    
    return null;
  }

  setCachedDestinations(params: DestinationCacheKey, destinations: any[]): void {
    const key = this.generateDestinationCacheKey(params);
    const now = Date.now();
    
    this.destinationCache.set(key, {
      data: destinations,
      timestamp: now,
      expiresAt: now + this.DESTINATION_CACHE_DURATION
    });
    
    console.log(`💾 Cached destination search results: ${key}`);
  }

  // Multi-airport city caching methods for enhanced performance
  getCachedCitySearch(params: CitySearchCacheKey): any | null {
    const key = this.generateCitySearchCacheKey(params);
    const entry = this.citySearchCache.get(key);
    
    if (entry && !this.isExpired(entry)) {
      console.log(`🏙️ Cache hit for city search: ${params.cityName} (${params.airports.join(', ')})`);
      this.recordCacheHit();
      return entry.data;
    }
    
    if (entry && this.isExpired(entry)) {
      this.citySearchCache.delete(key);
    }
    
    this.recordCacheMiss();
    return null;
  }

  setCachedCitySearch(params: CitySearchCacheKey, data: any): void {
    const key = this.generateCitySearchCacheKey(params);
    const now = Date.now();
    
    this.citySearchCache.set(key, {
      data: data,
      timestamp: now,
      expiresAt: now + this.CITY_SEARCH_CACHE_DURATION
    });
    
    console.log(`🏙️ Cached city search: ${params.cityName} with ${params.airports.length} airports`);
  }

  // Multi-airport location caching
  getCachedMultiAirportLocations(cityName: string, airports: string[]): LocationSearchResult[] | null {
    const key = this.generateMultiAirportCacheKey(cityName, airports);
    const entry = this.multiAirportCache.get(key);
    
    if (entry && !this.isExpired(entry)) {
      console.log(`✈️ Cache hit for multi-airport city: ${cityName} (${airports.join(', ')})`);
      this.recordCacheHit();
      return entry.data;
    }
    
    if (entry && this.isExpired(entry)) {
      this.multiAirportCache.delete(key);
    }
    
    this.recordCacheMiss();
    return null;
  }

  setCachedMultiAirportLocations(cityName: string, airports: string[], locations: LocationSearchResult[]): void {
    const key = this.generateMultiAirportCacheKey(cityName, airports);
    const now = Date.now();
    
    this.multiAirportCache.set(key, {
      data: locations,
      timestamp: now,
      expiresAt: now + this.MULTI_AIRPORT_CACHE_DURATION
    });
    
    console.log(`✈️ Cached multi-airport locations for ${cityName}: ${airports.length} airports`);
  }

  // Cache composition: Combine cache data from multiple airports for a city
  composeCityCache(cityName: string, airportData: Map<string, any[]>): any[] {
    console.log(`🔄 Composing city cache for ${cityName} from ${airportData.size} airports`);
    
    const composedResults: any[] = [];
    const seenDestinations = new Set<string>();
    
    // Merge results from all airports, deduplicating by destination code
    airportData.forEach((data, airport) => {
      data.forEach(item => {
        const destCode = item.destination || item.iataCode || item.id;
        if (destCode && !seenDestinations.has(destCode)) {
          seenDestinations.add(destCode);
          composedResults.push({
            ...item,
            sourceAirport: airport,
            cityName: cityName,
            isComposed: true
          });
        }
      });
    });
    
    console.log(`🔗 Composed ${composedResults.length} unique destinations for ${cityName} from ${airportData.size} airports`);
    return composedResults;
  }

  // Enhanced cache statistics and management
  getCacheStats(): {
    flights: { count: number; size: number };
    hotels: { count: number; size: number };
    locations: { count: number; size: number };
    destinations: { count: number; size: number };
    citySearches: { count: number; size: number };
    multiAirport: { count: number; size: number };
    metrics: CacheMetrics;
  } {
    this.cleanupExpiredEntries();
    
    return {
      flights: {
        count: this.flightCache.size,
        size: JSON.stringify(Array.from(this.flightCache.entries())).length
      },
      hotels: {
        count: this.hotelCache.size,
        size: JSON.stringify(Array.from(this.hotelCache.entries())).length
      },
      locations: {
        count: this.locationCache.size,
        size: JSON.stringify(Array.from(this.locationCache.entries())).length
      },
      destinations: {
        count: this.destinationCache.size,
        size: JSON.stringify(Array.from(this.destinationCache.entries())).length
      },
      citySearches: {
        count: this.citySearchCache.size,
        size: JSON.stringify(Array.from(this.citySearchCache.entries())).length
      },
      multiAirport: {
        count: this.multiAirportCache.size,
        size: JSON.stringify(Array.from(this.multiAirportCache.entries())).length
      },
      metrics: { ...this.metrics }
    };
  }

  // Get cache metrics with performance insights
  getCacheMetrics(): CacheMetrics & {
    totalCacheSize: number;
    oldestEntry: number;
    newestEntry: number;
    recommendedCleanup: boolean;
  } {
    const allEntries: CacheEntry<any>[] = [];
    
    // Collect all cache entries with timestamps
    this.flightCache.forEach(entry => allEntries.push(entry));
    this.hotelCache.forEach(entry => allEntries.push(entry));
    this.locationCache.forEach(entry => allEntries.push(entry));
    this.destinationCache.forEach(entry => allEntries.push(entry));
    this.citySearchCache.forEach(entry => allEntries.push(entry));
    this.multiAirportCache.forEach(entry => allEntries.push(entry));
    
    const totalCacheSize = this.flightCache.size + this.hotelCache.size + 
                          this.locationCache.size + this.destinationCache.size +
                          this.citySearchCache.size + this.multiAirportCache.size;
    
    const timestamps = allEntries.map(entry => entry.timestamp);
    const oldestEntry = Math.min(...timestamps) || Date.now();
    const newestEntry = Math.max(...timestamps) || Date.now();
    const recommendedCleanup = totalCacheSize > 1000 || (Date.now() - oldestEntry) > 24 * 60 * 60 * 1000;
    
    return {
      ...this.metrics,
      totalCacheSize,
      oldestEntry,
      newestEntry,
      recommendedCleanup
    };
  }

  // Reset cache metrics
  resetMetrics(): void {
    this.metrics = {
      hits: 0,
      misses: 0,
      totalRequests: 0,
      hitRate: 0,
      lastReset: Date.now()
    };
    console.log('📊 Cache metrics reset');
  }

  clearCache(): void {
    this.flightCache.clear();
    this.hotelCache.clear();
    this.locationCache.clear();
    this.destinationCache.clear();
    this.citySearchCache.clear();
    this.multiAirportCache.clear();
    this.resetMetrics();
    console.log('🗑️ All caches cleared');
  }

  // Periodic cleanup (should be called regularly)
  startPeriodicCleanup(): NodeJS.Timeout {
    return setInterval(() => {
      this.cleanupExpiredEntries();
    }, 5 * 60 * 1000); // Clean every 5 minutes
  }
}

export const amadeusCache = new AmadeusCache();

// Clear cache on startup to ensure fresh data
amadeusCache.clearCache();