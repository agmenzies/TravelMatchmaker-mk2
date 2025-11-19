/**
 * Ultra-persistent storage system that survives aggressive cache clearing
 * Uses multiple storage strategies with redundancy
 */

const STORAGE_PREFIX = 'hf_';
const FALLBACK_PREFIX = 'highflyve_';
const BACKUP_PREFIX = 'app_data_';

interface StorageItem<T> {
  data: T;
  timestamp: number;
  expiry?: number;
}

class PersistentStorage {
  private static instance: PersistentStorage;
  private memoryCache: Map<string, StorageItem<any>> = new Map();
  
  private constructor() {}
  
  static getInstance(): PersistentStorage {
    if (!PersistentStorage.instance) {
      PersistentStorage.instance = new PersistentStorage();
    }
    return PersistentStorage.instance;
  }

  private getKeys(baseKey: string): string[] {
    return [
      `${STORAGE_PREFIX}${baseKey}`,
      `${FALLBACK_PREFIX}${baseKey}`,
      `${BACKUP_PREFIX}${baseKey}`,
      baseKey // also try without prefix
    ];
  }

  private setItem<T>(key: string, data: T, storage: Storage, expiryMinutes?: number): void {
    const item: StorageItem<T> = {
      data,
      timestamp: Date.now(),
      expiry: expiryMinutes ? Date.now() + (expiryMinutes * 60 * 1000) : undefined
    };
    
    const keys = this.getKeys(key);
    
    // Store in multiple locations with different keys
    keys.forEach(storageKey => {
      try {
        storage.setItem(storageKey, JSON.stringify(item));
      } catch (error) {
        // Silently fail individual storage attempts
      }
    });
  }

  private getItem<T>(key: string, storage: Storage): T | null {
    const keys = this.getKeys(key);
    
    // Try all possible keys
    for (const storageKey of keys) {
      try {
        const itemStr = storage.getItem(storageKey);
        if (!itemStr) continue;
        
        const item: StorageItem<T> = JSON.parse(itemStr);
        
        // Check expiry
        if (item.expiry && Date.now() > item.expiry) {
          storage.removeItem(storageKey);
          continue;
        }
        
        return item.data;
      } catch (error) {
        // Continue to next key
        continue;
      }
    }
    
    return null;
  }

  /**
   * Store data with maximum persistence using multiple strategies
   */
  set<T>(key: string, data: T, expiryMinutes?: number): void {
    // Store in memory cache
    this.memoryCache.set(key, {
      data,
      timestamp: Date.now(),
      expiry: expiryMinutes ? Date.now() + (expiryMinutes * 60 * 1000) : undefined
    });
    
    // Store in sessionStorage (primary)
    this.setItem(key, data, sessionStorage, expiryMinutes);
    
    // Store in localStorage (backup)
    this.setItem(key, data, localStorage, expiryMinutes);
    
    console.log(`✅ Stored ${key} in persistent storage with ${expiryMinutes || 'no'} expiry`);
  }

  /**
   * Retrieve data with comprehensive fallback hierarchy
   */
  get<T>(key: string): T | null {
    // First check memory cache
    const memoryItem = this.memoryCache.get(key);
    if (memoryItem) {
      if (!memoryItem.expiry || Date.now() <= memoryItem.expiry) {
        return memoryItem.data;
      } else {
        this.memoryCache.delete(key);
      }
    }
    
    // Try sessionStorage
    let data = this.getItem<T>(key, sessionStorage);
    if (data) {
      // Restore to memory cache
      this.memoryCache.set(key, {
        data,
        timestamp: Date.now()
      });
      return data;
    }
    
    // Try localStorage
    data = this.getItem<T>(key, localStorage);
    if (data) {
      // Restore to memory cache and sessionStorage
      this.memoryCache.set(key, {
        data,
        timestamp: Date.now()
      });
      this.setItem(key, data, sessionStorage);
      return data;
    }
    
    return null;
  }

  /**
   * Remove data from all storage locations
   */
  remove(key: string): void {
    // Clear memory cache
    this.memoryCache.delete(key);
    
    // Clear all storage locations
    const keys = this.getKeys(key);
    keys.forEach(storageKey => {
      try {
        sessionStorage.removeItem(storageKey);
        localStorage.removeItem(storageKey);
      } catch (error) {
        // Silently fail individual removals
      }
    });
  }

  /**
   * Clear all persistent storage
   */
  clear(): void {
    // Clear memory cache
    this.memoryCache.clear();
    
    // Clear all storage prefixes
    const allPrefixes = [STORAGE_PREFIX, FALLBACK_PREFIX, BACKUP_PREFIX];
    const keys = [
      ...Object.keys(sessionStorage),
      ...Object.keys(localStorage)
    ].filter(key => allPrefixes.some(prefix => key.startsWith(prefix)));
    
    keys.forEach(key => {
      try {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      } catch (error) {
        // Silently fail individual removals
      }
    });
  }

  /**
   * Get storage statistics
   */
  getStats(): { sessionKeys: number; localKeys: number; memoryKeys: number; totalSize: number } {
    const allPrefixes = [STORAGE_PREFIX, FALLBACK_PREFIX, BACKUP_PREFIX];
    const sessionKeys = Object.keys(sessionStorage).filter(key => 
      allPrefixes.some(prefix => key.startsWith(prefix))
    );
    const localKeys = Object.keys(localStorage).filter(key => 
      allPrefixes.some(prefix => key.startsWith(prefix))
    );
    
    let totalSize = 0;
    [...sessionKeys, ...localKeys].forEach(key => {
      const item = sessionStorage.getItem(key) || localStorage.getItem(key);
      if (item) totalSize += item.length;
    });
    
    return {
      sessionKeys: sessionKeys.length,
      localKeys: localKeys.length,
      memoryKeys: this.memoryCache.size,
      totalSize
    };
  }
}

export const persistentStorage = PersistentStorage.getInstance();

// Storage keys
export const STORAGE_KEYS = {
  SELECTED_DESTINATION: 'selected_destination',
  SEARCH_RESULTS: 'search_results',
  SEARCH_DATA: 'search_data',
  LAST_SEARCH: 'last_search',
  USER_PREFERENCES: 'user_preferences',
  SEARCH_FORM_STATE: 'search_form_state'
} as const;