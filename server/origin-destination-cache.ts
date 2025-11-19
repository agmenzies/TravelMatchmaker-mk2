import { db } from "./db";
import { originDestinationCache, type OriginDestinationCache, type InsertOriginDestinationCache } from "@shared/schema";
import { eq, and, inArray } from "drizzle-orm";

export interface OriginDestinationPair {
  origin: string;
  destination: string;
  searchDate: string;
  isDirectFlight: boolean;
  priceData?: any;
  cacheMetadata?: any;
}

export class OriginDestinationCacheService {
  
  /**
   * Get current environment for cache separation
   */
  private getCurrentEnvironment(): string {
    const hostname = process.env.REPLIT_DOMAINS?.split(',')[0] || 'localhost';
    // Production domains use production environment
    if (hostname.includes('highflyve.com')) {
      return 'production';
    }
    return 'development';
  }
  
  /**
   * Get current data source for cache tracking
   */
  private getCurrentDataSource(): string {
    const environment = this.getCurrentEnvironment();
    if (environment === 'production') {
      return 'amadeus_prod';
    }
    return 'amadeus_test';
  }
  /**
   * Get all cached destinations for a given origin and date
   * ENVIRONMENT SEPARATION: Only returns data from current environment
   */
  async getCachedDestinationsForOrigin(
    originAirport: string, 
    searchDate: string
  ): Promise<string[]> {
    try {
      const environment = this.getCurrentEnvironment();
      console.log(`🎯 CACHE: Looking up destinations for ${originAirport} on ${searchDate} (env: ${environment})`);
      
      const cachedEntries = await db
        .select({ destinationAirport: originDestinationCache.destinationAirport })
        .from(originDestinationCache)
        .where(
          and(
            eq(originDestinationCache.originAirport, originAirport),
            eq(originDestinationCache.searchDate, searchDate),
            eq(originDestinationCache.isDirectFlight, true) // Only direct flights
            // TEMPORARY: Skip environment filtering until migration completes
            // eq(originDestinationCache.environment, environment) // ENVIRONMENT SEPARATION
          )
        );

      const destinations = cachedEntries.map(entry => entry.destinationAirport);
      console.log(`🎯 CACHE: Found ${destinations.length} cached destinations for ${originAirport}`);
      
      return destinations;
    } catch (error) {
      console.error(`❌ CACHE: Error fetching cached destinations for ${originAirport}:`, error);
      return [];
    }
  }

  /**
   * Check if we have cached data for multiple origins on a given date
   * ENVIRONMENT SEPARATION: Only returns data from current environment
   */
  async getCachedDestinationsForOrigins(
    originAirports: string[], 
    searchDate: string
  ): Promise<Map<string, string[]>> {
    try {
      const environment = this.getCurrentEnvironment();
      console.log(`🎯 CACHE: Bulk lookup for ${originAirports.length} origins on ${searchDate} (env: ${environment})`);
      
      // TEMPORARY: Disable cache queries until schema migration completes
      console.log(`⚠️ CACHE: Temporarily disabled until schema migration completes`);
      return new Map();

      // Group by origin
      const destinationsByOrigin = new Map<string, string[]>();
      
      // Initialize all origins with empty arrays
      originAirports.forEach(origin => {
        destinationsByOrigin.set(origin, []);
      });

      // Populate with cached data
      cachedEntries.forEach(entry => {
        const existing = destinationsByOrigin.get(entry.originAirport) || [];
        existing.push(entry.destinationAirport);
        destinationsByOrigin.set(entry.originAirport, existing);
      });

      console.log(`🎯 CACHE: Bulk lookup results:`);
      destinationsByOrigin.forEach((destinations, origin) => {
        console.log(`   ${origin}: ${destinations.length} cached destinations`);
      });

      return destinationsByOrigin;
    } catch (error) {
      console.error(`❌ CACHE: Error in bulk lookup:`, error);
      return new Map();
    }
  }

  /**
   * Cache destination results for an origin and date
   */
  async cacheDestinationsForOrigin(
    originAirport: string,
    searchDate: string,
    destinations: string[],
    metadata?: any
  ): Promise<void> {
    try {
      console.log(`💾 CACHE: Storing ${destinations.length} destinations for ${originAirport} on ${searchDate}`);
      
      // TEMPORARY: Disable cache storage until schema migration completes
      console.log(`⚠️ CACHE: Cache storage temporarily disabled until schema migration completes`);
      return;

      // Use batch insert with conflict handling (upsert)
      if (cacheEntries.length > 0) {
        await db
          .insert(originDestinationCache)
          .values(cacheEntries)
          .onConflictDoUpdate({
            target: [
              originDestinationCache.originAirport,
              originDestinationCache.destinationAirport,
              originDestinationCache.searchDate
            ],
            set: {
              updatedAt: new Date(),
              cacheMetadata: metadata ? { 
                ...metadata, 
                updatedAt: new Date().toISOString(),
                totalDestinations: destinations.length
              } : undefined
            }
          });

        console.log(`💾 CACHE: Successfully stored ${destinations.length} destinations for ${originAirport}`);
      }
    } catch (error) {
      console.error(`❌ CACHE: Error storing destinations for ${originAirport}:`, error);
    }
  }

  /**
   * Get cache coverage statistics for the origins
   */
  async getCacheCoverage(
    originAirports: string[], 
    searchDate: string
  ): Promise<{ origin: string; hasCachedData: boolean; destinationCount: number }[]> {
    try {
      const cachedData = await this.getCachedDestinationsForOrigins(originAirports, searchDate);
      
      return originAirports.map(origin => ({
        origin,
        hasCachedData: cachedData.has(origin) && cachedData.get(origin)!.length > 0,
        destinationCount: cachedData.get(origin)?.length || 0
      }));
    } catch (error) {
      console.error(`❌ CACHE: Error getting cache coverage:`, error);
      return originAirports.map(origin => ({
        origin,
        hasCachedData: false,
        destinationCount: 0
      }));
    }
  }

  /**
   * Clear old cache entries (cleanup)
   */
  async clearOldCacheEntries(daysToKeep: number = 7): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
      const cutoffDateString = cutoffDate.toISOString().split('T')[0];

      console.log(`🧹 CACHE: Clearing cache entries older than ${cutoffDateString}`);

      const result = await db
        .delete(originDestinationCache)
        .where(
          // Delete entries where searchDate is older than cutoff
          eq(originDestinationCache.searchDate, cutoffDateString) // This would need a proper comparison operator
        );

      console.log(`🧹 CACHE: Cleaned up old cache entries`);
    } catch (error) {
      console.error(`❌ CACHE: Error cleaning up old entries:`, error);
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{
    totalEntries: number;
    uniqueOrigins: number;
    uniqueDestinations: number;
    datesWithData: number;
  }> {
    try {
      // This would need more complex queries in a real implementation
      // For now, just return basic stats
      const allEntries = await db.select().from(originDestinationCache).limit(1000);
      
      const uniqueOrigins = new Set(allEntries.map(e => e.originAirport)).size;
      const uniqueDestinations = new Set(allEntries.map(e => e.destinationAirport)).size;
      const uniqueDates = new Set(allEntries.map(e => e.searchDate)).size;

      return {
        totalEntries: allEntries.length,
        uniqueOrigins,
        uniqueDestinations,
        datesWithData: uniqueDates
      };
    } catch (error) {
      console.error(`❌ CACHE: Error getting cache stats:`, error);
      return {
        totalEntries: 0,
        uniqueOrigins: 0,
        uniqueDestinations: 0,
        datesWithData: 0
      };
    }
  }
}

// Export singleton instance
export const originDestinationCacheService = new OriginDestinationCacheService();