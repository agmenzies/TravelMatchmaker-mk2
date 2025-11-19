import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plane, Clock, ExternalLink, ChevronDown, ChevronUp, MapPin } from 'lucide-react';
import { useBatchCurrency, getCurrencySymbolFromCache } from '@/hooks/use-currency';
import { GroupedFlightDisplay } from './grouped-flight-display';

interface FlightDetail {
  departure: string | { city: string };
  price?: { amount: number; currency: string };
  pricing?: { amount: number; currency: string };
  duration: string | number;
  departureTime?: string;
  arrivalTime?: string;
  airline?: string;
}

interface DestinationFlight {
  flights: FlightDetail[];
}

interface CurrencyAwareDestinationCardProps {
  destination: {
    city: string | { name: string; country?: string; imageUrl?: string };
    country?: string;
    flights?: DestinationFlight[];
    imageUrl?: string;
    [key: string]: any;
  };
  onBookingRedirect?: (destination: any) => void;
  onViewDetails?: (destination: any) => void;
  searchData?: any;
}

// Helper function to format flight duration
function formatFlightDuration(duration: string | number): string {
  if (typeof duration === 'number') {
    const hours = Math.floor(duration / 60);
    const minutes = duration % 60;
    return `${hours}h ${minutes}m`;
  }

  if (typeof duration === 'string') {
    // Handle various formats: "2h 30m", "150", "2.5", "PT2H30M"
    if (duration.includes('h') && duration.includes('m')) {
      return duration; // Already formatted
    }

    // Handle ISO 8601 duration format (PT2H30M)
    if (duration.startsWith('PT')) {
      const hoursMatch = duration.match(/(\d+)H/);
      const minutesMatch = duration.match(/(\d+)M/);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
      const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
      return `${hours}h ${minutes}m`;
    }

    // Handle numeric string (assume minutes)
    const totalMinutes = parseInt(duration);
    if (!isNaN(totalMinutes)) {
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return `${hours}h ${minutes}m`;
    }
  }

  return duration?.toString() || 'N/A';
}

export function CurrencyAwareDestinationCard({
  destination,
  onBookingRedirect,
  onViewDetails,
  searchData
}: CurrencyAwareDestinationCardProps) {
  const [showAllFlights, setShowAllFlights] = useState(false);
  
  // Get all departure cities for currency lookup
  const departureCities = searchData?.departureCities?.map((city: any) => 
    typeof city === 'string' ? city : city.city
  ) || [];
  
  // Fetch currencies for all departure cities
  const { data: currencyData, isLoading: currencyLoading } = useBatchCurrency(departureCities);
  
  // Create currency mapping helper
  const getCurrencyForFlight = (flight: any) => {
    const departureCity = flight.from || flight.departure?.city || 'Unknown';
    const cleanCity = departureCity.split(',')[0].trim();
    return currencyData?.[cleanCity]?.symbol || flight.currency || '$';
  };

  // Handle different flight data structures
  const flights = destination.flights || [];
  const displayFlights = showAllFlights ? flights : flights.slice(0, 3);
  


  // Generate Trip.com booking URL
  const generateBookingUrl = (departureCity: string) => {
    const cleanDeparture = departureCity.split(',')[0].trim();
      const destinationName = typeof destination.city === 'string' ? destination.city : (destination.city as any)?.name || 'Unknown';
    const cleanDestination = destinationName.split(',')[0].trim();
    
    const departureCityCode = getCityCode(cleanDeparture);
    const destinationCityCode = getCityCode(cleanDestination);
    
    const departureDate = searchData?.departureDate ? 
      new Date(searchData.departureDate).toISOString().split('T')[0] : 
      new Date().toISOString().split('T')[0];
    
    return `https://www.trip.com/flights/${cleanDeparture}-to-${cleanDestination}/tickets-${departureCityCode}-${destinationCityCode}?flighttype=S&dcity=${departureCityCode}&acity=${destinationCityCode}&ddate=${departureDate}&nonstoponly=y&Allianceid=6734379&SID=235754828&trip_sub1=&trip_sub3=D4460472`;
  };

  // Simple city code mapping for Trip.com URLs
  const getCityCode = (cityName: string): string => {
    const codes: { [key: string]: string } = {
      'London': 'LON', 'Edinburgh': 'EDI', 'Manchester': 'MAN', 'Birmingham': 'BHX',
      'Glasgow': 'GLA', 'Bristol': 'BRS', 'Newcastle': 'NCL', 'Belfast': 'BFS',
      'Liverpool': 'LPL', 'Cardiff': 'CWL', 'Leeds': 'LBA', 'New York': 'NYC',
      'Los Angeles': 'LAX', 'Chicago': 'CHI', 'Miami': 'MIA', 'San Francisco': 'SFO',
      'Boston': 'BOS', 'Washington': 'WAS', 'Paris': 'PAR', 'Berlin': 'BER',
      'Rome': 'ROM', 'Madrid': 'MAD', 'Amsterdam': 'AMS', 'Barcelona': 'BCN',
      'Munich': 'MUC', 'Vienna': 'VIE', 'Tokyo': 'TYO', 'Singapore': 'SIN',
      'Hong Kong': 'HKG', 'Sydney': 'SYD', 'Melbourne': 'MEL', 'Dubai': 'DXB'
    };
    return codes[cityName] || cityName.substring(0, 3).toUpperCase();
  };

  const handleBookNow = () => {
    if (flights.length > 0) {
      const firstFlight = flights[0] as any;
      const departureCity = firstFlight.from || firstFlight.departure || '';
      const bookingUrl = generateBookingUrl(departureCity);
      
      if (onBookingRedirect) {
        onBookingRedirect({ ...destination, bookingUrl });
      } else {
        window.open(bookingUrl, '_blank');
      }
    }
  };

  return (
    <Card className="relative overflow-hidden bg-white/95 backdrop-blur-sm border border-gray-200/50 shadow-md hover:shadow-xl transition-all duration-300 group">
      {/* Hero Image */}
      {(destination.imageUrl || (typeof destination.city === 'object' && destination.city?.imageUrl)) && (
        <div className="relative h-56 overflow-hidden bg-gray-200 animate-pulse">
          <img 
            src={`/api/hero-image?city=${encodeURIComponent(
              typeof destination.city === 'string' ? destination.city : (destination.city as any)?.name || ''
            )}&country=${encodeURIComponent(
              (destination.country || (typeof destination.city === 'object' && (destination.city as any)?.country)) || ''
            )}`}
            alt={typeof destination.city === 'string' ? destination.city : (destination.city as any)?.name || 'Destination'}
            className="w-full h-full object-cover transition-all duration-300 group-hover:scale-105"
            loading="lazy"
            decoding="async"
            onLoad={(e) => {
              e.currentTarget.parentElement?.classList.remove('animate-pulse');
            }}
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              const parent = e.currentTarget.parentElement;
              if (parent) {
                parent.classList.remove('animate-pulse');
                parent.classList.add('bg-gradient-to-br', 'from-blue-500', 'to-purple-600');
                // Add a fallback text overlay
                const fallbackDiv = document.createElement('div');
                fallbackDiv.className = 'absolute inset-0 flex items-center justify-center text-white text-xl font-bold';
                fallbackDiv.textContent = typeof destination.city === 'string' ? destination.city : (destination.city as any)?.name || 'Destination';
                parent.appendChild(fallbackDiv);
              }
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          
          {/* City name overlay with enhanced styling */}
          <div className="absolute bottom-4 left-4 text-white">
            <h3 className="text-2xl font-bold drop-shadow-lg mb-1">
              {typeof destination.city === 'string' ? destination.city : (destination.city as any)?.name || 'Unknown City'}
            </h3>
            {(destination.country || (typeof destination.city === 'object' && (destination.city as any)?.country)) && (
              <div className="flex items-center gap-1">
                <MapPin className="h-4 w-4 text-white/80" />
                <p className="text-sm text-white/90 drop-shadow-md">
                  {destination.country || (typeof destination.city === 'object' ? (destination.city as any)?.country : '') || 'Unknown Country'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Only show header if no image */}
      {!(destination.imageUrl || (typeof destination.city === 'object' && destination.city?.imageUrl)) && (
        <CardHeader className="pb-3">
          <CardTitle className="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors">
            {typeof destination.city === 'string' ? destination.city : (destination.city as any)?.name || 'Unknown City'}
          </CardTitle>
          {(destination.country || (typeof destination.city === 'object' && (destination.city as any)?.country)) && (
            <p className="text-sm text-gray-600">
              {destination.country || (typeof destination.city === 'object' ? (destination.city as any)?.country : '') || 'Unknown Country'}
            </p>
          )}
        </CardHeader>
      )}

      <CardContent className="p-6 space-y-4">
        {/* Flight Summary and Options Header */}
        {flights.length > 0 && (
          <div className="space-y-3">
            {/* Quick Summary */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3 border border-blue-200/30">
              <div className="flex items-center justify-between">
                {/* <div className="flex items-center gap-2">
                  <Plane className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-semibold text-gray-800">
                    Flights from {flights.length === 1 ? '1 city' : `${flights.length} cities`}
                  </span>
                </div>*/}
                <div className="text-right">
                  {flights.length > 0 && (
                    <div className="text-xs font-medium text-green-600">
                      Starting from {currencyData?.currencies ? 
                        getCurrencySymbolFromCache(currencyData.currencies, (flights[0] as any).from || '', '$') : '$'}{Math.min(...flights.map(f => (f as any).price || 0))}
                    </div>
                  )}
                </div>
              </div>
              {currencyLoading && (
                <div className="text-center mt-1">
                  <Badge variant="outline" className="text-xs animate-pulse">Loading currency data...</Badge>
                </div>
              )}
            </div>

            {/* Grouped Flight Display for Better Screen Real Estate */}
            <GroupedFlightDisplay 
              flights={displayFlights}
              currencyData={currencyData}
              onBookFlight={(city) => {
                const bookingUrl = generateBookingUrl(city);
                window.open(bookingUrl, '_blank');
              }}
            />
            
            {/* Show More/Less Button */}
            {flights.length > 3 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAllFlights(!showAllFlights)}
                className="w-full mt-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
              >
                {showAllFlights ? (
                  <>
                    <ChevronUp className="h-4 w-4 mr-1" />
                    Show Less
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-4 w-4 mr-1" />
                    Show {flights.length - 3} More Options
                  </>
                )}
              </Button>
            )}
          </div>
        )}

        {/* Enhanced Action Buttons */}
        <div className="flex gap-2 pt-4 border-t border-gray-200">
          <Button 
            className="flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white shadow-md hover:shadow-lg transition-all duration-200"
            onClick={handleBookNow}
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            Book Flight
          </Button>
          {onViewDetails && (
            <Button 
              variant="outline" 
              className="border-blue-300 text-blue-700 hover:bg-blue-50 hover:border-blue-400 transition-all duration-200"
              onClick={() => onViewDetails(destination)}
            >
              Full Details
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}