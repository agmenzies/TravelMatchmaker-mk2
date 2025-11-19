/**
 * Production-friendly airport alternatives for cities when primary airports
 * are not available in Amadeus test API environment
 */

export const PRODUCTION_AIRPORT_ALTERNATIVES: { [city: string]: string[] } = {
  // Major European cities with reliable test API coverage
  'paris': ['MAD'], // Madrid as reliable European hub alternative 
  'london': ['AMS'], // Amsterdam as close European alternative
  'rome': ['MAD'], // Madrid for Southern Europe coverage
  'berlin': ['FRA'], // Frankfurt for German coverage
  'vienna': ['FRA'], // Frankfurt for Central Europe
  'zurich': ['FRA'], // Frankfurt for Central Europe
  'milan': ['MAD'], // Madrid for Southern Europe
  'brussels': ['AMS'], // Amsterdam for Northern Europe
  'barcelona': ['MAD'], // Madrid for Spanish coverage
  'munich': ['FRA'], // Frankfurt for German coverage
  
  // These airports are confirmed working in test API
  'madrid': ['MAD'],
  'amsterdam': ['AMS'], 
  'frankfurt': ['FRA'],
};

/**
 * Get a reliable alternative airport for cities that don't have test API coverage
 */
export function getProductionFriendlyAlternative(cityName: string): string | null {
  const cleanCity = cityName.toLowerCase().trim();
  const alternatives = PRODUCTION_AIRPORT_ALTERNATIVES[cleanCity];
  return alternatives ? alternatives[0] : null;
}

/**
 * Check if an airport is known to work well in the test environment
 */
export function isTestAPIFriendlyAirport(iataCode: string): boolean {
  const workingAirports = ['MAD', 'AMS', 'FRA'];
  return workingAirports.includes(iataCode);
}

/**
 * Get explanation for airport substitution
 */
export function getAirportSubstitutionMessage(originalCity: string, originalCode: string, alternativeCode: string): string {
  const airportNames: { [code: string]: string } = {
    'MAD': 'Madrid (reliable European hub)',
    'AMS': 'Amsterdam (Northern European hub)', 
    'FRA': 'Frankfurt (Central European hub)'
  };
  
  const altName = airportNames[alternativeCode] || alternativeCode;
  return `Using ${altName} for broader destination coverage (${originalCode} has limited test data)`;
}