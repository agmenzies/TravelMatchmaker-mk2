/**
 * Known working airport codes for Amadeus test API flight destinations
 * Based on Amadeus documentation and testing
 */

export const AMADEUS_WORKING_AIRPORTS = [
  'MAD', // Madrid - Known to work in test API
  'BCN', // Barcelona - Known to work
  'BOM', // Mumbai - Known to work
  'DEL', // Delhi
  'NYC', // New York (city code)
  'JFK', // New York JFK
  'LGA', // New York LaGuardia
  'LAX', // Los Angeles
  'SYD', // Sydney
  'LON', // London (city code)
  'AMS', // Amsterdam
  'FRA', // Frankfurt
  'DXB', // Dubai
];

/**
 * Get different working alternative airport codes for testing to simulate multiple departure cities
 */
export function getWorkingAirportAlternative(cityName: string): string | null {
  const cityMapping: { [key: string]: string } = {
    'paris': 'MAD', // Madrid - has known working destinations  
    'london': 'MAD', // Also use Madrid for better overlap
    'halifax': 'MAD', // Also use Madrid for better overlap
    'edinburgh': 'MAD', // Edinburgh falls back to Madrid - confirmed working
    'madrid': 'MAD',
    'barcelona': 'BCN',
    'mumbai': 'BOM',
    'delhi': 'DEL',
    'new york': 'NYC',
    'los angeles': 'LAX',
    'sydney': 'SYD',
    'amsterdam': 'AMS',
    'frankfurt': 'FRA',
    'dubai': 'DXB'
  };
  
  const normalizedCity = cityName.toLowerCase().trim();
  return cityMapping[normalizedCity] || 'MAD'; // Default to Madrid
}

/**
 * Check if an airport code is known to work with Amadeus test API
 */
export function isWorkingAirport(airportCode: string): boolean {
  return AMADEUS_WORKING_AIRPORTS.includes(airportCode);
}