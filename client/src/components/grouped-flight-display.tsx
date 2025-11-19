import { Badge } from '@/components/ui/badge';
import { Plane, Clock } from 'lucide-react';
import { getCurrencySymbolFromCache } from '@/hooks/use-currency';

interface FlightDetail {
  departure: string | { city: string };
  price?: { amount: number; currency: string };
  pricing?: { amount: number; currency: string };
  duration: string | number;
  departureTime?: string;
  arrivalTime?: string;
  airline?: string;
  from?: string;
}

interface GroupedFlightDisplayProps {
  flights: FlightDetail[];
  currencyData?: any;
  onBookFlight?: (departureCity: string) => void;
}

// Helper function to format flight duration
function formatFlightDuration(duration: string | number): string {
  if (typeof duration === 'number') {
    const hours = Math.floor(duration / 60);
    const minutes = duration % 60;
    return `${hours}h ${minutes}m`;
  }

  if (typeof duration === 'string') {
    if (duration.includes('h') && duration.includes('m')) {
      return duration; // Already formatted
    }

    if (duration.startsWith('PT')) {
      const hoursMatch = duration.match(/(\d+)H/);
      const minutesMatch = duration.match(/(\d+)M/);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
      const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
      return `${hours}h ${minutes}m`;
    }

    const totalMinutes = parseInt(duration);
    if (!isNaN(totalMinutes)) {
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return `${hours}h ${minutes}m`;
    }
  }

  return duration?.toString() || 'N/A';
}

// Helper function to format departure and arrival times with day suffixes
function formatFlightTimes(departureTime: string, arrivalTime: string, duration: string | number): { departure: string; arrival: string } {
  const departureDate = new Date(departureTime);
  const arrivalDate = new Date(arrivalTime);

  const departureHours = String(departureDate.getHours()).padStart(2, '0');
  const departureMinutes = String(departureDate.getMinutes()).padStart(2, '0');
  const departureFormatted = `${departureHours}:${departureMinutes}`;

  const arrivalHours = String(arrivalDate.getHours()).padStart(2, '0');
  const arrivalMinutes = String(arrivalDate.getMinutes()).padStart(2, '0');

  let arrivalFormatted = `${arrivalHours}:${arrivalMinutes}`;

  // Calculate duration in minutes
  let durationMinutes = 0;
  if (typeof duration === 'number') {
    durationMinutes = duration;
  } else if (typeof duration === 'string') {
    if (duration.startsWith('PT')) {
      const hoursMatch = duration.match(/(\d+)H/);
      const minutesMatch = duration.match(/(\d+)M/);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
      const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
      durationMinutes = hours * 60 + minutes;
    } else {
      const totalMinutes = parseInt(duration);
      if (!isNaN(totalMinutes)) {
        durationMinutes = totalMinutes;
      }
    }
  }

  const departureTimeInMinutes = departureDate.getHours() * 60 + departureDate.getMinutes();
  const arrivalTimeInMinutes = arrivalDate.getHours() * 60 + arrivalDate.getMinutes();

  let daySuffix = '';
  if (arrivalTimeInMinutes >= departureTimeInMinutes) {
    // Check if the difference is more than 24 hours, which would mean Day + 2 or more
    if ((arrivalTimeInMinutes - departureTimeInMinutes) > (24 * 60 - 1)) { // Check if difference spans more than a day
      daySuffix = `Day +${Math.floor((arrivalTimeInMinutes - departureTimeInMinutes) / (24 * 60)) + 1}`;
    } else {
      daySuffix = 'Same Day';
    }
  } else {
    // Arrival time is earlier than departure time, indicating next day
    // Check if the difference is more than 24 hours for Day + 2 etc.
    if ((24 * 60 - departureTimeInMinutes + arrivalTimeInMinutes) > (24 * 60 - 1)) {
      daySuffix = `Day +${Math.floor((24 * 60 - departureTimeInMinutes + arrivalTimeInMinutes) / (24 * 60)) + 1}`;
    } else {
      daySuffix = 'Day +1';
    }
  }

  arrivalFormatted += ` ${daySuffix}`;

  return { departure: departureFormatted, arrival: arrivalFormatted };
}


// Get currency symbol for a departure city
function getCurrencySymbolForCity(cityName: string, currencyData?: any): string {
  if (currencyData?.currencies) {
    const cleanCityName = cityName.split(',')[0].trim();
    const currencyInfo = currencyData.currencies[cleanCityName];
    if (currencyInfo?.symbol) {
      return currencyInfo.symbol;
    }
  }

  // Fallback currency mapping with more comprehensive coverage
  const cityToCurrency: { [key: string]: string } = {
    // UK cities
    'Edinburgh': '£', 'London': '£', 'Manchester': '£', 'Birmingham': '£',
    'Glasgow': '£', 'Bristol': '£', 'Newcastle': '£', 'Belfast': '£',
    'Liverpool': '£', 'Cardiff': '£', 'Leeds': '£',
    // Nordic cities
    'Stockholm': 'kr', 'Oslo': 'kr', 'Copenhagen': 'kr', 'Helsinki': '€',
    // US cities
    'New York': '$', 'Los Angeles': '$', 'Chicago': '$', 'Miami': '$',
    'San Francisco': '$', 'Boston': '$', 'Washington': '$',
    // Eurozone cities
    'Paris': '€', 'Berlin': '€', 'Rome': '€', 'Madrid': '€',
    'Amsterdam': '€', 'Barcelona': '€', 'Munich': '€', 'Vienna': '€',
    'Brussels': '€', 'Dublin': '€', 'Lisbon': '€',
    // Other currencies
    'Zurich': 'CHF', 'Prague': 'Kč', 'Warsaw': 'zł', 'Budapest': 'Ft',
    'Tokyo': '¥', 'Singapore': 'S$', 'Hong Kong': 'HK$', 'Sydney': 'A$'
  };

  const cleanCityName = cityName.split(',')[0].trim();
  return cityToCurrency[cleanCityName] || '$';
}

export function GroupedFlightDisplay({ flights, currencyData, onBookFlight }: GroupedFlightDisplayProps) {
  // Group flights by departure city
  const flightsByCity = flights.reduce((acc, flight) => {
    const departureCity = flight.from ||
                         (typeof flight.departure === 'string' ? flight.departure : flight.departure?.city) ||
                         'Unknown';
    const cleanCity = departureCity.split(',')[0].trim();

    if (!acc[cleanCity]) {
      acc[cleanCity] = [];
    }
    acc[cleanCity].push(flight);
    return acc;
  }, {} as { [city: string]: FlightDetail[] });

  return (
    <div className="space-y-4">
      {Object.entries(flightsByCity).map(([city, cityFlights]) => {
        const currencySymbol = getCurrencySymbolForCity(city, currencyData);

        return (
          <div key={city} className="border border-gray-200 rounded-lg p-4 bg-gray-50/50">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Plane className="w-4 h-4 text-blue-600" />
                <span className="font-semibold text-gray-900">From {city}</span>
                <Badge variant="outline" className="text-xs">
                  {cityFlights.length} flight{cityFlights.length > 1 ? 's' : ''}
                </Badge>
              </div>
              <button
                onClick={() => onBookFlight?.(city)}
                className="px-3 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
              >
                Book Flight
              </button>
            </div>

            <div className="grid gap-2">
              {cityFlights.map((flight, index) => {
                const price = flight.price?.amount || flight.pricing?.amount;
                const duration = formatFlightDuration(flight.duration);

                return (
                  <div key={index} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <Clock className="w-3 h-3 text-gray-500" />
                      <span className="text-gray-700">{duration}</span>
                      {flight.airline && (
                        <span className="text-gray-500">• {flight.airline}</span>
                      )}
                    </div>
                    {flight.departureTime && flight.arrivalTime && (
                      <div className="text-xs text-gray-600">
                        {(() => {
                          const times = formatFlightTimes(flight.departureTime, flight.arrivalTime, flight.duration);
                          return `${times.departure} → ${times.arrival}`;
                        })()}
                      </div>
                    )}
                    {price && (
                      <span className="font-semibold text-green-700">
                        {currencySymbol}{Math.round(price)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}