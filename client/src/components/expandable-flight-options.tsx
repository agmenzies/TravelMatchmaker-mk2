import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  ChevronDown, 
  ChevronUp, 
  Plane, 
  Clock, 
  MapPin, 
  DollarSign,
  Users,
  Calendar,
  ArrowRight
} from "lucide-react";
import { getCurrency } from "@/lib/utils";
import { formatFlightDuration } from "@/lib/flight-utils";
import { validateFlightData, autoCorrectFlightData } from "@/lib/flight-data-validator";

interface FlightOption {
  from: string;
  to: string;
  price: string;
  duration: string;
  airline?: string;
  departureTime?: string;
  arrivalTime?: string;
  aircraft?: string;
  stops?: number;
  currency?: string;
}

interface ExpandableFlightOptionsProps {
  destination: {
    city: {
      name: string;
      country: string;
    };
    flights: FlightOption[];
  };
  searchData?: {
    departureDate?: string;
    returnDate?: string;
    departureCities?: any[];
  };
  className?: string;
}

export function ExpandableFlightOptions({ 
  destination, 
  searchData, 
  className = "" 
}: ExpandableFlightOptionsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedFlights, setExpandedFlights] = useState<Set<number>>(new Set());

  // Debug logging
  console.log('ExpandableFlightOptions props:', { destination, searchData });

  // Debug logging
  console.log('ExpandableFlightOptions props:', { destination, searchData });

  const toggleFlightExpansion = (flightIndex: number) => {
    const newExpanded = new Set(expandedFlights);
    if (newExpanded.has(flightIndex)) {
      newExpanded.delete(flightIndex);
    } else {
      newExpanded.add(flightIndex);
    }
    setExpandedFlights(newExpanded);
  };

  const getFlightCurrency = (flight: FlightOption) => {
    if (flight.currency) return flight.currency;
    
    // Extract currency from price string if it contains symbol
    const priceMatch = flight.price.match(/^([£$€¥₹])/);
    if (priceMatch) return priceMatch[1];
    
    // Fallback to country-based currency
    return getCurrency(flight.from.split(',')[1]?.trim() || flight.from);
  };

  const formatPrice = (flight: FlightOption) => {
    const currency = getFlightCurrency(flight);
    const numericPrice = flight.price.replace(/[^\d.]/g, '');
    return `${currency}${numericPrice}`;
  };

  const formatDuration = (duration: string) => {
    return formatFlightDuration(duration);
  };

  const validateAndCorrectFlight = (flight: FlightOption) => {
    const validation = validateFlightData(flight);
    if (validation.issues.length > 0) {
      console.warn('Flight data validation issues:', validation.issues);
    }
    return validation.correctedData || flight;
  };

  const getAirportCode = (cityString: string) => {
    // Extract airport code from city string like "London, UK (LHR, LGW)"
    const match = cityString.match(/\(([^)]+)\)/);
    if (match) {
      const codes = match[1].split(', ');
      return codes[0]; // Return first/main airport code
    }
    return cityString.split(',')[0].trim();
  };

  if (!destination || !destination.flights || destination.flights.length === 0) {
    return (
      <Card className={`bg-gray-50 border-gray-200 ${className}`}>
        <CardContent className="p-6 text-center">
          <Plane className="w-8 h-8 mx-auto mb-3 text-gray-400" />
          <p className="text-gray-600">No flights available for this destination</p>
          <p className="text-xs text-gray-500 mt-2">Debug: {JSON.stringify(destination, null, 2)}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`bg-white border-gray-200 ${className}`}>
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Plane className="w-5 h-5 text-blue-600" />
                Flights to {destination.city.name}
                <Badge variant="secondary" className="ml-2">
                  {destination.flights.length} {destination.flights.length === 1 ? 'flight' : 'flights'}
                </Badge>
              </CardTitle>
              {isExpanded ? (
                <ChevronUp className="w-5 h-5 text-gray-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-500" />
              )}
            </div>
            <p className="text-sm text-gray-600 text-left">
              Click to {isExpanded ? 'hide' : 'view'} detailed flight information from each departure city
            </p>
          </CardHeader>
        </CollapsibleTrigger>
        
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="space-y-4">
              {destination.flights.map((flight, index) => {
                const correctedFlight = validateAndCorrectFlight(flight);
                return (
                  <div key={index} className="border border-gray-200 rounded-lg overflow-hidden">
                    <div className="p-4 bg-white">
                      {/* Enhanced Header with Airline and Price */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                            <Plane className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <div className="font-bold text-gray-900 text-lg">
                              {correctedFlight.airline || 'Airline TBD'}
                            </div>
                            <div className="text-sm text-gray-500">
                              {getAirportCode(flight.from)} → {getAirportCode(destination.city.name)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-green-600">
                            {formatPrice(correctedFlight)}
                          </div>
                          <div className="text-xs text-gray-500">per person</div>
                        </div>
                      </div>

                      {/* Prominent Flight Duration */}
                      <div className="text-center mb-3">
                        <div className="flex items-center justify-center gap-2 text-blue-600">
                          <div className="w-8 h-px bg-blue-300"></div>
                          <Clock className="w-5 h-5" />
                          <div className="w-8 h-px bg-blue-300"></div>
                        </div>
                        <div className="text-lg font-bold text-blue-600 mt-1">
                          {formatDuration(correctedFlight.duration)}
                        </div>
                        {correctedFlight.stops !== undefined && (
                          <div className="text-sm text-gray-600 mt-1">
                            {correctedFlight.stops === 0 ? 'Direct Flight' : `${correctedFlight.stops} stop${correctedFlight.stops > 1 ? 's' : ''}`}
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {(correctedFlight.departureTime || correctedFlight.arrivalTime || correctedFlight.aircraft) && (
                      <Collapsible 
                        open={expandedFlights.has(index)} 
                        onOpenChange={() => toggleFlightExpansion(index)}
                      >
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            className="w-full justify-between px-4 py-2 h-auto"
                          >
                            <span className="text-sm text-gray-600">
                              {expandedFlights.has(index) ? 'Hide' : 'Show'} flight details
                            </span>
                            {expandedFlights.has(index) ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </Button>
                        </CollapsibleTrigger>
                        
                        <CollapsibleContent>
                          <div className="px-4 pb-4 space-y-4 bg-white">
                            {/* Prominent Flight Times */}
                            {(correctedFlight.departureTime || correctedFlight.arrivalTime) && (
                              <div className="grid grid-cols-2 gap-6">
                                {correctedFlight.departureTime && (
                                  <div className="text-center">
                                    <div className="text-sm text-gray-500 uppercase tracking-wide mb-2">Departure</div>
                                    <div className="text-2xl font-bold text-gray-900 mb-1">{correctedFlight.departureTime}</div>
                                    <div className="text-sm text-gray-600">
                                      {searchData?.departureDate && new Date(searchData.departureDate).toLocaleDateString()}
                                    </div>
                                  </div>
                                )}
                                {correctedFlight.arrivalTime && (
                                  <div className="text-center">
                                    <div className="text-sm text-gray-500 uppercase tracking-wide mb-2">Arrival</div>
                                    <div className="text-2xl font-bold text-gray-900 mb-1">{correctedFlight.arrivalTime}</div>
                                    <div className="text-sm text-gray-600">
                                      {searchData?.departureDate && new Date(searchData.departureDate).toLocaleDateString()}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                            
                            {/* Additional Flight Details */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {correctedFlight.aircraft && (
                                <div className="bg-gray-50 rounded-lg p-3">
                                  <div className="text-sm text-gray-500 uppercase tracking-wide mb-1">Aircraft</div>
                                  <div className="text-lg font-semibold text-gray-900">{correctedFlight.aircraft}</div>
                                </div>
                              )}
                              
                              {correctedFlight.flightNumber && (
                                <div className="bg-gray-50 rounded-lg p-3">
                                  <div className="text-sm text-gray-500 uppercase tracking-wide mb-1">Flight Number</div>
                                  <div className="text-lg font-semibold text-gray-900">{correctedFlight.flightNumber}</div>
                                </div>
                              )}
                            </div>
                            
                            {searchData?.returnDate && (
                              <div className="mt-4 pt-4 border-t border-gray-200">
                                <div className="bg-blue-50 rounded-lg p-4">
                                  <div className="text-sm text-blue-700 font-medium uppercase tracking-wide mb-1">Return Flight</div>
                                  <div className="text-blue-900 font-semibold">
                                    Available on {new Date(searchData.returnDate).toLocaleDateString()}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    )}
                  </div>
                );
              })}
            </div>
            
            {searchData && (
              <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-800">Trip Details</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm text-blue-700">
                  <div>
                    <span className="font-medium">Departure:</span> {searchData.departureDate}
                  </div>
                  {searchData.returnDate && (
                    <div>
                      <span className="font-medium">Return:</span> {searchData.returnDate}
                    </div>
                  )}
                  <div>
                    <span className="font-medium">From:</span> {searchData.departureCities?.length || 0} cities
                  </div>
                  <div>
                    <span className="font-medium">To:</span> {destination.city.name}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}