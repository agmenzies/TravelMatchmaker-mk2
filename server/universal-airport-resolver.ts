/**
 * Universal Airport Resolver
 * Handles any airport/city worldwide with multiple fallback strategies
 */

import { amadeusService } from './amadeus-service';
import type { LocationSearchResult } from './amadeus-service';
import { amadeusCache } from './amadeus-cache';

export interface AirportResolution {
  cityName: string;
  iataCode: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  country: string;
  resolutionMethod: 'amadeus_direct' | 'amadeus_fuzzy' | 'alternative_city' | 'nearby_airport' | 'fallback';
  confidence: 'high' | 'medium' | 'low';
  alternatives?: string[]; // Alternative IATA codes for the same city
}

export class UniversalAirportResolver {
  
  /**
   * Resolve any city/airport to working IATA codes with multiple strategies
   */
  async resolveAirport(cityInput: string, isProductionMode: boolean = false): Promise<AirportResolution | null> {
    const cleanInput = this.cleanCityInput(cityInput);
    console.log(`🔍 Resolving airport for: "${cleanInput}"`);
    
    // Strategy 1: Direct Amadeus location search
    try {
      const directResult = await this.tryDirectAmadeusSearch(cleanInput);
      if (directResult) {
        console.log(`✅ Direct Amadeus resolution: ${directResult.iataCode}`);
        return directResult;
      }
    } catch (error) {
      console.warn(`⚠️ Direct Amadeus search failed for ${cleanInput}:`, error);
    }
    
    // Strategy 2: Fuzzy matching with variations
    try {
      const fuzzyResult = await this.tryFuzzyMatching(cleanInput);
      if (fuzzyResult) {
        console.log(`✅ Fuzzy matching resolution: ${fuzzyResult.iataCode}`);
        return fuzzyResult;
      }
    } catch (error) {
      console.warn(`⚠️ Fuzzy matching failed for ${cleanInput}:`, error);
    }
    
    // Strategy 3: Alternative city names and spellings
    try {
      const alternativeResult = await this.tryAlternativeNames(cleanInput);
      if (alternativeResult) {
        console.log(`✅ Alternative name resolution: ${alternativeResult.iataCode}`);
        return alternativeResult;
      }
    } catch (error) {
      console.warn(`⚠️ Alternative names search failed for ${cleanInput}:`, error);
    }
    
    // Strategy 4: Nearby airports (regional approach)
    try {
      const nearbyResult = await this.tryNearbyAirports(cleanInput);
      if (nearbyResult) {
        console.log(`✅ Nearby airport resolution: ${nearbyResult.iataCode}`);
        return nearbyResult;
      }
    } catch (error) {
      console.warn(`⚠️ Nearby airport search failed for ${cleanInput}:`, error);
    }
    
    // Strategy 5: Production mode strict vs development fallback
    if (isProductionMode) {
      console.log(`❌ No resolution found for ${cleanInput} in production mode`);
      return null;
    }
    
    // Development mode: Return null instead of synthetic data
    console.log(`❌ No authentic resolution found for ${cleanInput}`);
    return null;
  }
  
  /**
   * Clean and standardize city input
   */
  private cleanCityInput(input: string): string {
    return input
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[^\w\s-]/g, '') // Remove special characters except hyphens
      .split(',')[0] // Take only first part if comma-separated
      .trim();
  }
  
  /**
   * Strategy 1: Direct Amadeus location search
   */
  private async tryDirectAmadeusSearch(cityName: string): Promise<AirportResolution | null> {
    const cacheKey = `location:${cityName}:AIRPORT,CITY`;
    
    // Check cache first
    const cached = amadeusCache.getCachedLocations({ keyword: cityName, subTypes: ['AIRPORT', 'CITY'] });
    if (cached) {
      console.log(`📋 Cache hit for location search: ${cacheKey}`);
      return this.processLocationResults(cached, cityName, 'amadeus_direct', 'high');
    }
    
    // Search Amadeus
    const results = await amadeusService.searchLocations(cityName, ['AIRPORT', 'CITY']);
    if (results && results.length > 0) {
      amadeusCache.setCachedLocations({ keyword: cityName, subTypes: ['AIRPORT', 'CITY'] }, results);
      return this.processLocationResults(results, cityName, 'amadeus_direct', 'high');
    }
    
    return null;
  }
  
  /**
   * Strategy 2: Fuzzy matching with variations
   */
  private async tryFuzzyMatching(cityName: string): Promise<AirportResolution | null> {
    const variations = this.generateCityVariations(cityName);
    
    for (const variation of variations) {
      try {
        const results = await amadeusService.searchLocations(variation, ['AIRPORT', 'CITY']);
        if (results && results.length > 0) {
          return this.processLocationResults(results, cityName, 'amadeus_fuzzy', 'medium');
        }
      } catch (error) {
        // Continue to next variation
        continue;
      }
    }
    
    return null;
  }
  
  /**
   * Strategy 3: Alternative city names and common spellings
   */
  private async tryAlternativeNames(cityName: string): Promise<AirportResolution | null> {
    const alternatives = this.getAlternativeNames(cityName);
    
    for (const alternative of alternatives) {
      try {
        const results = await amadeusService.searchLocations(alternative, ['AIRPORT', 'CITY']);
        if (results && results.length > 0) {
          return this.processLocationResults(results, cityName, 'alternative_city', 'medium');
        }
      } catch (error) {
        // Continue to next alternative
        continue;
      }
    }
    
    return null;
  }
  
  /**
   * Strategy 4: Search for nearby major airports
   */
  private async tryNearbyAirports(cityName: string): Promise<AirportResolution | null> {
    const regionalHubs = this.getRegionalHubs(cityName);
    
    for (const hub of regionalHubs) {
      try {
        const results = await amadeusService.searchLocations(hub, ['AIRPORT']);
        if (results && results.length > 0) {
          return this.processLocationResults(results, cityName, 'nearby_airport', 'low');
        }
      } catch (error) {
        // Continue to next hub
        continue;
      }
    }
    
    return null;
  }
  
  /**
   * Process Amadeus location results into resolution format
   */
  private processLocationResults(
    results: LocationSearchResult[], 
    originalCityName: string, 
    method: AirportResolution['resolutionMethod'],
    confidence: AirportResolution['confidence']
  ): AirportResolution | null {
    
    // Prefer airports over cities, but accept both
    const airports = results.filter(r => r.subType === 'AIRPORT' && r.iataCode);
    const cities = results.filter(r => r.subType === 'CITY' && r.iataCode);
    
    const bestResult = airports[0] || cities[0];
    if (!bestResult || !bestResult.iataCode) {
      return null;
    }
    
    // Collect alternative IATA codes
    const alternatives = results
      .filter(r => r.iataCode && r.iataCode !== bestResult.iataCode)
      .map(r => r.iataCode!)
      .slice(0, 3); // Limit to 3 alternatives
    
    return {
      cityName: originalCityName,
      iataCode: bestResult.iataCode,
      coordinates: bestResult.geoCode ? {
        latitude: bestResult.geoCode.latitude,
        longitude: bestResult.geoCode.longitude
      } : undefined,
      country: bestResult.address?.countryName || 'Unknown',
      resolutionMethod: method,
      confidence,
      alternatives: alternatives.length > 0 ? alternatives : undefined
    };
  }
  
  /**
   * Generate city name variations for fuzzy matching
   */
  private generateCityVariations(cityName: string): string[] {
    const variations = new Set<string>();
    
    // Original name
    variations.add(cityName);
    
    // Without accents/diacritics
    const normalized = cityName.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    variations.add(normalized);
    
    // Common abbreviations
    if (cityName.toLowerCase().includes('saint')) {
      variations.add(cityName.replace(/saint/gi, 'st'));
      variations.add(cityName.replace(/saint/gi, 'st.'));
    }
    
    // Remove common suffixes
    const withoutSuffixes = cityName.replace(/\s+(city|airport|international)$/gi, '');
    if (withoutSuffixes !== cityName) {
      variations.add(withoutSuffixes);
    }
    
    return Array.from(variations);
  }
  
  /**
   * Get alternative names for common cities
   */
  private getAlternativeNames(cityName: string): string[] {
    const lower = cityName.toLowerCase();
    const alternatives: { [key: string]: string[] } = {
      'edinburgh': ['edinburgh', 'edi'],
      'london': ['london', 'greater london'],
      'belfast': ['belfast', 'belfast city'],
      'glasgow': ['glasgow', 'prestwick'],
      'new york': ['new york', 'nyc', 'new york city'],
      'los angeles': ['los angeles', 'la', 'lax'],
      'san francisco': ['san francisco', 'sf', 'sfo'],
      'washington': ['washington', 'washington dc', 'dc'],
      'saint petersburg': ['saint petersburg', 'st petersburg', 'st. petersburg'],
      'munich': ['munich', 'muenchen'],
      'cologne': ['cologne', 'koln'],
      'vienna': ['vienna', 'wien'],
      'zurich': ['zurich', 'zuerich'],
      'barcelona': ['barcelona', 'bcn'],
      'madrid': ['madrid', 'mad'],
      'amsterdam': ['amsterdam', 'ams'],
      'frankfurt': ['frankfurt', 'frankfurt am main', 'fra'],
      'paris': ['paris', 'paris cdg', 'charles de gaulle'],
      'rome': ['rome', 'roma', 'fiumicino'],
      'milan': ['milan', 'milano', 'malpensa', 'linate'],
      'brussels': ['brussels', 'bruxelles', 'brussel'],
      'copenhagen': ['copenhagen', 'kobenhavn'],
      'stockholm': ['stockholm', 'arlanda'],
      'oslo': ['oslo', 'gardermoen'],
      'helsinki': ['helsinki', 'vantaa']
    };
    
    return alternatives[lower] || [cityName];
  }
  
  /**
   * Get regional hub airports for nearby search
   */
  private getRegionalHubs(cityName: string): string[] {
    const lower = cityName.toLowerCase();
    const regions: { [key: string]: string[] } = {
      // UK & Ireland
      'edinburgh': ['glasgow', 'manchester', 'newcastle'],
      'glasgow': ['edinburgh', 'manchester', 'dublin'],
      'belfast': ['dublin', 'glasgow', 'manchester'],
      'london': ['manchester', 'birmingham', 'bristol'],
      
      // Western Europe
      'barcelona': ['madrid', 'valencia', 'toulouse'],
      'madrid': ['barcelona', 'valencia', 'porto'],
      'amsterdam': ['brussels', 'dusseldorf', 'cologne'],
      'frankfurt': ['cologne', 'dusseldorf', 'munich'],
      'paris': ['brussels', 'luxembourg', 'lyon'],
      'rome': ['milan', 'naples', 'florence'],
      'milan': ['rome', 'zurich', 'geneva'],
      
      // Northern Europe
      'stockholm': ['copenhagen', 'oslo', 'gothenburg'],
      'copenhagen': ['stockholm', 'oslo', 'hamburg'],
      'oslo': ['stockholm', 'copenhagen', 'trondheim'],
      'helsinki': ['stockholm', 'tallinn', 'riga'],
      
      // Eastern Europe
      'vienna': ['munich', 'prague', 'budapest'],
      'prague': ['vienna', 'berlin', 'munich'],
      'budapest': ['vienna', 'prague', 'bucharest'],
      'warsaw': ['berlin', 'prague', 'vienna'],
      
      // North America
      'new york': ['boston', 'philadelphia', 'washington'],
      'los angeles': ['san francisco', 'san diego', 'las vegas'],
      'chicago': ['detroit', 'milwaukee', 'indianapolis'],
      'toronto': ['montreal', 'ottawa', 'buffalo']
    };
    
    return regions[lower] || [];
  }
  
  /**
   * Validate if an IATA code is likely to work with current API environment
   */
  async validateIataCode(iataCode: string, isProductionMode: boolean): Promise<boolean> {
    try {
      // Quick validation: try to search for flights from this airport
      const testDestination = isProductionMode ? 'PAR' : 'MAD'; // Use Madrid for test, Paris for production
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dateString = tomorrow.toISOString().split('T')[0];
      
      const testSearch = await amadeusService.searchFlights({
        originLocationCode: iataCode,
        destinationLocationCode: testDestination,
        departureDate: dateString,
        adults: 1,
        max: 1
      });
      
      return testSearch && testSearch.length > 0;
    } catch (error) {
      console.warn(`❌ IATA code validation failed for ${iataCode}:`, error);
      return false;
    }
  }
}

export const universalAirportResolver = new UniversalAirportResolver();