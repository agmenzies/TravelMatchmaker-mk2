/**
 * Optimized Database Service
 * Consolidates database operations with enhanced performance, connection pooling, and caching
 */

import { db } from './db';
import { 
  cities, airports, hotels, users, userSearchHistory, savedSearches,
  sharedTravelPlans, destinationVotes
} from '@shared/schema';
import { eq, sql, and, or, desc, asc, inArray, like, ilike } from 'drizzle-orm';

// Query result caching
const queryCache = new Map<string, { data: any; timestamp: number; ttl: number }>();

// Database connection pool monitoring
class ConnectionPoolMonitor {
  private stats = {
    activeConnections: 0,
    totalQueries: 0,
    slowQueries: 0,
    averageQueryTime: 0,
    lastReset: Date.now()
  };

  recordQuery(duration: number) {
    this.stats.totalQueries++;
    
    // Update rolling average
    this.stats.averageQueryTime = 
      (this.stats.averageQueryTime * (this.stats.totalQueries - 1) + duration) / this.stats.totalQueries;
    
    if (duration > 1000) { // Slow query threshold: 1 second
      this.stats.slowQueries++;
    }
  }

  getStats() {
    return { ...this.stats };
  }

  reset() {
    this.stats = {
      activeConnections: 0,
      totalQueries: 0,
      slowQueries: 0,
      averageQueryTime: 0,
      lastReset: Date.now()
    };
  }
}

const poolMonitor = new ConnectionPoolMonitor();

// Cached query wrapper
async function cachedQuery<T>(
  key: string, 
  queryFn: () => Promise<T>, 
  ttl: number = 300000 // 5 minutes default
): Promise<T> {
  const cached = queryCache.get(key);
  if (cached && Date.now() - cached.timestamp < cached.ttl) {
    return cached.data;
  }

  const startTime = Date.now();
  try {
    const result = await queryFn();
    const duration = Date.now() - startTime;
    
    poolMonitor.recordQuery(duration);
    
    // Cache the result
    queryCache.set(key, {
      data: result,
      timestamp: Date.now(),
      ttl
    });
    
    // Cleanup old cache entries
    if (queryCache.size > 1000) {
      const oldestKey = Array.from(queryCache.entries())
        .sort(([,a], [,b]) => a.timestamp - b.timestamp)[0][0];
      queryCache.delete(oldestKey);
    }
    
    return result;
  } catch (error) {
    poolMonitor.recordQuery(Date.now() - startTime);
    throw error;
  }
}

export class OptimizedDatabaseService {
  
  // **CITY OPERATIONS** - Optimized with single JOIN queries
  
  async searchCities(query: string, limit: number = 20): Promise<any[]> {
    const searchKey = `cities:${query}:${limit}`;
    
    return cachedQuery(searchKey, async () => {
      // Single optimized query with JOIN to get airports
      const results = await db
        .select({
          id: cities.id,
          name: cities.name,
          country: cities.country,
          code: cities.code,
          thumbnailUrl: cities.thumbnailUrl,
          latitude: cities.latitude,
          longitude: cities.longitude,
          airportId: airports.id,
          airportCode: airports.code,
          airportName: airports.name,
          airportType: airports.type
        })
        .from(cities)
        .leftJoin(airports, eq(airports.cityId, cities.id))
        .where(
          or(
            ilike(cities.name, `%${query}%`),
            ilike(cities.country, `%${query}%`),
            ilike(cities.code, `%${query}%`),
            ilike(airports.code, `%${query}%`),
            ilike(airports.name, `%${query}%`)
          )
        )
        .orderBy(
          // Prioritize exact matches, then prefix matches
          sql`CASE 
            WHEN LOWER(${cities.name}) = LOWER(${query}) THEN 1
            WHEN LOWER(${cities.name}) LIKE LOWER(${query}) || '%' THEN 2
            WHEN LOWER(${cities.code}) = LOWER(${query}) THEN 3
            WHEN LOWER(${airports.code}) = LOWER(${query}) THEN 4
            ELSE 5
          END`,
          cities.name
        )
        .limit(limit * 3); // Get more to account for grouping

      // Group airports by city efficiently
      const cityMap = new Map<number, any>();
      
      results.forEach(row => {
        if (!cityMap.has(row.id)) {
          cityMap.set(row.id, {
            id: row.id,
            name: row.name,
            country: row.country,
            code: row.code,
            thumbnailUrl: row.thumbnailUrl,
            latitude: row.latitude,
            longitude: row.longitude,
            airports: []
          });
        }
        
        if (row.airportId) {
          cityMap.get(row.id)!.airports.push({
            id: row.airportId,
            code: row.airportCode,
            name: row.airportName,
            type: row.airportType
          });
        }
      });

      return Array.from(cityMap.values()).slice(0, limit);
    }, 300000); // 5 minute cache
  }

  async getCityById(id: number): Promise<any | null> {
    return cachedQuery(`city:${id}`, async () => {
      const result = await db
        .select()
        .from(cities)
        .where(eq(cities.id, id))
        .limit(1);
      
      return result[0] || null;
    }, 600000); // 10 minute cache
  }

  // **USER OPERATIONS** - Batch optimized
  
  async getUserSearchHistory(userId: string, limit: number = 50): Promise<any[]> {
    return cachedQuery(`userHistory:${userId}:${limit}`, async () => {
      return await db
        .select()
        .from(userSearchHistory)
        .where(eq(userSearchHistory.userId, userId))
        .orderBy(desc(userSearchHistory.createdAt))
        .limit(limit);
    }, 60000); // 1 minute cache
  }

  async batchCreateSearchHistory(entries: Array<{
    userId: string;
    searchData: any;
    searchResults?: any;
    title?: string;
  }>): Promise<void> {
    if (entries.length === 0) return;
    
    await db.insert(userSearchHistory).values(entries);
    
    // Invalidate related caches
    entries.forEach(entry => {
      const pattern = `userHistory:${entry.userId}:`;
      Array.from(queryCache.keys())
        .filter(key => key.startsWith(pattern))
        .forEach(key => queryCache.delete(key));
    });
  }

  // **TRIP OPERATIONS** - Optimized with complex queries
  
  async getSharedTrip(shareCode: string): Promise<any | null> {
    return cachedQuery(`sharedTrip:${shareCode}`, async () => {
      const result = await db
        .select({
          // Trip details
          id: sharedTravelPlans.id,
          shareCode: sharedTravelPlans.shareCode,
          title: sharedTravelPlans.title,
          description: sharedTravelPlans.description,
          creatorId: sharedTravelPlans.ownerUserId,
          searchData: sharedTravelPlans.searchData,
          searchResults: sharedTravelPlans.searchResults,
          createdAt: sharedTravelPlans.createdAt,
          updatedAt: sharedTravelPlans.updatedAt,
          
          // Creator details
          creatorName: users.name,
          creatorEmail: users.email
        })
        .from(sharedTravelPlans)
        .leftJoin(users, eq(users.id, sharedTravelPlans.ownerUserId))
        .where(eq(sharedTravelPlans.shareCode, shareCode))
        .limit(1);

      if (!result[0]) return null;

      // Get votes for this trip in a separate optimized query
      const votes = await db
        .select()
        .from(destinationVotes)
        .where(eq(destinationVotes.travelPlanId, result[0].id));

      return {
        ...result[0],
        votes
      };
    }, 300000); // 5 minute cache
  }

  async getTripsByUser(userId: string): Promise<any[]> {
    return cachedQuery(`userTrips:${userId}`, async () => {
      return await db
        .select({
          id: sharedTravelPlans.id,
          shareCode: sharedTravelPlans.shareCode,
          title: sharedTravelPlans.title,
          description: sharedTravelPlans.description,
          createdAt: sharedTravelPlans.createdAt,
          updatedAt: sharedTravelPlans.updatedAt,
          // Add vote counts
          voteCount: sql<number>`(
            SELECT COUNT(*) FROM ${destinationVotes} 
            WHERE ${destinationVotes.travelPlanId} = ${sharedTravelPlans.id}
          )`
        })
        .from(sharedTravelPlans)
        .where(eq(sharedTravelPlans.ownerUserId, userId))
        .orderBy(desc(sharedTravelPlans.updatedAt));
    }, 120000); // 2 minute cache
  }

  // **PERFORMANCE & MAINTENANCE OPERATIONS**
  
  async optimizeDatabase(): Promise<void> {
    // Run database maintenance queries
    await Promise.all([
      // Update table statistics
      db.execute(sql`ANALYZE cities`),
      db.execute(sql`ANALYZE airports`),
      db.execute(sql`ANALYZE users`),
      db.execute(sql`ANALYZE shared_trips`),
      
      // Vacuum old data
      this.cleanupOldSearchHistory(),
      this.cleanupExpiredSessions()
    ]);
  }

  private async cleanupOldSearchHistory(): Promise<void> {
    // Remove search history older than 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    
    await db
      .delete(userSearchHistory)
      .where(sql`${userSearchHistory.createdAt} < ${sixMonthsAgo}`);
  }

  private async cleanupExpiredSessions(): Promise<void> {
    // This would be implemented based on your session storage
    // For now, just a placeholder
    console.log('Session cleanup would run here');
  }

  // **CACHE MANAGEMENT**
  
  clearCache(pattern?: string): void {
    if (pattern) {
      Array.from(queryCache.keys())
        .filter(key => key.includes(pattern))
        .forEach(key => queryCache.delete(key));
    } else {
      queryCache.clear();
    }
  }

  getCacheStats(): { size: number; hitRate: number; oldestEntry: number } {
    const entries = Array.from(queryCache.values());
    const now = Date.now();
    const oldestEntry = entries.length > 0 
      ? Math.min(...entries.map(e => e.timestamp))
      : now;

    return {
      size: queryCache.size,
      hitRate: 0, // TODO: Implement hit rate tracking
      oldestEntry: now - oldestEntry
    };
  }

  getConnectionStats() {
    return poolMonitor.getStats();
  }

  // **BATCH OPERATIONS** for better performance
  
  async batchInsertCities(cityData: any[]): Promise<void> {
    if (cityData.length === 0) return;
    
    const batchSize = 100;
    for (let i = 0; i < cityData.length; i += batchSize) {
      const batch = cityData.slice(i, i + batchSize);
      await db.insert(cities).values(batch);
    }
  }

  async batchUpdateAirports(airportData: any[]): Promise<void> {
    if (airportData.length === 0) return;
    
    // Use database-specific batch update if available
    for (const airport of airportData) {
      await db
        .update(airports)
        .set(airport)
        .where(eq(airports.id, airport.id));
    }
  }
}

// Export singleton instance
export const optimizedDbService = new OptimizedDatabaseService();

// Development utilities
if (process.env.NODE_ENV === 'development') {
  (global as any).dbService = optimizedDbService;
}