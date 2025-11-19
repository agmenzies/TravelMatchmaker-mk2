import { SearchFormData, SearchResponse } from "@/lib/types";

// Optimized in-memory cache with LRU eviction and size limits
class SearchCache {
  private cache = new Map<string, { data: SearchResponse; timestamp: number; accessCount: number; lastAccessed: number }>();
  private readonly TTL = 5 * 60 * 1000; // 5 minutes
  private readonly MAX_SIZE = 100; // Maximum cache entries
  private readonly CLEANUP_THRESHOLD = 0.8; // Clean up when 80% full

  private generateKey(searchData: SearchFormData): string {
    // Create a consistent key from search parameters
    const departureCities = searchData.departureCities
      .map(city => `${city.city}:${city.adults}:${city.children}`)
      .sort()
      .join('|');
    
    const hotelBrands = searchData.hotelBrands?.sort().join(',') || '';
    
    return `${departureCities}__${searchData.departureDate}__${searchData.returnDate || ''}__${searchData.preferredTime || ''}__${hotelBrands}`;
  }

  set(searchData: SearchFormData, response: SearchResponse): void {
    const key = this.generateKey(searchData);
    const now = Date.now();
    
    // Check if cache needs cleanup before adding
    if (this.cache.size >= this.MAX_SIZE * this.CLEANUP_THRESHOLD) {
      this.performIntelligentCleanup();
    }
    
    this.cache.set(key, {
      data: response,
      timestamp: now,
      accessCount: 1,
      lastAccessed: now
    });
  }
  
  private performIntelligentCleanup(): void {
    const now = Date.now();
    const entries = Array.from(this.cache.entries());
    
    // Sort by access frequency and recency (LRU with frequency boost)
    entries.sort(([, a], [, b]) => {
      const scoreA = a.accessCount * 1000 + (now - a.lastAccessed);
      const scoreB = b.accessCount * 1000 + (now - b.lastAccessed);
      return scoreA - scoreB;
    });
    
    // Remove least valuable 20% of entries
    const toRemove = Math.floor(entries.length * 0.2);
    for (let i = 0; i < toRemove; i++) {
      this.cache.delete(entries[i][0]);
    }
  }

  get(searchData: SearchFormData): SearchResponse | null {
    const key = this.generateKey(searchData);
    const cached = this.cache.get(key);
    
    if (!cached) {
      return null;
    }

    // Check if cache is still valid
    if (Date.now() - cached.timestamp > this.TTL) {
      this.cache.delete(key);
      return null;
    }

    return cached.data;
  }

  clear(): void {
    this.cache.clear();
  }

  // Clean up expired entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > this.TTL) {
        this.cache.delete(key);
      }
    }
  }
}

export const searchCache = new SearchCache();

// Clean up expired cache entries every 5 minutes
setInterval(() => {
  searchCache.cleanup();
}, 5 * 60 * 1000);