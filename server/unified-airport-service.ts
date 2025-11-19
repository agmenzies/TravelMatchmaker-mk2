/**
 * Unified Airport Resolution Service
 * Consolidates all airport resolution logic into a single, optimized service
 * Combines API-constrained, universal, and cached resolution strategies
 */

import { amadeusService } from './amadeus-service';
import type { LocationSearchResult } from './amadeus-service';

export interface AirportResolution {
  cityName: string;
  iataCode: string;
  coordinates?: { latitude: number; longitude: number };
  country: string;
  confidence: 'verified' | 'probable' | 'uncertain';
  method: 'direct' | 'fuzzy' | 'alternative' | 'cached' | 'fallback';
  alternatives?: string[];
}

/**
 * Primary airports for major cities - optimized for Amadeus API compatibility
 */
const PRIMARY_AIRPORTS = new Map<string, string>([
  // European hubs (verified working)
  ['madrid', 'MAD'], ['amsterdam', 'AMS'], ['frankfurt', 'FRA'], ['barcelona', 'BCN'],
  ['london', 'LHR'], ['paris', 'CDG'], ['rome', 'FCO'], ['milan', 'MXP'],
  ['munich', 'MUC'], ['vienna', 'VIE'], ['zurich', 'ZUR'], ['berlin', 'BER'],
  
  // North American hubs
  ['new york', 'JFK'], ['los angeles', 'LAX'], ['chicago', 'ORD'], ['miami', 'MIA'],
  ['san francisco', 'SFO'], ['toronto', 'YYZ'], ['vancouver', 'YVR'],
  
  // Asia-Pacific hubs
  ['tokyo', 'NRT'], ['singapore', 'SIN'], ['hong kong', 'HKG'], ['dubai', 'DXB'],
  ['sydney', 'SYD'], ['melbourne', 'MEL'], ['bangkok', 'BKK'], ['mumbai', 'BOM'],
  
  // South American hubs
  ['sao paulo', 'GRU'], ['buenos aires', 'EZE'], ['bogota', 'BOG'], ['lima', 'LIM']
]);

/**
 * City name variations and abbreviations
 */
const CITY_VARIATIONS = new Map<string, string>([
  ['nyc', 'new york'], ['ny', 'new york'], ['la', 'los angeles'],
  ['sf', 'san francisco'], ['fra', 'frankfurt'], ['ams', 'amsterdam'],
  ['mad', 'madrid'], ['bcn', 'barcelona'], ['cdg', 'paris'], ['lhr', 'london']
]);

export class UnifiedAirportService {
  private readonly resolutionCache = new Map<string, AirportResolution>();
  
  /**
   * Main resolution method with comprehensive fallback strategies
   */
  async resolveAirport(input: string, productionMode: boolean = false): Promise<AirportResolution | null> {
    const normalizedInput = this.normalizeInput(input);
    
    // Check cache first
    const cacheKey = `${normalizedInput}-${productionMode}`;
    if (this.resolutionCache.has(cacheKey)) {
      return this.resolutionCache.get(cacheKey)!;
    }

    console.log(`🔍 Resolving airport: "${normalizedInput}"`);

    // Strategy 1: Direct IATA code check
    if (/^[A-Z]{3}$/.test(normalizedInput.toUpperCase())) {
      const result = await this.validateIATACode(normalizedInput.toUpperCase());
      if (result) {
        this.cacheResult(cacheKey, result);
        return result;
      }
    }

    // Strategy 2: Primary airport lookup
    const primaryResult = await this.tryPrimaryAirport(normalizedInput);
    if (primaryResult) {
      this.cacheResult(cacheKey, primaryResult);
      return primaryResult;
    }

    // Strategy 3: Amadeus location search
    const amadeusResult = await this.tryAmadeusSearch(normalizedInput);
    if (amadeusResult) {
      this.cacheResult(cacheKey, amadeusResult);
      return amadeusResult;
    }

    // Strategy 4: Fuzzy matching with variations
    const fuzzyResult = await this.tryFuzzyMatching(normalizedInput);
    if (fuzzyResult) {
      this.cacheResult(cacheKey, fuzzyResult);
      return fuzzyResult;
    }

    console.log(`❌ Failed to resolve airport for: "${input}"`);
    return null;
  }

  /**
   * Batch resolution for multiple cities (optimized for parallel processing)
   */
  async resolveBatch(inputs: string[], productionMode: boolean = false): Promise<Map<string, AirportResolution | null>> {
    const results = new Map<string, AirportResolution | null>();
    
    // Process in parallel with controlled concurrency
    const batchSize = 5; // Prevent API rate limiting
    for (let i = 0; i < inputs.length; i += batchSize) {
      const batch = inputs.slice(i, i + batchSize);
      const batchPromises = batch.map(async (input) => {
        const result = await this.resolveAirport(input, productionMode);
        return [input, result] as const;
      });
      
      const batchResults = await Promise.all(batchPromises);
      batchResults.forEach(([input, result]) => {
        results.set(input, result);
      });
      
      // Small delay between batches
      if (i + batchSize < inputs.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    return results;
  }

  private normalizeInput(input: string): string {
    const cleaned = input.toLowerCase().trim().replace(/[^a-z\s]/g, '');
    return CITY_VARIATIONS.get(cleaned) || cleaned;
  }

  private async validateIATACode(code: string): Promise<AirportResolution | null> {
    try {
      const locations = await amadeusService.searchLocations(code);
      const airport = locations?.find(loc => 
        loc.iataCode?.toUpperCase() === code && loc.subType === 'AIRPORT'
      );
      
      if (airport) {
        return {
          cityName: airport.address?.cityName || code,
          iataCode: code,
          coordinates: airport.geoCode ? {
            latitude: parseFloat(String(airport.geoCode.latitude)),
            longitude: parseFloat(String(airport.geoCode.longitude))
          } : undefined,
          country: airport.address?.countryName || 'Unknown',
          confidence: 'verified',
          method: 'direct'
        };
      }
    } catch (error) {
      console.warn(`Failed to validate IATA code ${code}:`, error);
    }
    return null;
  }

  private async tryPrimaryAirport(cityName: string): Promise<AirportResolution | null> {
    const iataCode = PRIMARY_AIRPORTS.get(cityName);
    if (!iataCode) return null;

    // Validate the primary airport actually works
    const validated = await this.validateIATACode(iataCode);
    if (validated) {
      return {
        ...validated,
        cityName: this.capitalizeWords(cityName),
        confidence: 'verified',
        method: 'direct'
      };
    }
    return null;
  }

  private async tryAmadeusSearch(cityName: string): Promise<AirportResolution | null> {
    try {
      const locations = await amadeusService.searchLocations(cityName);
      if (!locations?.length) return null;

      // Prioritize airports over cities, major hubs over regional
      const sorted = locations
        .filter(loc => loc.iataCode && /^[A-Z]{3}$/.test(loc.iataCode))
        .sort((a, b) => {
          // Prefer airports
          if (a.subType === 'AIRPORT' && b.subType !== 'AIRPORT') return -1;
          if (b.subType === 'AIRPORT' && a.subType !== 'AIRPORT') return 1;
          
          // Among airports, prefer primary ones
          const aPrimary = Array.from(PRIMARY_AIRPORTS.values()).includes(a.iataCode!);
          const bPrimary = Array.from(PRIMARY_AIRPORTS.values()).includes(b.iataCode!);
          if (aPrimary && !bPrimary) return -1;
          if (bPrimary && !aPrimary) return 1;
          
          return 0;
        });

      const best = sorted[0];
      if (best) {
        return {
          cityName: best.address?.cityName || best.name || 'Unknown City',
          iataCode: best.iataCode!.toUpperCase(),
          coordinates: best.geoCode ? {
            latitude: parseFloat(String(best.geoCode.latitude)),
            longitude: parseFloat(String(best.geoCode.longitude))
          } : undefined,
          country: best.address?.countryName || 'Unknown',
          confidence: best.subType === 'AIRPORT' ? 'probable' : 'uncertain',
          method: 'direct',
          alternatives: sorted.slice(1, 3).map(loc => loc.iataCode!.toUpperCase())
        };
      }
    } catch (error) {
      console.warn(`Amadeus search failed for ${cityName}:`, error);
    }
    return null;
  }

  private async tryFuzzyMatching(cityName: string): Promise<AirportResolution | null> {
    // Try partial matches and common misspellings
    const variations = [
      cityName.replace(/\s+/g, ''), // Remove spaces
      cityName.split(' ')[0], // First word only
      ...this.generateFuzzyVariations(cityName)
    ];

    for (const variation of variations) {
      if (variation === cityName) continue; // Skip original
      
      const result = await this.tryPrimaryAirport(variation) || 
                    await this.tryAmadeusSearch(variation);
      
      if (result) {
        return {
          ...result,
          confidence: 'uncertain',
          method: 'fuzzy'
        };
      }
    }
    return null;
  }

  private generateFuzzyVariations(input: string): string[] {
    // Generate common variations (simplified for performance)
    return [
      input.replace('saint', 'st'),
      input.replace('st ', 'saint '),
      input.replace('city', '').trim(),
      input.replace(' international', '').trim()
    ].filter(v => v !== input && v.length > 2);
  }

  private capitalizeWords(str: string): string {
    return str.split(' ').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  }

  private cacheResult(key: string, result: AirportResolution): void {
    this.resolutionCache.set(key, result);
    
    // Cleanup old cache entries (keep last 1000)
    if (this.resolutionCache.size > 1000) {
      const firstKey = this.resolutionCache.keys().next().value as string;
      this.resolutionCache.delete(firstKey);
    }
  }

  /**
   * Clear resolution cache (useful for testing)
   */
  clearCache(): void {
    this.resolutionCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; hitRate: number } {
    return {
      size: this.resolutionCache.size,
      hitRate: 0 // TODO: Implement hit rate tracking
    };
  }
}

// Export singleton instance
export const unifiedAirportService = new UnifiedAirportService();