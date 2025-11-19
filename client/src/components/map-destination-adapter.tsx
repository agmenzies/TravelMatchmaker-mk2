import { useMemo } from 'react';
import { GlobalMapVisual } from './global-map-visual';

// City coordinates mapping for major destinations
const CITY_COORDINATES: Record<string, { lat: number; lng: number; country: string }> = {
  // Europe
  'London': { lat: 51.5074, lng: -0.1278, country: 'United Kingdom' },
  'Paris': { lat: 48.8566, lng: 2.3522, country: 'France' },
  'Amsterdam': { lat: 52.3676, lng: 4.9041, country: 'Netherlands' },
  'Berlin': { lat: 52.5200, lng: 13.4050, country: 'Germany' },
  'Rome': { lat: 41.9028, lng: 12.4964, country: 'Italy' },
  'Barcelona': { lat: 41.3851, lng: 2.1734, country: 'Spain' },
  'Madrid': { lat: 40.4168, lng: -3.7038, country: 'Spain' },
  'Vienna': { lat: 48.2082, lng: 16.3738, country: 'Austria' },
  'Prague': { lat: 50.0755, lng: 14.4378, country: 'Czech Republic' },
  'Budapest': { lat: 47.4979, lng: 19.0402, country: 'Hungary' },
  'Warsaw': { lat: 52.2297, lng: 21.0122, country: 'Poland' },
  'Stockholm': { lat: 59.3293, lng: 18.0686, country: 'Sweden' },
  'Copenhagen': { lat: 55.6761, lng: 12.5683, country: 'Denmark' },
  'Oslo': { lat: 59.9139, lng: 10.7522, country: 'Norway' },
  'Helsinki': { lat: 60.1699, lng: 24.9384, country: 'Finland' },
  'Brussels': { lat: 50.8503, lng: 4.3517, country: 'Belgium' },
  'Zurich': { lat: 47.3769, lng: 8.5417, country: 'Switzerland' },
  'Dublin': { lat: 53.3498, lng: -6.2603, country: 'Ireland' },
  'Edinburgh': { lat: 55.9533, lng: -3.1883, country: 'United Kingdom' },
  'Manchester': { lat: 53.4808, lng: -2.2426, country: 'United Kingdom' },
  'Glasgow': { lat: 55.8642, lng: -4.2518, country: 'United Kingdom' },
  'Birmingham': { lat: 52.4862, lng: -1.8904, country: 'United Kingdom' },
  'Newcastle': { lat: 54.9783, lng: -1.6178, country: 'United Kingdom' },
  'Bristol': { lat: 51.4545, lng: -2.5879, country: 'United Kingdom' },
  'Cardiff': { lat: 51.4816, lng: -3.1791, country: 'United Kingdom' },
  'Belfast': { lat: 54.5973, lng: -5.9301, country: 'United Kingdom' },
  'Liverpool': { lat: 53.4084, lng: -2.9916, country: 'United Kingdom' },
  'Leeds': { lat: 53.8008, lng: -1.5491, country: 'United Kingdom' },

  // North America
  'New York': { lat: 40.7128, lng: -74.0060, country: 'United States' },
  'Los Angeles': { lat: 34.0522, lng: -118.2437, country: 'United States' },
  'Chicago': { lat: 41.8781, lng: -87.6298, country: 'United States' },
  'Miami': { lat: 25.7617, lng: -80.1918, country: 'United States' },
  'Toronto': { lat: 43.6532, lng: -79.3832, country: 'Canada' },
  'Vancouver': { lat: 49.2827, lng: -123.1207, country: 'Canada' },
  'Montreal': { lat: 45.5017, lng: -73.5673, country: 'Canada' },

  // Asia-Pacific
  'Tokyo': { lat: 35.6762, lng: 139.6503, country: 'Japan' },
  'Singapore': { lat: 1.3521, lng: 103.8198, country: 'Singapore' },
  'Hong Kong': { lat: 22.3193, lng: 114.1694, country: 'Hong Kong' },
  'Bangkok': { lat: 13.7563, lng: 100.5018, country: 'Thailand' },
  'Seoul': { lat: 37.5665, lng: 126.9780, country: 'South Korea' },
  'Beijing': { lat: 39.9042, lng: 116.4074, country: 'China' },
  'Shanghai': { lat: 31.2304, lng: 121.4737, country: 'China' },
  'Sydney': { lat: -33.8688, lng: 151.2093, country: 'Australia' },
  'Melbourne': { lat: -37.8136, lng: 144.9631, country: 'Australia' },
  'Mumbai': { lat: 19.0760, lng: 72.8777, country: 'India' },
  'Delhi': { lat: 28.7041, lng: 77.1025, country: 'India' },

  // Middle East & Africa
  'Dubai': { lat: 25.2048, lng: 55.2708, country: 'United Arab Emirates' },
  'Doha': { lat: 25.2854, lng: 51.5310, country: 'Qatar' },
  'Istanbul': { lat: 41.0082, lng: 28.9784, country: 'Turkey' },
  'Cairo': { lat: 30.0444, lng: 31.2357, country: 'Egypt' },
  'Johannesburg': { lat: -26.2041, lng: 28.0473, country: 'South Africa' },
  'Cape Town': { lat: -33.9249, lng: 18.4241, country: 'South Africa' },

  // South America
  'São Paulo': { lat: -23.5505, lng: -46.6333, country: 'Brazil' },
  'Rio de Janeiro': { lat: -22.9068, lng: -43.1729, country: 'Brazil' },
  'Buenos Aires': { lat: -34.6118, lng: -58.3960, country: 'Argentina' },
  'Lima': { lat: -12.0464, lng: -77.0428, country: 'Peru' },
  'Bogotá': { lat: 4.7110, lng: -74.0721, country: 'Colombia' },
  'Santiago': { lat: -33.4489, lng: -70.6693, country: 'Chile' }
};

interface DestinationResult {
  city: {
    id: number;
    name: string;
    country: string;
    code?: string;
  };
  flights: Array<{
    from: string;
    price: number;
    duration: string;
    airline?: string;
    currency?: string;
  }>;
}

interface DepartureCityData {
  city: string;
  adults: number;
  children: number;
}

interface MapDestinationAdapterProps {
  departureCities: DepartureCityData[];
  destinations: DestinationResult[];
  onDestinationClick?: (destination: any) => void;
  onDestinationHover?: (destination: any) => void;
  className?: string;
}

function extractCityName(cityString: string): string {
  // Handle formats like "London, UK (LHR, LGW)" or "New York, United States (JFK, LGA)"
  return cityString.split(',')[0].trim();
}

function getCityCode(cityName: string): string {
  // Generate a simple 3-letter code from city name
  return cityName.replace(/\s+/g, '').substring(0, 3).toUpperCase();
}

function formatDuration(duration: string): string {
  // Handle various duration formats and return consistent format
  if (!duration) return 'N/A';
  
  // If already in "Xh Ym" format, return as is
  if (duration.includes('h') && duration.includes('m')) {
    return duration;
  }
  
  // Handle numeric minutes
  const numericMatch = duration.match(/(\d+)/);
  if (numericMatch) {
    const minutes = parseInt(numericMatch[1]);
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }
  
  return duration;
}

export function MapDestinationAdapter({
  departureCities,
  destinations,
  onDestinationClick,
  onDestinationHover,
  className
}: MapDestinationAdapterProps) {
  
  const { origins, mappedDestinations } = useMemo(() => {
    // Process origin cities
    const origins = departureCities.map(depCity => {
      const cityName = extractCityName(depCity.city);
      const coords = CITY_COORDINATES[cityName];
      
      return {
        city: cityName,
        lat: coords?.lat || 0,
        lng: coords?.lng || 0,
        code: getCityCode(cityName)
      };
    }).filter(origin => origin.lat !== 0 && origin.lng !== 0);

    // Process destination cities
    const mappedDestinations = destinations.map(dest => {
      const cityName = dest.city.name;
      const coords = CITY_COORDINATES[cityName];
      
      if (!coords) {
        console.warn(`No coordinates found for city: ${cityName}`);
        return null;
      }

      // Calculate price range and average duration
      const prices = dest.flights.map(f => f.price).filter(p => p > 0);
      const durations = dest.flights.map(f => formatDuration(f.duration)).filter(d => d !== 'N/A');
      
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
      
      // Get currency from first flight
      const currency = dest.flights[0]?.currency || '$';
      
      // Calculate average duration (simplified)
      const avgDuration = durations.length > 0 ? durations[0] : 'N/A';

      // Map flights with origin coordinates
      const flightConnections = dest.flights.map(flight => {
        const originCityName = extractCityName(flight.from);
        const originCoords = CITY_COORDINATES[originCityName];
        
        return {
          from: {
            city: originCityName,
            lat: originCoords?.lat || 0,
            lng: originCoords?.lng || 0,
            code: getCityCode(originCityName)
          },
          to: {
            city: cityName,
            lat: coords.lat,
            lng: coords.lng,
            code: dest.city.code || getCityCode(cityName)
          },
          price: flight.price,
          duration: formatDuration(flight.duration),
          airline: flight.airline || 'Unknown',
          currency: flight.currency || currency
        };
      }).filter(conn => conn.from.lat !== 0 && conn.from.lng !== 0);

      return {
        city: cityName,
        country: coords.country,
        lat: coords.lat,
        lng: coords.lng,
        code: dest.city.code || getCityCode(cityName),
        flights: flightConnections,
        minPrice,
        maxPrice,
        currency,
        avgDuration
      };
    }).filter((dest): dest is NonNullable<typeof dest> => dest !== null);

    return { origins, mappedDestinations };
  }, [departureCities, destinations]);

  if (origins.length === 0 || mappedDestinations.length === 0) {
    return (
      <div className={`${className} flex items-center justify-center bg-gray-100 rounded-lg`}>
        <div className="text-center p-8">
          <h3 className="text-lg font-semibold text-gray-600 mb-2">Map View Unavailable</h3>
          <p className="text-sm text-gray-500">
            {origins.length === 0 ? 'Unable to locate origin cities' : 'No destination coordinates available'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <GlobalMapVisual
      origins={origins}
      destinations={mappedDestinations}
      onDestinationClick={onDestinationClick}
      onDestinationHover={onDestinationHover}
      className={className}
    />
  );
}