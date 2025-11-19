// server/airport-service.ts
import { db } from './db';
import { airports } from '@shared/schema';
import { amadeusService, type LocationSearchResult } from './amadeus-service';
import { eq, sql } from 'drizzle-orm';

const IATA3 = /^[A-Za-z]{3}$/;

const norm = (s: string) => (s || '').trim();


// Priority airports for major cities (most suitable for Amadeus API)
const CITY_PRIMARY_AIRPORTS: { [key: string]: string } = {
  'london': 'LHR',
  'new york': 'JFK',
  'paris': 'CDG', 
  'tokyo': 'NRT',
  'milan': 'MXP',
  'berlin': 'BER',
  'chicago': 'ORD',
  'los angeles': 'LAX',
  'washington': 'DCA',
  'rome': 'FCO',
  'barcelona': 'BCN',
  'madrid': 'MAD',
  'amsterdam': 'AMS',
  'frankfurt': 'FRA',
  'munich': 'MUC',
  'vienna': 'VIE',
  'zurich': 'ZUR',
  'moscow': 'SVO',
  'istanbul': 'IST',
  'dubai': 'DXB',
  'singapore': 'SIN',
  'hong kong': 'HKG',
  'sydney': 'SYD',
  'melbourne': 'MEL'
};

// ensure we only return a result that actually has an IATA code
export async function resolveAirportOrCityCode(input: string): Promise<string | undefined> {
  const raw = (input || '').trim();
  if (!raw) return;
  if (/^[A-Za-z]{3}$/.test(raw)) return raw.toUpperCase();

  // Check for primary airport first
  const normalizedInput = raw.toLowerCase().replace(/[^a-z\s]/g, '').trim();
  const primaryAirport = CITY_PRIMARY_AIRPORTS[normalizedInput];
  if (primaryAirport) {
    console.log(`🎯 Using primary airport for ${raw}: ${primaryAirport}`);
    return primaryAirport;
  }

  const matches = await amadeusService.searchLocations(raw);
  const withIata = (matches || []).filter(x => x?.iataCode && /^[A-Za-z]{3}$/.test(x.iataCode));
  
  // Prioritize airports over cities, and primary airports over secondary ones
  const prioritized = withIata.sort((a, b) => {
    // Prefer airports over cities
    if (a.subType === 'AIRPORT' && b.subType !== 'AIRPORT') return -1;
    if (b.subType === 'AIRPORT' && a.subType !== 'AIRPORT') return 1;
    
    // Among airports, prefer primary ones
    const aPrimary = Object.values(CITY_PRIMARY_AIRPORTS).includes(a.iataCode!.toUpperCase());
    const bPrimary = Object.values(CITY_PRIMARY_AIRPORTS).includes(b.iataCode!.toUpperCase());
    
    if (aPrimary && !bPrimary) return -1;
    if (bPrimary && !aPrimary) return 1;
    
    return 0;
  });
  
  return prioritized[0]?.iataCode?.toUpperCase();
}
/*export async function resolveAirportOrCityCode(input: string): Promise<string | undefined> {
  const raw = norm(input);
  if (!raw) return;

  // If already looks like IATA, verify/learn it
  if (IATA3.test(raw)) {
    const code = raw.toUpperCase();
    const hit = await db.select().from(airports).where(eq(airports.code, code)).limit(1);
    if (hit.length) return code;

    const locs = await amadeusService.searchLocations(code);
    const best = pickBestLocation(locs, code);
    if (best) {
      await upsertAirport(best);
      return code;
    }
    return code; // return code even if we can't enrich (e.g., IATA city codes)
  }

  // Try DB by city/name exact match (case-insensitive)
  const lower = raw.toLowerCase();
  const found = await db.execute(sql`
    SELECT code FROM airports
    WHERE LOWER(city) = ${lower} OR LOWER(name) = ${lower}
    ORDER BY last_updated DESC
    LIMIT 1
  `) as unknown as { rows: { code: string }[] };
  if (found?.rows?.[0]?.code) return found.rows[0].code;

  // Ask Amadeus and cache
  const results = await amadeusService.searchLocations(raw);
  const best = pickBestLocation(results);
  if (!best?.iataCode) return;
  await upsertAirport(best);
  return best.iataCode.toUpperCase();
}*/

function pickBestLocation(results: LocationSearchResult[] = [], preferCode?: string) {
  if (!results.length) return undefined;
  const withCode = results.filter(r => r.iataCode);
  if (preferCode) {
    const exact = withCode.find(r => r.iataCode?.toUpperCase() === preferCode.toUpperCase());
    if (exact) return exact;
  }
  // prefer AIRPORT / CITY types if available; fallback to first with code
  return withCode[0] ?? results[0];
}

/**
 * Find nearby airports within a specified radius
 */
export async function findNearbyAirports(
  cityName: string, 
  radiusKm: number = 100
): Promise<{ code: string; name: string; city: string; distance?: number }[]> {
  try {
    // First, try to find the location of the city
    const locations = await amadeusService.searchLocations(cityName);
    if (!locations || locations.length === 0) {
      console.warn(`No location found for ${cityName}`);
      return [];
    }

    const mainLocation = locations[0];
    const lat = parseFloat(String(mainLocation.geoCode?.latitude || '0'));
    const lng = parseFloat(String(mainLocation.geoCode?.longitude || '0'));

    if (!lat || !lng) {
      console.warn(`No coordinates found for ${cityName}`);
      return [];
    }

    // Search for nearby airports using Amadeus reference data
    // Use a wider search and filter by distance
    const searchRadius = Math.min(radiusKm / 50, 5); // Convert km to approximate search units
    const nearbyResults = await amadeusService.searchLocations(`${lat},${lng}`, ['AIRPORT']);
    
    return nearbyResults.map((airport: any) => ({
      code: airport.iataCode || '',
      name: airport.name || airport.detailedName || airport.iataCode || '',
      city: airport.address?.cityName || airport.name || '',
      distance: airport.distance || calculateDistance(
        lat, lng, 
        parseFloat(String(airport.geoCode?.latitude || '0')), 
        parseFloat(String(airport.geoCode?.longitude || '0'))
      )
    })).filter((airport: any) => airport.code && airport.code !== mainLocation.iataCode);

  } catch (error) {
    console.error(`Error finding nearby airports for ${cityName}:`, error);
    return [];
  }
}

/**
 * Analyze which departure cities have the fewest destinations
 */
export async function analyzeDepartureConstraints(
  departureCities: { city: string; iataCode: string }[]
): Promise<{
  mostLimited: { city: string; iataCode: string; destinationCount: number }[];
  suggestions: { 
    limitedCity: string; 
    alternatives: { code: string; name: string; city: string; distance?: number }[] 
  }[];
}> {
  const cityAnalysis: { city: string; iataCode: string; destinationCount: number }[] = [];
  const suggestions: { 
    limitedCity: string; 
    alternatives: { code: string; name: string; city: string; distance?: number }[] 
  }[] = [];

  // Get destination counts for each departure city using flight destinations
  for (const departure of departureCities) {
    try {
      // Clean city name and resolve to IATA code first
      const cleanedCityName = departure.city.split(',')[0].split('(')[0].replace(/\bAIRPORT\b/gi, '').trim();
      console.log(`🧹 Cleaning city for analysis: "${departure.city}" → "${cleanedCityName}"`);
      
      let iataCode = departure.iataCode;
      
      // If no IATA code provided, try to resolve it (prioritize airports)
      if (!iataCode) {
        const locations = await amadeusService.searchLocations(cleanedCityName, ['AIRPORT', 'CITY']);
        if (locations.length > 0) {
          // Prioritize airport locations over city locations
          const airportLocation = locations.find(loc => loc.subType === 'AIRPORT') || locations[0];
          iataCode = airportLocation.iataCode;
          console.log(`🔍 Resolved ${airportLocation.subType} code for ${cleanedCityName}: ${iataCode} (${airportLocation.name})`);
          
          // If we got a city code, try to find the main airport for that city
          if (airportLocation.subType === 'CITY') {
            console.log(`🔄 City code found (${iataCode}), searching for main airport...`);
            const airportLocations = await amadeusService.searchLocations(
              cleanedCityName + ' airport', 
              ['AIRPORT']
            );
            if (airportLocations.length > 0) {
              iataCode = airportLocations[0].iataCode;
              console.log(`✈️ Found main airport: ${iataCode} (${airportLocations[0].name})`);
            }
          }
        }
      }
      
      if (!iataCode) {
        console.warn(`⚠️ No IATA code found for ${cleanedCityName}`);
        cityAnalysis.push({
          city: cleanedCityName,
          iataCode: '',
          destinationCount: 0
        });
        continue;
      }
      
      const destinations = await amadeusService.getFlightDestinations(iataCode, new Date().toISOString().split('T')[0]);
      cityAnalysis.push({
        city: cleanedCityName,
        iataCode: iataCode,
        destinationCount: destinations.length
      });
      console.log(`📊 ${cleanedCityName} (${iataCode}): ${destinations.length} destinations`);
    } catch (error) {
      console.error(`Error analyzing ${departure.city}:`, error);
      const cleanedCityName = departure.city.split(',')[0].split('(')[0].replace(/\bAIRPORT\b/gi, '').trim();
      cityAnalysis.push({
        city: cleanedCityName,
        iataCode: departure.iataCode || '',
        destinationCount: 0
      });
    }
  }

  // Sort by destination count (ascending) to find most limited
  const mostLimited = cityAnalysis.sort((a, b) => a.destinationCount - b.destinationCount);

  // Find alternatives for the most limited cities (bottom 50% or cities with <20 destinations)
  const threshold = Math.max(20, mostLimited[Math.floor(mostLimited.length / 2)]?.destinationCount || 0);
  
  for (const limitedCity of mostLimited.filter(city => city.destinationCount < threshold)) {
    const alternatives = await findNearbyAirports(limitedCity.city, 150); // 150km radius
    if (alternatives.length > 0) {
      suggestions.push({
        limitedCity: limitedCity.city,
        alternatives: alternatives.slice(0, 3) // Top 3 alternatives
      });
    }
  }

  return { mostLimited, suggestions };
}

/**
 * Calculate distance between two coordinates using Haversine formula
 */
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in kilometers
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

async function upsertAirport(loc: LocationSearchResult) {
  const code = loc.iataCode?.toUpperCase();
  if (!code) return;
  const name = loc.name || loc.detailedName || code;
  const type = 'international'; // Default type since we can't determine from API

  // For now, we'll just insert/update basic airport info
  // The airports table only has: id, code, name, cityId, type
  await db.insert(airports).values({
    code, 
    name, 
    type,
    cityId: null // We don't have city mapping yet
  }).onConflictDoUpdate({
    target: airports.code,
    set: { name, type }
  });
}
