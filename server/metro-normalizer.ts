/**
 * Metropolitan Area Normalization Service
 * 
 * Solves the intersection algorithm problem where different airport codes
 * for the same metropolitan area (e.g., CDG vs ORY for Paris) prevent 
 * proper overlap detection.
 * 
 * Features:
 * - O(1) lookup performance with static maps
 * - Smart fallback for unknown airports
 * - Comprehensive metropolitan area coverage
 * - Integration with existing major-airports data
 */

import { MAJOR_AIRPORTS } from './major-airports';

export interface MetroNormalization {
  airport: string;
  metroCode: string;
  cityName: string;
}

export interface MetroInfo {
  metroCode: string;
  cityName: string;
  representativeAirport: string;
  allAirports: string[];
}

/**
 * Static lookup maps for O(1) performance
 * Built from MAJOR_AIRPORTS data at module initialization
 */
class MetroNormalizationMaps {
  private static instance: MetroNormalizationMaps;
  
  // Airport code -> Metro code mapping (e.g., CDG -> PAR, LHR -> LON)
  private readonly airportToMetro = new Map<string, string>();
  
  // Metro code -> Airport codes mapping (e.g., PAR -> [CDG, ORY])
  private readonly metroToAirports = new Map<string, string[]>();
  
  // Metro code -> Representative airport (first in list)
  private readonly metroToRepresentative = new Map<string, string>();
  
  // Metro code -> City name mapping (e.g., PAR -> paris)
  private readonly metroToCity = new Map<string, string>();

  private constructor() {
    this.buildMappings();
  }

  public static getInstance(): MetroNormalizationMaps {
    if (!MetroNormalizationMaps.instance) {
      MetroNormalizationMaps.instance = new MetroNormalizationMaps();
    }
    return MetroNormalizationMaps.instance;
  }

  /**
   * Build all mapping tables from MAJOR_AIRPORTS data
   */
  private buildMappings(): void {
    console.log('🏙️ Building metropolitan area normalization mappings...');
    
    // Authoritative metro code mappings for major metropolitan areas
    // These follow IATA standards and ensure consistent aggregation
    const METRO_CODE_MAPPINGS: { [cityName: string]: string } = {
      'paris': 'PAR',
      'london': 'LON', 
      'new york': 'NYC',
      'rome': 'ROM',
      'milan': 'MIL',
      'tokyo': 'TYO',
      'osaka': 'OSA',
      'seoul': 'SEL',
      'shanghai': 'SHA',
      'buenos aires': 'BUE',
      'washington': 'WAS',
      'chicago': 'CHI',
      'berlin': 'BER',
      'zurich': 'ZRH', // Proper Swiss airport code
      // Single airport cities use their airport code as metro code
      'madrid': 'MAD',
      'barcelona': 'BCN', 
      'amsterdam': 'AMS',
      'frankfurt': 'FRA',
      'vienna': 'VIE',
      'munich': 'MUC',
      'dublin': 'DUB',
      'lisbon': 'LIS',
      'stockholm': 'ARN',
      'copenhagen': 'CPH',
      'oslo': 'OSL',
      'helsinki': 'HEL',
      'warsaw': 'WAW',
      'prague': 'PRG',
      'budapest': 'BUD',
      'istanbul': 'IST',
      'athens': 'ATH',
      'brussels': 'BRU',
      'halifax': 'YHZ',
      'toronto': 'YYZ',
      'montreal': 'YUL',
      'vancouver': 'YVR',
      'calgary': 'YYC',
      'edmonton': 'YEG',
      'ottawa': 'YOW',
      'los angeles': 'LAX',
      'sydney': 'SYD',
      'melbourne': 'MEL',
      'brisbane': 'BNE',
      'perth': 'PER',
      'hong kong': 'HKG',
      'singapore': 'SIN',
      'bangkok': 'BKK',
      'kuala lumpur': 'KUL',
      'dubai': 'DXB',
      'doha': 'DOH',
      'abu dhabi': 'AUH',
      'cairo': 'CAI',
      'casablanca': 'CMN',
      'johannesburg': 'JNB',
      'cape town': 'CPT',
      'nairobi': 'NBO',
      'lagos': 'LOS',
      'addis ababa': 'ADD',
      'mumbai': 'BOM',
      'delhi': 'DEL',
      'bangalore': 'BLR',
      'chennai': 'MAA',
      'kolkata': 'CCU',
      'hyderabad': 'HYD',
      'beijing': 'PEK',
      'guangzhou': 'CAN',
      'shenzhen': 'SZX',
      'mexico city': 'MEX',
      'cancun': 'CUN',
      'sao paulo': 'GRU',
      'rio de janeiro': 'GIG',
      'brasilia': 'BSB',
      'lima': 'LIM',
      'bogota': 'BOG',
      'santiago': 'SCL',
      'caracas': 'CCS'
    };
    
    for (const [cityName, airportCodes] of Object.entries(MAJOR_AIRPORTS)) {
      if (!airportCodes || airportCodes.length === 0) {
        continue;
      }

      // Get authoritative metro code for this city
      const metroCode = METRO_CODE_MAPPINGS[cityName];
      if (!metroCode) {
        console.warn(`⚠️ No metro code mapping found for city: ${cityName}`);
        continue;
      }
      
      // First airport code is the representative (primary) airport
      const representativeAirport = airportCodes[0];
      
      // Store metro info - ensure all airports in the city map to the metro code
      const allAirports = [...airportCodes];
      
      // Add the metro code itself to the airport list if it's not already there
      if (!allAirports.includes(metroCode)) {
        allAirports.push(metroCode);
      }
      
      this.metroToAirports.set(metroCode.toUpperCase(), allAirports.map(a => a.toUpperCase()));
      this.metroToRepresentative.set(metroCode.toUpperCase(), representativeAirport.toUpperCase());
      this.metroToCity.set(metroCode.toUpperCase(), cityName);

      // Map each airport code (including the metro code itself) to the metro code
      for (const airportCode of allAirports) {
        this.airportToMetro.set(airportCode.toUpperCase(), metroCode.toUpperCase());
      }

      console.log(`🗺️ ${cityName.toUpperCase()}: ${airportCodes.join(', ')} → ${metroCode}`);
    }

    // Additional airport variations not in MAJOR_AIRPORTS but serve major metro areas
    const additionalAirportMappings = new Map<string, string>([
      // UK variations - additional London area airports
      ['LCY', 'LON'], // London City Airport
      ['SEN', 'LON'], // Southend Airport
      
      // US variations - Washington DC metro area
      ['BWI', 'WAS'], // Baltimore-Washington
      ['DCA', 'WAS'], // Washington National
      ['IAD', 'WAS'], // Washington Dulles
      
      // US variations - Chicago metro area  
      ['MDW', 'CHI'], // Chicago Midway
      ['ORD', 'CHI'], // Chicago O'Hare
      
      // European variations - additional Paris area
      ['BVA', 'PAR'], // Beauvais-Tillé (Paris)
      ['XDB', 'PAR'], // Paris area train stations
      
      // European variations - Berlin (former airports)
      ['TXL', 'BER'], // Former Berlin Tegel
      ['SXF', 'BER'], // Former Berlin Schönefeld
      
      // US variations - San Francisco Bay Area
      ['SFO', 'SFO'], // San Francisco (single major airport)
      ['OAK', 'SFO'], // Oakland (secondary SF bay area)
      ['SJC', 'SFO'], // San Jose (secondary SF bay area)
    ]);

    // Add supplementary airport mappings
    additionalAirportMappings.forEach((metro, airport) => {
      this.airportToMetro.set(airport.toUpperCase(), metro.toUpperCase());
      
      // If metro area exists, add this airport to its airport list
      const existingAirports = this.metroToAirports.get(metro.toUpperCase()) || [];
      if (!existingAirports.includes(airport.toUpperCase())) {
        existingAirports.push(airport.toUpperCase());
        this.metroToAirports.set(metro.toUpperCase(), existingAirports);
      }
    });
    
    // Set up Washington DC and Chicago as proper metro areas if not already done
    if (!this.metroToAirports.has('WAS')) {
      this.metroToAirports.set('WAS', ['BWI', 'DCA', 'IAD', 'WAS']);
      this.metroToRepresentative.set('WAS', 'DCA');
      this.metroToCity.set('WAS', 'washington');
    }
    
    if (!this.metroToAirports.has('CHI')) {
      this.metroToAirports.set('CHI', ['MDW', 'ORD', 'CHI']);
      this.metroToRepresentative.set('CHI', 'ORD');
      this.metroToCity.set('CHI', 'chicago');
    }
    
    if (!this.metroToAirports.has('SFO')) {
      this.metroToAirports.set('SFO', ['SFO', 'OAK', 'SJC']);
      this.metroToRepresentative.set('SFO', 'SFO');
      this.metroToCity.set('SFO', 'san francisco');
    }

    console.log(`✅ Built mappings for ${this.airportToMetro.size} airport codes across ${this.metroToAirports.size} metropolitan areas`);
    
    // Validation: ensure bidirectional consistency
    this.validateMappings();
  }

  /**
   * Validate that all mappings are bidirectionally consistent
   */
  private validateMappings(): void {
    console.log('🔍 Validating metropolitan area mappings...');
    
    let inconsistencies = 0;
    
    // Check that every airport->metro mapping has a corresponding metro->airports entry
    this.airportToMetro.forEach((metro, airport) => {
      const metroAirports = this.metroToAirports.get(metro) || [];
      if (!metroAirports.includes(airport)) {
        console.warn(`⚠️ Inconsistency: ${airport} → ${metro}, but ${metro} airports don't include ${airport}`);
        inconsistencies++;
      }
    });
    
    // Check that every metro->airports mapping has corresponding airport->metro entries
    this.metroToAirports.forEach((airports, metro) => {
      airports.forEach(airport => {
        const mappedMetro = this.airportToMetro.get(airport);
        if (mappedMetro !== metro) {
          console.warn(`⚠️ Inconsistency: ${metro} includes ${airport}, but ${airport} → ${mappedMetro || 'none'}`);
          inconsistencies++;
        }
      });
    });
    
    if (inconsistencies === 0) {
      console.log('✅ All metro mappings are bidirectionally consistent');
    } else {
      console.warn(`⚠️ Found ${inconsistencies} mapping inconsistencies`);
    }
    
    // Log some examples of correct mappings
    console.log('📋 Sample metro mappings:');
    const sampleMetros = ['PAR', 'LON', 'NYC', 'ROM', 'TYO', 'MIL'];
    sampleMetros.forEach(metro => {
      const airports = this.metroToAirports.get(metro) || [];
      const representative = this.metroToRepresentative.get(metro);
      const city = this.metroToCity.get(metro);
      console.log(`   ${metro}: ${city} → [${airports.join(', ')}] (rep: ${representative})`);
    });
  }

  /**
   * Get metro code for an airport code
   */
  public getMetroCode(airportCode: string): string {
    if (!airportCode || typeof airportCode !== 'string') {
      return '';
    }
    
    const normalized = airportCode.trim().toUpperCase();
    return this.airportToMetro.get(normalized) || normalized;
  }

  /**
   * Get representative airport for a metro code
   */
  public getRepresentativeAirport(metroCode: string): string {
    if (!metroCode || typeof metroCode !== 'string') {
      return '';
    }
    
    const normalized = metroCode.trim().toUpperCase();
    return this.metroToRepresentative.get(normalized) || normalized;
  }

  /**
   * Check if airport is part of a metropolitan area
   */
  public isMetropolitan(airportCode: string): boolean {
    if (!airportCode || typeof airportCode !== 'string') {
      return false;
    }
    
    const normalized = airportCode.trim().toUpperCase();
    const metroCode = this.airportToMetro.get(normalized);
    
    // It's metropolitan if it maps to a different code, or if it's a known metro code
    return metroCode !== undefined && (metroCode !== normalized || this.metroToAirports.has(normalized));
  }

  /**
   * Get all airports for a metro code
   */
  public getMetroAirports(metroCode: string): string[] {
    if (!metroCode || typeof metroCode !== 'string') {
      return [];
    }
    
    const normalized = metroCode.trim().toUpperCase();
    return this.metroToAirports.get(normalized) || [];
  }

  /**
   * Get city name for a metro code
   */
  public getCityName(metroCode: string): string {
    if (!metroCode || typeof metroCode !== 'string') {
      return '';
    }
    
    const normalized = metroCode.trim().toUpperCase();
    return this.metroToCity.get(normalized) || '';
  }

  /**
   * Get complete metro information
   */
  public getMetroInfo(airportOrMetroCode: string): MetroInfo | null {
    if (!airportOrMetroCode || typeof airportOrMetroCode !== 'string') {
      return null;
    }
    
    const metroCode = this.getMetroCode(airportOrMetroCode);
    const cityName = this.getCityName(metroCode);
    const representativeAirport = this.getRepresentativeAirport(metroCode);
    const allAirports = this.getMetroAirports(metroCode);
    
    if (!cityName && !allAirports.length) {
      return null;
    }
    
    return {
      metroCode,
      cityName,
      representativeAirport,
      allAirports: allAirports.length > 0 ? allAirports : [airportOrMetroCode.toUpperCase()]
    };
  }

  /**
   * Union route sets from multiple airports within the same metro area
   * Core method for metro-level route aggregation
   */
  public unionMetroRoutes(airportRouteSets: Map<string, Set<string>>): Map<string, Set<string>> {
    const metroRouteUnions = new Map<string, Set<string>>();
    
    // Group airports by metro area and union their route sets
    airportRouteSets.forEach((routes, airport) => {
      const metroCode = this.getMetroCode(airport);
      
      if (!metroRouteUnions.has(metroCode)) {
        metroRouteUnions.set(metroCode, new Set<string>());
      }
      
      const metroRoutes = metroRouteUnions.get(metroCode)!;
      routes.forEach(route => metroRoutes.add(route));
    });
    
    return metroRouteUnions;
  }

  /**
   * Find intersection of metro route unions
   * Optimized for the LON∩EDI common destination problem
   */
  public intersectMetroRouteSets(metroRouteSets: Map<string, Set<string>>): Set<string> {
    const metroAreas = Array.from(metroRouteSets.keys());
    
    if (metroAreas.length === 0) return new Set();
    if (metroAreas.length === 1) return metroRouteSets.get(metroAreas[0]) || new Set();
    
    // Start with routes from first metro area
    let intersection = new Set(metroRouteSets.get(metroAreas[0]) || []);
    
    // Intersect with each subsequent metro area
    for (let i = 1; i < metroAreas.length; i++) {
      const currentRoutes = metroRouteSets.get(metroAreas[i]) || new Set();
      const newIntersection = new Set<string>();
      
      intersection.forEach(route => {
        if (currentRoutes.has(route)) {
          newIntersection.add(route);
        }
      });
      
      intersection = newIntersection;
    }
    
    return intersection;
  }

  /**
   * Get all metro codes that have multiple airports (multi-airport metropolitan areas)
   */
  public getMultiAirportMetros(): Array<{
    metroCode: string;
    cityName: string;
    airportCount: number;
    airports: string[];
  }> {
    const multiAirportMetros: Array<{
      metroCode: string;
      cityName: string;
      airportCount: number;
      airports: string[];
    }> = [];
    
    this.metroToAirports.forEach((airports, metroCode) => {
      if (airports.length > 1) {
        multiAirportMetros.push({
          metroCode,
          cityName: this.getCityName(metroCode),
          airportCount: airports.length,
          airports: [...airports]
        });
      }
    });
    
    return multiAirportMetros.sort((a, b) => b.airportCount - a.airportCount);
  }

  /**
   * Batch normalize multiple airport codes to metro codes
   * Optimized for bulk operations
   */
  public batchNormalizeToMetro(airportCodes: string[]): Map<string, string> {
    const normalized = new Map<string, string>();
    
    airportCodes.forEach(airport => {
      if (airport && typeof airport === 'string') {
        const metro = this.getMetroCode(airport);
        normalized.set(airport.toUpperCase(), metro);
      }
    });
    
    return normalized;
  }

  /**
   * Get route aggregation potential for metro areas
   * Useful for identifying which metros benefit most from route unions
   */
  public getRouteAggregationPotential(): Array<{
    metroCode: string;
    cityName: string;
    airports: string[];
    potentialMultiplier: number; // How many times more routes we might get from aggregation
  }> {
    const potentials: Array<{
      metroCode: string;
      cityName: string;
      airports: string[];
      potentialMultiplier: number;
    }> = [];
    
    this.metroToAirports.forEach((airports, metroCode) => {
      potentials.push({
        metroCode,
        cityName: this.getCityName(metroCode),
        airports: [...airports],
        potentialMultiplier: airports.length // Simple multiplier based on airport count
      });
    });
    
    return potentials.sort((a, b) => b.potentialMultiplier - a.potentialMultiplier);
  }

  /**
   * Get debugging information about the mappings
   */
  public getStats(): {
    totalAirports: number;
    totalMetroAreas: number;
    metropolitanAirports: number;
    singleAirportCities: number;
    multiAirportMetros: number;
    maxAirportsPerMetro: number;
  } {
    const metropolitanAirports = Array.from(this.airportToMetro.entries())
      .filter(([airport, metro]) => airport !== metro).length;
    
    const multiAirportMetros = Array.from(this.metroToAirports.values())
      .filter(airports => airports.length > 1).length;
      
    const maxAirportsPerMetro = Math.max(
      ...Array.from(this.metroToAirports.values()).map(airports => airports.length)
    );
    
    return {
      totalAirports: this.airportToMetro.size,
      totalMetroAreas: this.metroToAirports.size,
      metropolitanAirports,
      singleAirportCities: this.metroToAirports.size - multiAirportMetros,
      multiAirportMetros,
      maxAirportsPerMetro
    };
  }
}

// Export the class for direct access to enhanced methods
export { MetroNormalizationMaps };

// Initialize singleton instance
const metroMaps = MetroNormalizationMaps.getInstance();

/**
 * Normalize airport code to metropolitan area code
 * 
 * @param airportCode IATA airport code (e.g., 'CDG', 'LHR')
 * @returns Metro code (e.g., 'PAR', 'LON') or original code if not found
 * 
 * @example
 * normalizeAirportToMetro('CDG') // returns 'PAR'
 * normalizeAirportToMetro('ORY') // returns 'PAR'  
 * normalizeAirportToMetro('LHR') // returns 'LON'
 * normalizeAirportToMetro('XYZ') // returns 'XYZ' (fallback)
 */
export function normalizeAirportToMetro(airportCode: string): string {
  return metroMaps.getMetroCode(airportCode);
}

/**
 * Get representative airport for a metropolitan area
 * 
 * @param metroCode Metro area code (e.g., 'PAR', 'LON')
 * @returns Primary airport code for the metro area
 * 
 * @example
 * getMetroRepresentativeAirport('PAR') // returns 'CDG'
 * getMetroRepresentativeAirport('LON') // returns 'LHR'
 * getMetroRepresentativeAirport('XYZ') // returns 'XYZ' (fallback)
 */
export function getMetroRepresentativeAirport(metroCode: string): string {
  return metroMaps.getRepresentativeAirport(metroCode);
}

/**
 * Check if airport is part of a metropolitan area with multiple airports
 * 
 * @param airportCode IATA airport code
 * @returns True if airport is part of a metro area, false otherwise
 * 
 * @example
 * isMetropolitanAirport('CDG') // returns true (Paris has multiple airports)
 * isMetropolitanAirport('LHR') // returns true (London has multiple airports)
 * isMetropolitanAirport('DUB') // returns false (Dublin has one major airport)
 */
export function isMetropolitanAirport(airportCode: string): boolean {
  return metroMaps.isMetropolitan(airportCode);
}

/**
 * Get all airports serving a metropolitan area
 * 
 * @param metroCode Metro area code
 * @returns Array of airport codes serving the metro area
 * 
 * @example
 * getMetroAirports('PAR') // returns ['CDG', 'ORY', 'PAR']
 * getMetroAirports('LON') // returns ['LHR', 'LGW', 'STN', 'LTN', 'LON']
 */
export function getMetroAirports(metroCode: string): string[] {
  return metroMaps.getMetroAirports(metroCode);
}

/**
 * Get complete metropolitan area information
 * 
 * @param airportOrMetroCode Airport or metro code
 * @returns Complete metro information or null if not found
 * 
 * @example
 * getCompleteMetroInfo('CDG') // returns { metroCode: 'PAR', cityName: 'paris', ... }
 */
export function getCompleteMetroInfo(airportOrMetroCode: string): MetroInfo | null {
  return metroMaps.getMetroInfo(airportOrMetroCode);
}

/**
 * Normalize a set of airport codes to metro codes
 * Useful for batch processing destination lists
 * 
 * @param airportCodes Array of airport codes
 * @returns Array of normalized metro codes (deduplicated)
 * 
 * @example
 * normalizeAirportSet(['CDG', 'ORY', 'LHR', 'LAX']) 
 * // returns ['PAR', 'LON', 'LAX']
 */
export function normalizeAirportSet(airportCodes: string[]): string[] {
  if (!Array.isArray(airportCodes)) {
    return [];
  }
  
  const metroSet = new Set<string>();
  
  for (const airport of airportCodes) {
    if (airport && typeof airport === 'string') {
      const metro = normalizeAirportToMetro(airport);
      if (metro) {
        metroSet.add(metro);
      }
    }
  }
  
  return Array.from(metroSet);
}

/**
 * Find intersection of normalized metro codes from multiple origin cities
 * This is the core function that solves the intersection algorithm problem
 * 
 * @param originDestinationMap Map of origin -> destination airport codes
 * @returns Set of metro codes reachable from ALL origins
 * 
 * @example
 * const originDests = new Map([
 *   ['EDI', ['CDG', 'ORY', 'LAX']], // Edinburgh can reach these airports
 *   ['MAN', ['PAR', 'LAX', 'JFK']]  // Manchester can reach these
 * ]);
 * findNormalizedIntersection(originDests) // returns Set(['PAR', 'LAX'])
 */
export function findNormalizedIntersection(
  originDestinationMap: Map<string, string[]>
): Set<string> {
  const origins = Array.from(originDestinationMap.keys());
  
  if (origins.length === 0) {
    return new Set();
  }
  
  console.log(`🔍 Finding normalized intersection for ${origins.length} origins...`);
  
  // Normalize destination sets for each origin
  const normalizedDestSets = new Map<string, Set<string>>();
  
  originDestinationMap.forEach((destinations, origin) => {
    const normalizedDests = normalizeAirportSet(destinations);
    const destSet = new Set(normalizedDests);
    
    normalizedDestSets.set(origin, destSet);
    
    console.log(`🎯 ${origin}: ${destinations.length} airports → ${destSet.size} metro areas`);
    console.log(`   Sample: ${Array.from(destSet).slice(0, 5).join(', ')}`);
  });
  
  // Find intersection by starting with first origin's destinations
  // and filtering to only include destinations present in ALL other origins
  const firstOrigin = origins[0];
  const intersection = new Set(normalizedDestSets.get(firstOrigin) || []);
  
  // Remove any destination not present in every origin
  intersection.forEach(destination => {
    for (let i = 1; i < origins.length; i++) {
      const originDestSet = normalizedDestSets.get(origins[i]);
      if (!originDestSet || !originDestSet.has(destination)) {
        intersection.delete(destination);
        return; // equivalent to break in forEach
      }
    }
  });
  
  console.log(`✅ Normalized intersection found ${intersection.size} common metro destinations`);
  if (intersection.size > 0) {
    console.log(`   Common destinations: ${Array.from(intersection).slice(0, 10).join(', ')}`);
  }
  
  return intersection;
}

/**
 * Get normalization statistics for debugging
 */
export function getNormalizationStats() {
  return metroMaps.getStats();
}

/**
 * Debug function to test normalization with sample data
 */
export function testNormalization(): void {
  console.log('🧪 Testing metropolitan area normalization...');
  
  const testCases = [
    ['CDG', 'PAR'], // Paris Charles de Gaulle → Paris
    ['ORY', 'PAR'], // Paris Orly → Paris
    ['LHR', 'LON'], // London Heathrow → London
    ['LGW', 'LON'], // London Gatwick → London
    ['JFK', 'NYC'], // New York JFK → New York
    ['LAX', 'LAX'], // Los Angeles → Los Angeles (single airport)
    ['DUB', 'DUB'], // Dublin → Dublin (single airport)
    ['XYZ', 'XYZ'], // Unknown → fallback
  ];
  
  for (const [airport, expected] of testCases) {
    const result = normalizeAirportToMetro(airport);
    const status = result === expected ? '✅' : '❌';
    console.log(`${status} ${airport} → ${result} (expected: ${expected})`);
  }
  
  // Test intersection scenario
  console.log('\n🔍 Testing intersection scenario...');
  const testIntersection = new Map([
    ['EDI', ['CDG', 'ORY', 'LAX']], // Edinburgh → [PAR, PAR, LAX] → [PAR, LAX]
    ['MAN', ['PAR', 'LAX', 'JFK']]  // Manchester → [PAR, LAX, NYC]
  ]);
  
  const intersection = findNormalizedIntersection(testIntersection);
  console.log(`Intersection result: ${Array.from(intersection).join(', ')}`);
  console.log(`Expected: PAR, LAX`);
  
  // Show statistics
  const stats = getNormalizationStats();
  console.log('\n📊 Normalization Statistics:');
  console.log(`- Total airports mapped: ${stats.totalAirports}`);
  console.log(`- Total metro areas: ${stats.totalMetroAreas}`);
  console.log(`- Metropolitan airports: ${stats.metropolitanAirports}`);
  console.log(`- Single-airport cities: ${stats.singleAirportCities}`);
}