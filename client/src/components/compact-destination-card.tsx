import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Clock, ExternalLink, MapPin, Plane } from 'lucide-react';
import { symbolForCity } from '@/lib/currency';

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

interface CompactDestinationCardProps {
  destination: {
    city: string | { name: string; country?: string; imageUrl?: string };
    country?: string;
    flights?: FlightDetail[];
    imageUrl?: string;
    [key: string]: any;
  };
  onViewDetails?: (destination: any) => void;
  searchData?: any;
  currencyData?: any;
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
      return duration;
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

// Get currency symbol for a departure city
function getCurrencySymbolForCity(cityName: string, currencyData?: any): string {
  if (currencyData?.currencies) {
    const cleanCityName = cityName.split(',')[0].trim();
    const currencyInfo = currencyData.currencies[cleanCityName];
    if (currencyInfo?.symbol) {
      return currencyInfo.symbol;
    }
  }

  const cityToCurrency: { [key: string]: string } = {
    'Edinburgh': '£', 'London': '£', 'Manchester': '£', 'Birmingham': '£',
    'Glasgow': '£', 'Bristol': '£', 'Newcastle': '£', 'Belfast': '£',
    'Stockholm': 'kr', 'Oslo': 'kr', 'Copenhagen': 'kr',
    'New York': '$', 'Los Angeles': '$', 'Chicago': '$', 'Miami': '$',
    'Paris': '€', 'Berlin': '€', 'Rome': '€', 'Madrid': '€',
    'Amsterdam': '€', 'Barcelona': '€', 'Munich': '€', 'Vienna': '€'
  };

  const cleanCityName = cityName.split(',')[0].trim();
  return cityToCurrency[cleanCityName] || '$';
}

export function CompactDestinationCard({
  destination,
  onViewDetails,
  searchData,
  currencyData
}: CompactDestinationCardProps) {
  const flights = destination.flights || [];
  
  // Group flights by departure city for more efficient display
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

  // Calculate starting price
  const allPrices = flights.map(f => f.price?.amount || f.pricing?.amount || 0).filter(p => p > 0);
  const startingPrice = allPrices.length > 0 ? Math.min(...allPrices) : 0;
  const startingCurrency = flights.find(f => f.price?.amount || f.pricing?.amount)?.from || flights[0]?.from || '';
  const currencySymbol = getCurrencySymbolForCity(startingCurrency, currencyData);

  const destinationName = typeof destination.city === 'string' ? destination.city : (destination.city as any)?.name || 'Unknown City';
  const destinationCountry = destination.country || (typeof destination.city === 'object' ? (destination.city as any)?.country : '') || '';

  return (
    <Card className="relative overflow-hidden bg-white/95 backdrop-blur-sm border border-gray-200/50 shadow-md hover:shadow-xl transition-all duration-300 group">
      {/* Hero Image */}
      {(destination.imageUrl || (typeof destination.city === 'object' && destination.city?.imageUrl)) && (
        <div className="relative h-40 overflow-hidden">
          <img 
            src={`/api/hero-image?city=${encodeURIComponent(
              typeof destination.city === 'string' ? destination.city : (destination.city?.name || '')
            )}&country=${encodeURIComponent(
              (typeof destination.city === 'object' && destination.city?.country) ? destination.city.country : (destination.country || '')
            )}`} 
            alt={destinationName}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          
          {/* City name overlay */}
          <div className="absolute bottom-3 left-4 text-white">
            <h3 className="text-xl font-bold drop-shadow-lg">{destinationName}</h3>
            {destinationCountry && (
              <div className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-white/80" />
                <p className="text-xs text-white/90 drop-shadow-md">{destinationCountry}</p>
              </div>
            )}
          </div>
          
          {/* Price overlay */}
          {startingPrice > 0 && (
            <div className="absolute top-3 right-3 bg-green-600/90 backdrop-blur-sm text-white px-2 py-1 rounded-full text-sm font-bold">
              From {currencySymbol}{Math.round(startingPrice)}
            </div>
          )}
        </div>
      )}

      {/* Only show header if no image */}
      {!(destination.imageUrl || (typeof destination.city === 'object' && destination.city?.imageUrl)) && (
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold text-gray-900">{destinationName}</CardTitle>
              {destinationCountry && (
                <p className="text-sm text-gray-600">{destinationCountry}</p>
              )}
            </div>
            {startingPrice > 0 && (
              <div className="text-right">
                <div className="text-xs text-gray-500">From</div>
                <div className="text-lg font-bold text-green-600">
                  {currencySymbol}{Math.round(startingPrice)}
                </div>
              </div>
            )}
          </div>
        </CardHeader>
      )}

      <CardContent className="p-4 space-y-3">
        {/* Compact Flight Summary */}
        {Object.keys(flightsByCity).length > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-gray-700 mb-2">
              Available from {Object.keys(flightsByCity).length} departure {Object.keys(flightsByCity).length === 1 ? 'city' : 'cities'}
            </div>
            
            {Object.entries(flightsByCity).slice(0, 3).map(([city, cityFlights]) => {
              const bestFlight = cityFlights.reduce((best, current) => {
                const currentPrice = current.price?.amount || current.pricing?.amount || 0;
                const bestPrice = best.price?.amount || best.pricing?.amount || 0;
                return currentPrice > 0 && (bestPrice === 0 || currentPrice < bestPrice) ? current : best;
              }, cityFlights[0]);
              
              const price = bestFlight.price?.amount || bestFlight.pricing?.amount || 0;
              const duration = formatFlightDuration(bestFlight.duration);
              const citySymbol = getCurrencySymbolForCity(city, currencyData);
              
              return (
                <div key={city} className="flex items-center justify-between py-1.5 px-2 bg-gray-50 rounded text-sm">
                  <div className="flex items-center gap-2">
                    <Plane className="w-3 h-3 text-blue-600" />
                    <span className="font-medium text-gray-800">{city}</span>
                    <div className="flex items-center gap-1 text-gray-600">
                      <Clock className="w-3 h-3" />
                      <span className="text-xs">{duration}</span>
                    </div>
                    {cityFlights.length > 1 && (
                      <Badge variant="outline" className="text-xs px-1 py-0">
                        +{cityFlights.length - 1}
                      </Badge>
                    )}
                  </div>
                  {price > 0 && (
                    <span className="font-semibold text-green-700">
                      {citySymbol}{Math.round(price)}
                    </span>
                  )}
                </div>
              );
            })}
            
            {Object.keys(flightsByCity).length > 3 && (
              <div className="text-xs text-gray-500 text-center">
                +{Object.keys(flightsByCity).length - 3} more departure cities
              </div>
            )}
          </div>
        )}

        {/* Action Button */}
        <div className="pt-2 border-t border-gray-200">
          {onViewDetails && (
            <Button 
              variant="outline" 
              className="w-full border-blue-300 text-blue-700 hover:bg-blue-50 hover:border-blue-400 transition-all duration-200"
              onClick={() => onViewDetails(destination)}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              View Details
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}