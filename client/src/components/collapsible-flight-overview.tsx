import { useState, useEffect } from 'react';
import { ChevronDown, ChevronUp, Clock, Plane, MapPin, DollarSign } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getCurrency } from '@/lib/utils';
import { formatFlightTimes } from '@/lib/time-utils';

interface FlightOverviewProps {
  destination: any;
  searchData?: any;
  className?: string;
}

export function CollapsibleFlightOverview({
  destination,
  searchData,
  className = ""
}: FlightOverviewProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  // Auto-collapse after 7 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExpanded(false);
    }, 7000);

    return () => clearTimeout(timer);
  }, []);

  if (!destination?.flights || destination.flights.length === 0) {
    return null;
  }

  // Group flights by departure city
  const flightsByCity = destination.flights.reduce((acc: any, flight: any) => {
    const departureCity = flight.from || 'Unknown';
    if (!acc[departureCity]) {
      acc[departureCity] = [];
    }
    acc[departureCity].push(flight);
    return acc;
  }, {});

  // Calculate overview stats
  const allStartingPoints = Object.keys(flightsByCity);
  const allPrices = destination.flights.map((f: any) => f.price).filter((p: any) => p > 0);
  const lowestPrice = allPrices.length > 0 ? Math.min(...allPrices) : 0;

  const parseDuration = (duration: string) => {
    const match = duration.match(/(\d+)h?\s*(\d+)?m?/);
    if (match) {
      const hours = parseInt(match[1]) || 0;
      const minutes = parseInt(match[2]) || 0;
      return hours * 60 + minutes;
    }
    return 999;
  };

  // Find shortest flight
  const shortestFlight = destination.flights.length > 0 
    ? destination.flights.reduce((shortest: any, current: any) => {
        const currentMinutes = parseDuration(current.duration);
        const shortestMinutes = parseDuration(shortest.duration);
        return currentMinutes < shortestMinutes ? current : shortest;
      }, destination.flights[0]) // Provide initial value
    : null;

  const formatDuration = (duration: string) => {
    const match = duration.match(/(\d+)h?\s*(\d+)?m?/);
    if (match) {
      const hours = parseInt(match[1]) || 0;
      const minutes = parseInt(match[2]) || 0;
      if (hours === 0) return `${minutes}m`;
      if (minutes === 0) return `${hours}h`;
      return `${hours}h ${minutes}m`;
    }
    return duration;
  };

  const getCurrencyForCity = (cityName: string) => {
    return getCurrency(cityName);
  };

  const directFlightsCount = destination.flights.filter((f: any) => f.stops === 0 || f.direct).length;

  return (
    <Card className={`bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200 ${className}`}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-blue-50/50 transition-colors pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Plane className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Flight Overview</h3>
                  <p className="text-sm text-gray-600">
                    {allStartingPoints.length} departure cities • {directFlightsCount} direct flights
                  </p>
                </div>
              </div>
              {isExpanded ? (
                <ChevronUp className="w-5 h-5 text-gray-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-500" />
              )}
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="pt-0">
            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {/* Best Price */}
              <div className="bg-white rounded-lg p-4 border border-blue-100">
                <div className="flex items-center gap-2 mb-2">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  <span className="text-sm font-medium text-gray-700">Best Price</span>
                </div>
                <div className="text-2xl font-bold text-green-600">
                  {shortestFlight ? getCurrencyForCity(shortestFlight.from) : '$'}{lowestPrice}
                </div>
                <div className="text-xs text-gray-500">per person</div>
              </div>

              {/* Shortest Flight */}
              <div className="bg-white rounded-lg p-4 border border-blue-100">
                <div className="flex items-center gap-2 mb-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-gray-700">Shortest Time</span>
                </div>
                <div className="text-2xl font-bold text-blue-600">
                  {shortestFlight ? formatDuration(shortestFlight.duration) : 'N/A'}
                </div>
                <div className="text-xs text-gray-500">
                  {shortestFlight ? `from ${shortestFlight.from}` : 'No data'}
                </div>
              </div>

              {/* Direct Flights */}
              <div className="bg-white rounded-lg p-4 border border-blue-100">
                <div className="flex items-center gap-2 mb-2">
                  <MapPin className="w-4 h-4 text-purple-600" />
                  <span className="text-sm font-medium text-gray-700">Direct Flights</span>
                </div>
                <div className="text-2xl font-bold text-purple-600">
                  {directFlightsCount}
                </div>
                <div className="text-xs text-gray-500">
                  of {destination.flights.length} total
                </div>
              </div>
            </div>

            {/* Currency-Specific Pricing by Starting Point */}
            <div className="bg-white rounded-lg p-4 border border-blue-100">
              <h4 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                <DollarSign className="w-4 h-4 mr-2 text-blue-600" />
                Prices by Starting Point
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {allStartingPoints.map((city) => {
                  const cityFlights = flightsByCity[city];
                  const cheapestFlight = cityFlights.reduce((cheapest: any, current: any) =>
                    current.price < cheapest.price ? current : cheapest
                  );
                  const currency = getCurrencyForCity(city);

                  return (
                    <div key={city} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex-1">
                        <div className="font-medium text-gray-900 text-sm">{city.split(',')[0]}</div>
                        <div className="text-xs text-gray-500">
                          {formatDuration(cheapestFlight.duration)}
                          {cheapestFlight.direct && (
                            <Badge variant="secondary" className="ml-1 text-xs">Direct</Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-blue-600">
                          {currency}{cheapestFlight.price}
                        </div>
                        <div className="text-xs text-gray-500">
                          {cityFlights.length} option{cityFlights.length > 1 ? 's' : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}