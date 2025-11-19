/**
 * Comprehensive Route Enumeration Service
 * 
 * Aggregates route data from multiple sources to achieve production-scale destination coverage.
 * Replaces date-bound API destination searches with comprehensive route enumeration.
 * 
 * Features:
 * - Kiwi Routes API integration for real-time route networks
 * - OpenFlights Database as baseline/fallback data source
 * - Intelligent source prioritization and fallback handling
 * - Metro-level route aggregation for multi-airport cities
 * - High-performance caching with route set unions
 * - Fast intersection algorithms for common destination finding
 * 
 * Target Coverage:
 * - London (LON): 150+ destinations from LHR+LGW+LCY+STN+LTN routes
 * - Edinburgh (EDI): 40+ destinations from comprehensive route data
 * - Common LON∩EDI: 20+ destinations (vs current 2)
 */

import { kiwiService } from './kiwi-service';
import { openFlightsDataService } from './openflights-data-service';
import { 
  normalizeAirportToMetro, 
  getMetroRepresentativeAirport, 
  isMetropolitanAirport,
  MetroNormalizationMaps
} from './metro-normalizer';

export interface RouteSource {
  provider: 'kiwi' | 'openflights';
  lastUpdated: Date;
  routeCount: number;
  coverage: 'complete' | 'partial' | 'failed';
}

export interface AggregatedRouteData {
  airport: string;
  destinations: Set<string>;
  sources: RouteSource[];
  metroCode: string;
  lastUpdated: Date;
  confidence: number; // 0.0-1.0 based on source reliability and freshness
}

export interface MetroRouteUnion {
  metroCode: string;
  cityName: string;
  airports: string[];
  allDestinations: Set<string>; // Union of all airport routes in metro
  perAirportDestinations: Map<string, Set<string>>;
  sources: RouteSource[];
  lastUpdated: Date;
  destinationCount: number;
}

export interface CommonDestinationResult {
  commonDestinations: Set<string>;
  sourceMetrics: {
    totalMetroAreas: number;
    successfulSources: number;
    combinedDestinationCount: number;
    intersectionSize: number;
    coverageScore: number; // 0.0-1.0 based on data completeness
  };
  metroBreakdown: Array<{
    metroCode: string;
    destinationCount: number;
    primarySources: string[];
  }>;
  processingTime: number;
}

export class RouteEnumerationService {
  private routeCache = new Map<string, AggregatedRouteData>();
  private metroRouteCache = new Map<string, MetroRouteUnion>();
  private readonly CACHE_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours
  private readonly MAX_PARALLEL_REQUESTS = 10;

  constructor() {
    console.log('🚀 Route Enumeration Service initialized');
    console.log('📊 Targeting LON: 150+ destinations, EDI: 40+ destinations');
  }

  /**
   * Get comprehensive route data for a single airport from all available sources
   */
  async getAirportRoutes(airportCode: string, useCache = true): Promise<AggregatedRouteData> {
    const cacheKey = airportCode.toUpperCase();
    
    // Check cache first
    if (useCache && this.routeCache.has(cacheKey)) {
      const cached = this.routeCache.get(cacheKey)!;
      if (Date.now() - cached.lastUpdated.getTime() < this.CACHE_EXPIRY) {
        console.log(`📋 Route cache hit for ${airportCode}: ${cached.destinations.size} destinations`);
        return cached;
      }
    }

    console.log(`🔍 Fetching comprehensive route data for ${airportCode}`);
    const startTime = Date.now();
    
    const sources: RouteSource[] = [];
    let allDestinations = new Set<string>();
    
    // Try Kiwi Routes API first (real-time, comprehensive)
    try {
      console.log(`🥝 Querying Kiwi routes for ${airportCode}...`);
      const kiwiDestinations = await kiwiService.getDestinationCodesFromAirport(airportCode);
      
      if (kiwiDestinations.size > 0) {
        sources.push({
          provider: 'kiwi',
          lastUpdated: new Date(),
          routeCount: kiwiDestinations.size,
          coverage: 'complete'
        });
        
        // Add all Kiwi destinations to aggregated set
        kiwiDestinations.forEach(dest => allDestinations.add(dest));
        console.log(`✅ Kiwi: Found ${kiwiDestinations.size} destinations from ${airportCode}`);
      } else {
        sources.push({
          provider: 'kiwi',
          lastUpdated: new Date(),
          routeCount: 0,
          coverage: 'failed'
        });
        console.log(`❌ Kiwi: No routes found for ${airportCode}`);
      }
    } catch (error) {
      console.error(`🥝 Kiwi routes error for ${airportCode}:`, error);
      sources.push({
        provider: 'kiwi',
        lastUpdated: new Date(),
        routeCount: 0,
        coverage: 'failed'
      });
    }

    // Always query OpenFlights as baseline/fallback
    try {
      console.log(`🛩️ Querying OpenFlights routes for ${airportCode}...`);
      const openflightsDestinations = await openFlightsDataService.getDestinationCodesFromAirport(airportCode);
      
      if (openflightsDestinations.size > 0) {
        sources.push({
          provider: 'openflights',
          lastUpdated: new Date(),
          routeCount: openflightsDestinations.size,
          coverage: 'complete'
        });
        
        // Union with existing destinations (Kiwi + OpenFlights)
        const beforeUnion = allDestinations.size;
        openflightsDestinations.forEach(dest => allDestinations.add(dest));
        const newDestinations = allDestinations.size - beforeUnion;
        
        console.log(`✅ OpenFlights: Found ${openflightsDestinations.size} destinations, added ${newDestinations} new`);
      } else {
        sources.push({
          provider: 'openflights',
          lastUpdated: new Date(),
          routeCount: 0,
          coverage: 'partial'
        });
        console.log(`⚠️ OpenFlights: No routes found for ${airportCode}`);
      }
    } catch (error) {
      console.error(`🛩️ OpenFlights routes error for ${airportCode}:`, error);
      sources.push({
        provider: 'openflights',
        lastUpdated: new Date(),
        routeCount: 0,
        coverage: 'failed'
      });
    }

    // Calculate confidence based on source availability and coverage
    const confidence = this.calculateConfidence(sources, allDestinations.size);
    
    const aggregatedData: AggregatedRouteData = {
      airport: airportCode.toUpperCase(),
      destinations: allDestinations,
      sources,
      metroCode: normalizeAirportToMetro(airportCode),
      lastUpdated: new Date(),
      confidence
    };

    // Cache the result
    this.routeCache.set(cacheKey, aggregatedData);
    
    const processingTime = Date.now() - startTime;
    console.log(`📊 ${airportCode}: ${allDestinations.size} total destinations from ${sources.length} sources (${processingTime}ms)`);
    
    return aggregatedData;
  }

  /**
   * Get metro-level route union for all airports in a metropolitan area
   */
  async getMetroRouteUnion(metroCode: string, useCache = true): Promise<MetroRouteUnion> {
    const cacheKey = metroCode.toUpperCase();
    
    // Check cache first
    if (useCache && this.metroRouteCache.has(cacheKey)) {
      const cached = this.metroRouteCache.get(cacheKey)!;
      if (Date.now() - cached.lastUpdated.getTime() < this.CACHE_EXPIRY) {
        console.log(`📋 Metro route cache hit for ${metroCode}: ${cached.destinationCount} destinations`);
        return cached;
      }
    }

    console.log(`🏙️ Building metro-level route union for ${metroCode}`);
    const startTime = Date.now();
    
    // Get all airports in this metro area (enhanced metro-normalizer integration needed)
    const airports = this.getAirportsInMetro(metroCode);
    console.log(`📍 ${metroCode} airports: ${airports.join(', ')}`);
    
    if (airports.length === 0) {
      throw new Error(`No airports found for metro code: ${metroCode}`);
    }

    // Get routes for all airports in parallel (with throttling)
    const routePromises = airports.map(airport => this.getAirportRoutes(airport, useCache));
    const airportRoutes = await this.processInBatches(routePromises, this.MAX_PARALLEL_REQUESTS);
    
    // Aggregate all destinations from all airports in metro
    const allDestinations = new Set<string>();
    const perAirportDestinations = new Map<string, Set<string>>();
    const allSources: RouteSource[] = [];
    
    airportRoutes.forEach((routeData, index) => {
      const airport = airports[index];
      perAirportDestinations.set(airport, routeData.destinations);
      
      // Union all destinations
      routeData.destinations.forEach(dest => allDestinations.add(dest));
      
      // Aggregate sources
      allSources.push(...routeData.sources);
    });

    const metroRouteUnion: MetroRouteUnion = {
      metroCode: metroCode.toUpperCase(),
      cityName: this.getMetroCityName(metroCode),
      airports,
      allDestinations,
      perAirportDestinations,
      sources: this.deduplicateSources(allSources),
      lastUpdated: new Date(),
      destinationCount: allDestinations.size
    };

    // Cache the result
    this.metroRouteCache.set(cacheKey, metroRouteUnion);
    
    const processingTime = Date.now() - startTime;
    console.log(`🏙️ ${metroCode}: ${allDestinations.size} destinations from ${airports.length} airports (${processingTime}ms)`);
    
    return metroRouteUnion;
  }

  /**
   * Find common destinations between multiple metropolitan areas
   * This is the core method for the LON∩EDI intersection problem
   */
  async getCommonDestinations(metroCodes: string[]): Promise<CommonDestinationResult> {
    console.log(`🎯 Finding common destinations between: ${metroCodes.join(' ∩ ')}`);
    const startTime = Date.now();
    
    if (metroCodes.length === 0) {
      throw new Error('At least one metro code required');
    }

    // Get route unions for all metro areas in parallel
    const metroPromises = metroCodes.map(code => this.getMetroRouteUnion(code));
    const metroRoutes = await Promise.all(metroPromises);
    
    // Find intersection of all destination sets
    let commonDestinations = metroRoutes[0]?.allDestinations || new Set<string>();
    
    for (let i = 1; i < metroRoutes.length; i++) {
      const intersection = new Set<string>();
      commonDestinations.forEach(dest => {
        if (metroRoutes[i].allDestinations.has(dest)) {
          intersection.add(dest);
        }
      });
      commonDestinations = intersection;
      
      console.log(`🔄 After ${metroRoutes[i].metroCode}: ${intersection.size} common destinations remaining`);
    }

    // Calculate source metrics
    const totalDestinations = metroRoutes.reduce((sum, metro) => sum + metro.destinationCount, 0);
    const successfulSources = metroRoutes.reduce((sum, metro) => 
      sum + metro.sources.filter(s => s.coverage === 'complete').length, 0
    );
    const totalSources = metroRoutes.reduce((sum, metro) => sum + metro.sources.length, 0);
    
    const result: CommonDestinationResult = {
      commonDestinations,
      sourceMetrics: {
        totalMetroAreas: metroCodes.length,
        successfulSources,
        combinedDestinationCount: totalDestinations,
        intersectionSize: commonDestinations.size,
        coverageScore: successfulSources / Math.max(totalSources, 1)
      },
      metroBreakdown: metroRoutes.map(metro => ({
        metroCode: metro.metroCode,
        destinationCount: metro.destinationCount,
        primarySources: metro.sources.filter(s => s.coverage === 'complete').map(s => s.provider)
      })),
      processingTime: Date.now() - startTime
    };

    console.log(`✅ Common destinations found: ${commonDestinations.size}`);
    console.log(`📊 Coverage: ${(result.sourceMetrics.coverageScore * 100).toFixed(1)}%`);
    console.log(`⏱️ Processing time: ${result.processingTime}ms`);

    return result;
  }

  /**
   * Get airports that belong to a metro area (enhanced integration with metro-normalizer)
   */
  private getAirportsInMetro(metroCode: string): string[] {
    // Use the enhanced metro-normalizer to get all airports in a metropolitan area
    const metroMaps = MetroNormalizationMaps.getInstance();
    const airports = metroMaps.getMetroAirports(metroCode);
    
    // If no metro mapping found, treat as single airport
    return airports.length > 0 ? airports : [metroCode.toUpperCase()];
  }

  /**
   * Get city name for metro code
   */
  private getMetroCityName(metroCode: string): string {
    // Use the enhanced metro-normalizer to get city name
    const metroMaps = MetroNormalizationMaps.getInstance();
    const cityName = metroMaps.getCityName(metroCode);
    
    return cityName || metroCode.toLowerCase();
  }

  /**
   * Calculate confidence score based on source availability and data quality
   */
  private calculateConfidence(sources: RouteSource[], destinationCount: number): number {
    if (sources.length === 0) return 0.0;

    const completeSources = sources.filter(s => s.coverage === 'complete').length;
    const partialSources = sources.filter(s => s.coverage === 'partial').length;
    
    let baseScore = 0.0;
    if (completeSources > 0) {
      baseScore = 0.7 + (completeSources * 0.15); // Base score for complete sources
    } else if (partialSources > 0) {
      baseScore = 0.4 + (partialSources * 0.1); // Lower score for partial sources
    }
    
    // Bonus for destination count (more destinations = higher confidence)
    const destinationBonus = Math.min(destinationCount / 100, 0.3); // Cap at 30% bonus
    
    return Math.min(baseScore + destinationBonus, 1.0);
  }

  /**
   * Process promises in batches to avoid overwhelming APIs
   */
  private async processInBatches<T>(promises: Promise<T>[], batchSize: number): Promise<T[]> {
    const results: T[] = [];
    
    for (let i = 0; i < promises.length; i += batchSize) {
      const batch = promises.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch);
      results.push(...batchResults);
    }
    
    return results;
  }

  /**
   * Deduplicate sources by provider
   */
  private deduplicateSources(sources: RouteSource[]): RouteSource[] {
    const uniqueProviders = new Map<string, RouteSource>();
    
    sources.forEach(source => {
      const existing = uniqueProviders.get(source.provider);
      if (!existing || source.routeCount > existing.routeCount) {
        uniqueProviders.set(source.provider, source);
      }
    });
    
    return Array.from(uniqueProviders.values());
  }

  /**
   * Clear all caches (useful for testing/debugging)
   */
  clearCaches(): void {
    this.routeCache.clear();
    this.metroRouteCache.clear();
    console.log('🗑️ Route enumeration caches cleared');
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    airportCacheSize: number;
    metroCacheSize: number;
    totalCachedDestinations: number;
  } {
    const totalCachedDestinations = Array.from(this.routeCache.values())
      .reduce((sum, data) => sum + data.destinations.size, 0);
      
    return {
      airportCacheSize: this.routeCache.size,
      metroCacheSize: this.metroRouteCache.size,
      totalCachedDestinations
    };
  }
}

// Export singleton instance
export const routeEnumerationService = new RouteEnumerationService();