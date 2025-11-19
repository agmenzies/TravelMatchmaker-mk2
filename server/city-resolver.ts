/**
 * Comprehensive CityResolver service for expanding cities to airport sets
 * Enables true city-based multi-airport searching
 * 
 * This service transforms single-airport searches into comprehensive metropolitan 
 * area searches, enabling "London" to search all 4 major London airports instead of just LHR.
 */

import { MAJOR_AIRPORTS, getMajorAirportCodes, getPrimaryAirportCode } from './major-airports';
import { getAirportMapping, AirportMapping } from './airport-code-mapping';
import { resolveAirportOrCityCode } from './airport-service';
import { amadeusService, type LocationSearchResult } from './amadeus-service';

// Core interfaces
export interface AirportSet {
  airports: string[];
  metroCode: string;
  cityName: string;
  isMetropolitan: boolean; // true if multiple airports
  country?: string;
  primaryAirport?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  };
}

export interface CityResolverResult {
  success: boolean;
  airportSet?: AirportSet;
  error?: string;
  source?: 'major_airports' | 'airport_mapping' | 'airport_service' | 'amadeus_fallback' | 'direct_iata';
}

// IATA code pattern - exactly 3 uppercase letters
const IATA_CODE_PATTERN = /^[A-Z]{3}$/;

/**
 * Main function: Resolve city name or airport code to comprehensive airport set
 */
export async function resolveCityToAirports(input: string): Promise<CityResolverResult> {
  try {
    const cleanInput = (input || '').trim();
    
    if (!cleanInput) {
      return {
        success: false,
        error: 'Input is empty or invalid'
      };
    }

    console.log(`🏙️ CityResolver: Processing input "${cleanInput}"`);

    // Smart Input Detection: Check if input is exactly 3 uppercase letters (IATA code)
    if (IATA_CODE_PATTERN.test(cleanInput)) {
      console.log(`✈️ CityResolver: Detected IATA code "${cleanInput}", treating as specific airport`);
      return await handleSpecificAirportCode(cleanInput);
    }

    // Treat as city name and expand to metropolitan airports
    console.log(`🏙️ CityResolver: Treating "${cleanInput}" as city name, expanding to metropolitan airports`);
    return await expandCityToAirportSet(cleanInput);

  } catch (error) {
    console.error('🚨 CityResolver: Unexpected error:', error);
    return {
      success: false,
      error: `Unexpected error resolving "${input}": ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Handle specific airport code input
 */
async function handleSpecificAirportCode(iataCode: string): Promise<CityResolverResult> {
  try {
    // First, try to get additional info from airport mapping
    let cityName = iataCode;
    let country: string | undefined;
    let coordinates: { latitude: number; longitude: number } | undefined;

    // Check if this IATA code corresponds to a known city in our mappings
    for (const [city, mapping] of Object.entries(getAirportMappingIndex())) {
      if (mapping.iataCode === iataCode || mapping.cityCode === iataCode) {
        cityName = mapping.city;
        country = mapping.country;
        coordinates = mapping.coordinates;
        break;
      }
    }

    return {
      success: true,
      airportSet: {
        airports: [iataCode],
        metroCode: iataCode,
        cityName: cityName,
        isMetropolitan: false,
        country,
        primaryAirport: iataCode,
        coordinates
      },
      source: 'direct_iata'
    };

  } catch (error) {
    console.error(`🚨 CityResolver: Error handling IATA code "${iataCode}":`, error);
    return {
      success: false,
      error: `Failed to process IATA code "${iataCode}": ${error instanceof Error ? error.message : 'Unknown error'}`
    };
  }
}

/**
 * Expand city name to comprehensive airport set
 */
async function expandCityToAirportSet(cityName: string): Promise<CityResolverResult> {
  // Strategy 1: Use MAJOR_AIRPORTS as primary source (highest reliability)
  const majorAirportsResult = tryMajorAirports(cityName);
  if (majorAirportsResult) {
    console.log(`✅ CityResolver: Found in MAJOR_AIRPORTS - ${majorAirportsResult.airportSet?.airports.length} airports`);
    return majorAirportsResult;
  }

  // Strategy 2: Use airport-code-mapping as secondary source
  const mappingResult = tryAirportCodeMapping(cityName);
  if (mappingResult) {
    console.log(`✅ CityResolver: Found in airport-code-mapping`);
    return mappingResult;
  }

  // Strategy 3: Use existing airport-service resolution
  const airportServiceResult = await tryAirportService(cityName);
  if (airportServiceResult) {
    console.log(`✅ CityResolver: Resolved via airport-service`);
    return airportServiceResult;
  }

  // Strategy 4: Direct Amadeus API fallback
  const amadeusResult = await tryAmadeusDirectly(cityName);
  if (amadeusResult) {
    console.log(`✅ CityResolver: Resolved via Amadeus API`);
    return amadeusResult;
  }

  // All strategies failed
  console.warn(`⚠️ CityResolver: Could not resolve city "${cityName}" using any strategy`);
  return {
    success: false,
    error: `Could not resolve city "${cityName}". Please check the spelling or try a different city name.`
  };
}

/**
 * Strategy 1: Try MAJOR_AIRPORTS (highest reliability, includes metropolitan areas)
 */
function tryMajorAirports(cityName: string): CityResolverResult | null {
  const normalizedCity = normalizeCity(cityName);
  
  // Try direct lookup first
  const directCodes = getMajorAirportCodes(normalizedCity);
  if (directCodes.length > 0) {
    return createSuccessResult(directCodes, normalizedCity, 'major_airports');
  }

  // Try fuzzy matching with all known cities
  const matchedCity = findFuzzyCityMatch(normalizedCity, Object.keys(MAJOR_AIRPORTS));
  if (matchedCity) {
    const codes = getMajorAirportCodes(matchedCity);
    if (codes.length > 0) {
      console.log(`🔍 CityResolver: Fuzzy matched "${normalizedCity}" to "${matchedCity}"`);
      return createSuccessResult(codes, matchedCity, 'major_airports');
    }
  }

  return null;
}

/**
 * Strategy 2: Try airport-code-mapping
 */
function tryAirportCodeMapping(cityName: string): CityResolverResult | null {
  const mapping = getAirportMapping(cityName);
  if (!mapping) return null;

  const airportSet: AirportSet = {
    airports: [mapping.iataCode],
    metroCode: mapping.cityCode || mapping.iataCode,
    cityName: mapping.city,
    isMetropolitan: false,
    country: mapping.country,
    primaryAirport: mapping.iataCode,
    coordinates: mapping.coordinates
  };

  return {
    success: true,
    airportSet,
    source: 'airport_mapping'
  };
}

/**
 * Strategy 3: Use existing airport-service resolution
 */
async function tryAirportService(cityName: string): Promise<CityResolverResult | null> {
  try {
    const resolvedCode = await resolveAirportOrCityCode(cityName);
    if (!resolvedCode) return null;

    return {
      success: true,
      airportSet: {
        airports: [resolvedCode],
        metroCode: resolvedCode,
        cityName: cityName,
        isMetropolitan: false,
        primaryAirport: resolvedCode
      },
      source: 'airport_service'
    };
  } catch (error) {
    console.warn(`⚠️ CityResolver: Airport service failed for "${cityName}":`, error);
    return null;
  }
}

/**
 * Strategy 4: Direct Amadeus API fallback
 */
async function tryAmadeusDirectly(cityName: string): Promise<CityResolverResult | null> {
  try {
    const locations = await amadeusService.searchLocations(cityName, ['CITY', 'AIRPORT']);
    if (!locations || locations.length === 0) return null;

    // Prefer city locations first, then airports
    const cityLocation = locations.find(loc => loc.subType === 'CITY');
    const bestLocation = cityLocation || locations.find(loc => loc.subType === 'AIRPORT') || locations[0];

    if (!bestLocation?.iataCode) return null;

    // For city codes, try to find all related airports
    let airports = [bestLocation.iataCode];
    let metroCode = bestLocation.iataCode;
    let isMetropolitan = false;

    // If we found a city code, check if we know about multiple airports for this city
    if (bestLocation.subType === 'CITY') {
      const cityName = bestLocation.address?.cityName || bestLocation.name || '';
      const normalizedCity = normalizeCity(cityName);
      const majorCodes = getMajorAirportCodes(normalizedCity);
      
      if (majorCodes.length > 1) {
        airports = majorCodes;
        metroCode = majorCodes.find(code => locations.some(loc => loc.iataCode === code)) || bestLocation.iataCode;
        isMetropolitan = true;
        console.log(`🏢 CityResolver: Expanded city "${cityName}" to metropolitan area with ${airports.length} airports`);
      }
    }

    return {
      success: true,
      airportSet: {
        airports,
        metroCode,
        cityName: bestLocation.address?.cityName || bestLocation.name || cityName,
        isMetropolitan,
        primaryAirport: airports[0],
        coordinates: bestLocation.geoCode ? {
          latitude: bestLocation.geoCode.latitude,
          longitude: bestLocation.geoCode.longitude
        } : undefined
      },
      source: 'amadeus_fallback'
    };
  } catch (error) {
    console.warn(`⚠️ CityResolver: Amadeus fallback failed for "${cityName}":`, error);
    return null;
  }
}

// Helper Functions

/**
 * Create success result from airport codes and city name
 */
function createSuccessResult(codes: string[], cityName: string, source: CityResolverResult['source']): CityResolverResult {
  const isMetropolitan = codes.length > 1;
  const primaryAirport = codes[0];
  const metroCode = getMetroCode(codes, cityName);

  return {
    success: true,
    airportSet: {
      airports: codes,
      metroCode,
      cityName: formatCityName(cityName),
      isMetropolitan,
      primaryAirport
    },
    source
  };
}

/**
 * Normalize city name for consistent matching
 */
function normalizeCity(cityName: string): string {
  return cityName
    .toLowerCase()
    .trim()
    .replace(/[^a-z\s]/g, '') // Remove special characters
    .replace(/\s+/g, ' ')     // Normalize whitespace
    .trim();
}

/**
 * Format city name for display
 */
function formatCityName(cityName: string): string {
  return cityName
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Get appropriate metro code for a set of airports
 */
function getMetroCode(airports: string[], cityName: string): string {
  // For single airport, metro code is the airport itself
  if (airports.length === 1) return airports[0];

  // For multiple airports, try to find the standard metro code
  const normalizedCity = normalizeCity(cityName);
  
  // Standard metro codes for major cities
  const METRO_CODES: { [city: string]: string } = {
    'london': 'LON',
    'new york': 'NYC',
    'paris': 'PAR',
    'tokyo': 'TYO',
    'toronto': 'YTO',
    'montreal': 'YMQ',
    'buenos aires': 'BUE',
    'sao paulo': 'SAO'
  };

  return METRO_CODES[normalizedCity] || airports[0]; // Fallback to primary airport
}

/**
 * Find fuzzy match for city name
 */
function findFuzzyCityMatch(input: string, cities: string[]): string | null {
  const normalizedInput = input.toLowerCase();
  
  // Try exact match first
  const exactMatch = cities.find(city => city.toLowerCase() === normalizedInput);
  if (exactMatch) return exactMatch;

  // Try starts with match
  const startsWithMatch = cities.find(city => 
    city.toLowerCase().startsWith(normalizedInput) || 
    normalizedInput.startsWith(city.toLowerCase())
  );
  if (startsWithMatch) return startsWithMatch;

  // Try contains match
  const containsMatch = cities.find(city => 
    city.toLowerCase().includes(normalizedInput) || 
    normalizedInput.includes(city.toLowerCase())
  );
  if (containsMatch) return containsMatch;

  return null;
}

/**
 * Get indexed airport mappings for efficient lookup
 */
function getAirportMappingIndex(): Record<string, AirportMapping> {
  // Create a cached index of all airport mappings
  const index: Record<string, AirportMapping> = {};
  
  // Get all airport mappings
  const mappingKeys = [
    'London', 'Edinburgh', 'Manchester', 'Glasgow', 'Perth', 'Perth, Australia', 
    'Sydney', 'Melbourne', 'Brisbane', 'Dubai', 'Dubai, United Arab Emirates', 
    'Abu Dhabi', 'Doha', 'Riyadh', 'Singapore', 'Hong Kong', 'Tokyo', 'Bangkok', 
    'Jakarta', 'Kuala Lumpur', 'Halifax', 'Halifax, Canada', 'Vancouver', 'Toronto', 
    'Montreal', 'San Francisco', 'Seattle', 'São Paulo', 'Buenos Aires', 'Lima', 
    'Cape Town', 'Johannesburg', 'Cairo', 'Nairobi', 'Barcelona', 'San Sebastián', 
    'Donostia', 'Donostia-San Sebastián', 'Paris', 'Paris, France'
  ];

  for (const key of mappingKeys) {
    const mapping = getAirportMapping(key);
    if (mapping) {
      index[key] = mapping;
    }
  }

  return index;
}

/**
 * Utility function to get all metropolitan areas
 */
export function getAllMetropolitanAreas(): Array<{ city: string; airports: string[]; isMetropolitan: boolean }> {
  return Object.entries(MAJOR_AIRPORTS).map(([city, airports]) => ({
    city: formatCityName(city),
    airports,
    isMetropolitan: airports.length > 1
  }));
}

/**
 * Utility function to check if a city has multiple airports
 */
export function isMetropolitanArea(cityName: string): boolean {
  const codes = getMajorAirportCodes(normalizeCity(cityName));
  return codes.length > 1;
}

/**
 * Utility function to get primary airport for a city
 */
export function getCityPrimaryAirport(cityName: string): string | null {
  return getPrimaryAirportCode(normalizeCity(cityName));
}

/**
 * Export for testing and debugging
 */
export const CityResolverUtils = {
  normalizeCity,
  formatCityName,
  findFuzzyCityMatch,
  getMetroCode,
  IATA_CODE_PATTERN
};