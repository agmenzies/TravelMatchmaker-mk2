/**
 * Common airport code mappings for cities not found in Amadeus location search
 * This helps with test environment limitations
 */

export interface AirportMapping {
  city: string;
  country: string;
  iataCode: string;
  cityCode: string;
  timeZone: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
}

export const AIRPORT_MAPPINGS: Record<string, AirportMapping> = {
  // United Kingdom
  'London': {
    city: 'London',
    country: 'United Kingdom',
    iataCode: 'LHR',
    cityCode: 'LON',
    timeZone: '+00:00',
    coordinates: { latitude: 51.5074, longitude: -0.1278 }
  },
  'Edinburgh': {
    city: 'Edinburgh',
    country: 'United Kingdom',
    iataCode: 'EDI',
    cityCode: 'EDI',
    timeZone: '+00:00',
    coordinates: { latitude: 55.9533, longitude: -3.1883 }
  },
  'Manchester': {
    city: 'Manchester',
    country: 'United Kingdom',
    iataCode: 'MAN',
    cityCode: 'MAN',
    timeZone: '+00:00',
    coordinates: { latitude: 53.4808, longitude: -2.2426 }
  },
  'Glasgow': {
    city: 'Glasgow',
    country: 'United Kingdom',
    iataCode: 'GLA',
    cityCode: 'GLA',
    timeZone: '+00:00',
    coordinates: { latitude: 55.8642, longitude: -4.2518 }
  },

  // Australia
  'Perth': {
    city: 'Perth',
    country: 'Australia',
    iataCode: 'PER',
    cityCode: 'PER',
    timeZone: '+08:00',
    coordinates: { latitude: -31.9505, longitude: 115.8605 }
  },
  'Perth, Australia': {
    city: 'Perth',
    country: 'Australia',
    iataCode: 'PER',
    cityCode: 'PER',
    timeZone: '+08:00',
    coordinates: { latitude: -31.9505, longitude: 115.8605 }
  },
  'Sydney': {
    city: 'Sydney',
    country: 'Australia',
    iataCode: 'SYD',
    cityCode: 'SYD',
    timeZone: '+10:00',
    coordinates: { latitude: -33.8688, longitude: 151.2093 }
  },
  'Melbourne': {
    city: 'Melbourne',
    country: 'Australia',
    iataCode: 'MEL',
    cityCode: 'MEL',
    timeZone: '+10:00',
    coordinates: { latitude: -37.8136, longitude: 144.9631 }
  },
  'Brisbane': {
    city: 'Brisbane',
    country: 'Australia',
    iataCode: 'BNE',
    cityCode: 'BNE',
    timeZone: '+10:00',
    coordinates: { latitude: -27.4698, longitude: 153.0251 }
  },

  // Middle East
  'Dubai': {
    city: 'Dubai',
    country: 'United Arab Emirates',
    iataCode: 'DXB',
    cityCode: 'DXB',
    timeZone: '+04:00',
    coordinates: { latitude: 25.2048, longitude: 55.2708 }
  },
  'Dubai, United Arab Emirates': {
    city: 'Dubai',
    country: 'United Arab Emirates',
    iataCode: 'DXB',
    cityCode: 'DXB',
    timeZone: '+04:00',
    coordinates: { latitude: 25.2048, longitude: 55.2708 }
  },
  'Abu Dhabi': {
    city: 'Abu Dhabi',
    country: 'United Arab Emirates',
    iataCode: 'AUH',
    cityCode: 'AUH',
    timeZone: '+04:00',
    coordinates: { latitude: 24.4539, longitude: 54.3773 }
  },
  'Doha': {
    city: 'Doha',
    country: 'Qatar',
    iataCode: 'DOH',
    cityCode: 'DOH',
    timeZone: '+03:00',
    coordinates: { latitude: 25.2854, longitude: 51.5310 }
  },
  'Riyadh': {
    city: 'Riyadh',
    country: 'Saudi Arabia',
    iataCode: 'RUH',
    cityCode: 'RUH',
    timeZone: '+03:00',
    coordinates: { latitude: 24.7136, longitude: 46.6753 }
  },

  // Asia
  'Singapore': {
    city: 'Singapore',
    country: 'Singapore',
    iataCode: 'SIN',
    cityCode: 'SIN',
    timeZone: '+08:00',
    coordinates: { latitude: 1.3521, longitude: 103.8198 }
  },
  'Hong Kong': {
    city: 'Hong Kong',
    country: 'Hong Kong',
    iataCode: 'HKG',
    cityCode: 'HKG',
    timeZone: '+08:00',
    coordinates: { latitude: 22.3193, longitude: 114.1694 }
  },
  'Tokyo': {
    city: 'Tokyo',
    country: 'Japan',
    iataCode: 'NRT',
    cityCode: 'TYO',
    timeZone: '+09:00',
    coordinates: { latitude: 35.6762, longitude: 139.6503 }
  },
  'Bangkok': {
    city: 'Bangkok',
    country: 'Thailand',
    iataCode: 'BKK',
    cityCode: 'BKK',
    timeZone: '+07:00',
    coordinates: { latitude: 13.7563, longitude: 100.5018 }
  },
  'Jakarta': {
    city: 'Jakarta',
    country: 'Indonesia',
    iataCode: 'CGK',
    cityCode: 'JKT',
    timeZone: '+07:00',
    coordinates: { latitude: -6.2088, longitude: 106.8456 }
  },
  'Kuala Lumpur': {
    city: 'Kuala Lumpur',
    country: 'Malaysia',
    iataCode: 'KUL',
    cityCode: 'KUL',
    timeZone: '+08:00',
    coordinates: { latitude: 3.1390, longitude: 101.6869 }
  },

  // North America
  'Halifax': {
    city: 'Halifax',
    country: 'Canada',
    iataCode: 'YHZ',
    cityCode: 'YHZ',
    timeZone: '-04:00',
    coordinates: { latitude: 44.6488, longitude: -63.5752 }
  },
  'Halifax, Canada': {
    city: 'Halifax',
    country: 'Canada',
    iataCode: 'YHZ',
    cityCode: 'YHZ',
    timeZone: '-04:00',
    coordinates: { latitude: 44.6488, longitude: -63.5752 }
  },
  'Vancouver': {
    city: 'Vancouver',
    country: 'Canada',
    iataCode: 'YVR',
    cityCode: 'YVR',
    timeZone: '-08:00',
    coordinates: { latitude: 49.2827, longitude: -123.1207 }
  },
  'Toronto': {
    city: 'Toronto',
    country: 'Canada',
    iataCode: 'YYZ',
    cityCode: 'YTO',
    timeZone: '-05:00',
    coordinates: { latitude: 43.6532, longitude: -79.3832 }
  },
  'Montreal': {
    city: 'Montreal',
    country: 'Canada',
    iataCode: 'YUL',
    cityCode: 'YMQ',
    timeZone: '-05:00',
    coordinates: { latitude: 45.5017, longitude: -73.5673 }
  },
  'San Francisco': {
    city: 'San Francisco',
    country: 'United States',
    iataCode: 'SFO',
    cityCode: 'SFO',
    timeZone: '-08:00',
    coordinates: { latitude: 37.7749, longitude: -122.4194 }
  },
  'Seattle': {
    city: 'Seattle',
    country: 'United States',
    iataCode: 'SEA',
    cityCode: 'SEA',
    timeZone: '-08:00',
    coordinates: { latitude: 47.6062, longitude: -122.3321 }
  },

  // South America
  'São Paulo': {
    city: 'São Paulo',
    country: 'Brazil',
    iataCode: 'GRU',
    cityCode: 'SAO',
    timeZone: '-03:00',
    coordinates: { latitude: -23.5505, longitude: -46.6333 }
  },
  'Buenos Aires': {
    city: 'Buenos Aires',
    country: 'Argentina',
    iataCode: 'EZE',
    cityCode: 'BUE',
    timeZone: '-03:00',
    coordinates: { latitude: -34.6037, longitude: -58.3816 }
  },
  'Lima': {
    city: 'Lima',
    country: 'Peru',
    iataCode: 'LIM',
    cityCode: 'LIM',
    timeZone: '-05:00',
    coordinates: { latitude: -12.0464, longitude: -77.0428 }
  },

  // Africa
  'Cape Town': {
    city: 'Cape Town',
    country: 'South Africa',
    iataCode: 'CPT',
    cityCode: 'CPT',
    timeZone: '+02:00',
    coordinates: { latitude: -33.9249, longitude: 18.4241 }
  },
  'Johannesburg': {
    city: 'Johannesburg',
    country: 'South Africa',
    iataCode: 'JNB',
    cityCode: 'JNB',
    timeZone: '+02:00',
    coordinates: { latitude: -26.2041, longitude: 28.0473 }
  },
  'Cairo': {
    city: 'Cairo',
    country: 'Egypt',
    iataCode: 'CAI',
    cityCode: 'CAI',
    timeZone: '+02:00',
    coordinates: { latitude: 30.0444, longitude: 31.2357 }
  },
  'Nairobi': {
    city: 'Nairobi',
    country: 'Kenya',
    iataCode: 'NBO',
    cityCode: 'NBO',
    timeZone: '+03:00',
    coordinates: { latitude: -1.2921, longitude: 36.8219 }
  },
  'Barcelona': {
    city: 'Barcelona',
    country: 'Spain',
    iataCode: 'BCN',
    cityCode: 'BCN',
    timeZone: '+01:00',
    coordinates: { latitude: 41.3851, longitude: 2.1734 }
  },
  'San Sebastián': {
    city: 'San Sebastián',
    country: 'Spain',
    iataCode: 'BIO', // Uses Bilbao airport as nearest major airport
    cityCode: 'BIO',
    timeZone: '+01:00',
    coordinates: { latitude: 43.3213, longitude: -1.9850 }
  },
  'Donostia': {
    city: 'San Sebastián',
    country: 'Spain',
    iataCode: 'BIO', // Uses Bilbao airport as nearest major airport
    cityCode: 'BIO',
    timeZone: '+01:00',
    coordinates: { latitude: 43.3213, longitude: -1.9850 }
  },
  'Donostia-San Sebastián': {
    city: 'San Sebastián',
    country: 'Spain',
    iataCode: 'BIO',
    cityCode: 'BIO',
    timeZone: '+01:00',
    coordinates: { latitude: 43.3213, longitude: -1.9850 }
  },
  
  // France  
  'Paris': {
    city: 'Paris',
    country: 'France',
    iataCode: 'PAR', // Standard IATA city code - works best with Amadeus production API
    cityCode: 'PAR',
    timeZone: '+01:00',
    coordinates: { latitude: 48.8566, longitude: 2.3522 }
  },
  'Paris, France': {
    city: 'Paris',
    country: 'France',
    iataCode: 'PAR', // Standard IATA city code - works best with Amadeus production API
    cityCode: 'PAR', 
    timeZone: '+01:00',
    coordinates: { latitude: 48.8566, longitude: 2.3522 }
  }
};

/**
 * Get airport mapping for a city name
 */
export function getAirportMapping(cityName: string): AirportMapping | null {
  if (!cityName) return null;

  // Try exact match first
  if (AIRPORT_MAPPINGS[cityName]) {
    return AIRPORT_MAPPINGS[cityName];
  }

  // Try case-insensitive match
  const lowerCityName = cityName.toLowerCase();
  for (const [key, mapping] of Object.entries(AIRPORT_MAPPINGS)) {
    if (key.toLowerCase() === lowerCityName) {
      return mapping;
    }
  }

  // Try partial match for city name without country
  const cityOnly = cityName.split(',')[0].trim();
  for (const [key, mapping] of Object.entries(AIRPORT_MAPPINGS)) {
    if (key.split(',')[0].trim().toLowerCase() === cityOnly.toLowerCase()) {
      return mapping;
    }
  }

  return null;
}

/**
 * Check if a city name is a known airport code
 */
export function isKnownAirportCode(code: string): boolean {
  const upperCode = code.toUpperCase();
  return Object.values(AIRPORT_MAPPINGS).some(mapping => 
    mapping.iataCode === upperCode || mapping.cityCode === upperCode
  );
}

/**
 * Get city name from airport code
 */
export function getCityFromAirportCode(code: string): string | null {
  const upperCode = code.toUpperCase();
  for (const mapping of Object.values(AIRPORT_MAPPINGS)) {
    if (mapping.iataCode === upperCode || mapping.cityCode === upperCode) {
      return mapping.city;
    }
  }
  return null;
}
