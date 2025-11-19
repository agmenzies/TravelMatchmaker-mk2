import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Hotel, Plane, ExternalLink, Clock, Star, MapPin } from "lucide-react";
import { useLocation } from "wouter";
import { DestinationResult } from "@/lib/types";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { generateTripFlightUrl } from "@/lib/expediaUtils";
import { trackEvent } from "@/lib/analytics";
import { persistentStorage, STORAGE_KEYS } from "@/lib/persistent-storage";

interface DestinationCardProps {
  destination: DestinationResult;
  onViewDetails?: () => void;
  onSelect?: () => void;
  shareCode?: string;
  collaborativeMode?: boolean;
  isHighlighted?: boolean;
  compact?: boolean;
  className?: string;
}

export function DestinationCard({ 
  destination, 
  onViewDetails, 
  onSelect, 
  shareCode, 
  collaborativeMode, 
  isHighlighted = false, 
  compact = false,
  className = ""
}: DestinationCardProps) {
  const { city, airports, hotels, flights, hotelBrands } = destination;
  const [_, setLocation] = useLocation();
  const { toast } = useToast();

  // Track flight booking clicks
  const trackFlightClick = useMutation({
    mutationFn: async (flightData: any) => {
      return apiRequest("POST", "/api/flights/track-click", {
        shareCode,
        flightDetails: flightData,
        bookerName: "Current User",
        bookerEmail: "user@example.com",
        numberOfTravelers: 1,
        destination: city.name,
      });
    },
    onSuccess: () => {
      toast({
        title: "Flight Click Tracked",
        description: collaborativeMode ? "Your flight interest has been shared with the trip group" : "Flight booking initiated",
        variant: "default",
      });
    },
    onError: (error) => {
      console.error("Failed to track flight click:", error);
    },
  });

  const handleFlightBook = (flight: any) => {
    // Track flight booking click in Google Analytics
    trackEvent('flight_booking_click', 'travel_booking', `${flight.from} to ${city.name}`, Math.round(flight.price));
    
    if (collaborativeMode && shareCode) {
      trackFlightClick.mutate(flight);
    }

    const tripUrl = generateTripFlightUrl({
      fromCity: flight.from,
      toCity: city.name,
      adults: 1,
      children: 0,
      cabinClass: 'economy'
    });

    window.open(tripUrl, '_blank');

    toast({
      title: "Redirecting to Trip.com",
      description: `Booking ${flight.from} → ${city.name} flight for ${formatPrice(flight.price, getCurrency(flight.from))}`,
      variant: "default",
    });
  };

  const formatPrice = (price: number, currency: string = "$") => {
    return `${currency}${Math.round(price)}`;
  };

  const getCurrency = (cityName: string) => {
    const currencyMap: { [key: string]: string } = {
      // Europe - Euro
      "Paris": "€", "Barcelona": "€", "Amsterdam": "€", "Rome": "€", "Madrid": "€", 
      "Berlin": "€", "Vienna": "€", "Brussels": "€", "Frankfurt": "€", "Munich": "€", 
      "Milan": "€", "Athens": "€", "Lisbon": "€", "Dublin": "€", "Helsinki": "€", 
      "Stockholm": "€", "Copenhagen": "€", "Oslo": "€", "Prague": "€", "Warsaw": "€", 
      "Budapest": "€", "Florence": "€", "Lyon": "€", "Marseille": "€", "Nice": "€", 
      "Venice": "€", "Zurich": "CHF",

      // UK - British Pound
      "London": "£", "Edinburgh": "£",

      // North America
      "New York": "$", "Los Angeles": "$", "Chicago": "$", "Miami": "$", "San Francisco": "$",
      "Toronto": "C$", "Vancouver": "C$", "Montreal": "C$", "Calgary": "C$",

      // Asia
      "Tokyo": "¥", "Osaka": "¥", "Seoul": "₩", "Beijing": "¥", "Shanghai": "¥", 
      "Hong Kong": "HK$", "Singapore": "S$", "Bangkok": "฿", "Kuala Lumpur": "RM", 
      "Mumbai": "₹", "Delhi": "₹", "Dubai": "AED",

      // Oceania
      "Sydney": "A$", "Melbourne": "A$", "Auckland": "NZ$",
    };
    return currencyMap[cityName] || "$";
  };

  const getPlaceholderImage = (cityName: string) => {
    // Curated high-quality hero images for popular destinations
    const curatedImages: { [key: string]: string } = {
      // European Cities
      "Paris": "https://images.unsplash.com/photo-1502602898536-47ad22581b52?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Barcelona": "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Amsterdam": "https://images.unsplash.com/photo-1534351590666-13e3e96b5017?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Rome": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Madrid": "https://images.unsplash.com/photo-1539650116574-75c0c6d0e27b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Berlin": "https://images.unsplash.com/photo-1587330979470-3ba99aa2c549?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Vienna": "https://images.unsplash.com/photo-1516550893923-42d28e5677af?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Brussels": "https://images.unsplash.com/photo-1559113202-c916b8e44373?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Frankfurt": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Munich": "https://images.unsplash.com/photo-1595867818082-083862f3d630?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Milan": "https://images.unsplash.com/photo-1513581166391-887a96ddeafd?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Athens": "https://images.unsplash.com/photo-1555993539-1732b0258515?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Lisbon": "https://images.unsplash.com/photo-1585208798174-6cedd86e019a?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Dublin": "https://images.unsplash.com/photo-1549918864-48ac978761a4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Helsinki": "https://images.unsplash.com/photo-1539593395743-7da5ee10ff07?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Stockholm": "https://images.unsplash.com/photo-1509356843151-3e7d96241e11?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Copenhagen": "https://images.unsplash.com/photo-1513622470522-26c3c8a854bc?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Oslo": "https://images.unsplash.com/photo-1578662996442-48f60103fc96?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Prague": "https://images.unsplash.com/photo-1541849546-216549ae216d?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Warsaw": "https://images.unsplash.com/photo-1544804526-1f8e6b53f4a9?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Budapest": "https://images.unsplash.com/photo-1541567680020-2b7b8a6b8c5c?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Florence": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Venice": "https://images.unsplash.com/photo-1514890547357-a9ee288728e0?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Zurich": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      
      // UK Cities
      "London": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Edinburgh": "https://images.unsplash.com/photo-1541959833400-049d37f98ccd?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      
      // North American Cities
      "New York": "https://images.unsplash.com/photo-1541963463532-d68292c34d19?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Los Angeles": "https://images.unsplash.com/photo-1444723121867-7a241cacace9?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Chicago": "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Miami": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "San Francisco": "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Toronto": "https://images.unsplash.com/photo-1517935706615-2717063c2225?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Vancouver": "https://images.unsplash.com/photo-1549924231-f129b911e442?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      
      // Asian Cities
      "Tokyo": "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Seoul": "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Beijing": "https://images.unsplash.com/photo-1508804185872-d7badad00f7d?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Shanghai": "https://images.unsplash.com/photo-1474181487882-5abf3f0ba6c2?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Hong Kong": "https://images.unsplash.com/photo-1536599018102-9f803c140fc1?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Singapore": "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Bangkok": "https://images.unsplash.com/photo-1563492065567-0a26806ce04c?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Mumbai": "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Dubai": "https://images.unsplash.com/photo-1518684079-3c830dcef090?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      
      // Oceania
      "Sydney": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Melbourne": "https://images.unsplash.com/photo-1545044846-351ba102b6d5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "Auckland": "https://images.unsplash.com/photo-1507699622108-4be3abd695ad?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    };

    // Return curated image if available, otherwise use fallback
    if (curatedImages[cityName]) {
      return curatedImages[cityName];
    }

    // Enhanced fallback images with better travel themes
    const fallbackImages = [
      "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1486299267070-83823f5448dd?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1514924013411-cbf25faa35bb?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1480714378408-67cf0d13bc1f?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1502602898536-47ad22581b52?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1534351590666-13e3e96b5017?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552832230-c0197dd311b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1539650116574-75c0c6d0e27b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    ];

    const index = cityName.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % fallbackImages.length;
    return fallbackImages[index];
  };

  // Get cheapest flight for highlighting
  const cheapestFlight = flights.length > 0 ? flights.reduce((min, flight) => 
    (flight.price && min.price && flight.price < min.price) ? flight : min
  ) : null;

  const handleViewDetails = () => {
    // Track destination details view in Google Analytics
    trackEvent('destination_details_view', 'travel_engagement', city.name);
    
    // Store the complete destination data using persistent storage
    try {
      const destinationWithTimestamp = {
        ...destination,
        _timestamp: Date.now(),
        _version: 'v1.0'
      };
      
      // Store in persistent storage (survives cache clearing)
      persistentStorage.set(STORAGE_KEYS.SELECTED_DESTINATION, destinationWithTimestamp, 60); // 60 minutes expiry
      
      // Also create search results backup
      const currentSearchResults = persistentStorage.get(STORAGE_KEYS.SEARCH_RESULTS);
      if (!currentSearchResults) {
        const searchResultsData = {
          destinations: [destination],
          searchData: {
            departureCities: destination.flights?.map(f => ({ city: f.from, adults: 1, children: 0 })) || [],
            departureDate: new Date().toISOString().split('T')[0],
            hotelBrands: destination.hotelBrands || []
          },
          _timestamp: Date.now(),
          _version: 'v1.0'
        };
        persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, searchResultsData, 60);
      }
      
      console.log('✅ Stored destination for details:', destination.city.name);
    } catch (error) {
      console.error('❌ Failed to store destination:', error);
    }

    // Navigate to destination details with URL parameters as backup
    const urlParams = new URLSearchParams({
      city: city.name,
      country: city.country || 'Unknown',
      cityId: city.id?.toString() || '',
      flights: JSON.stringify(destination.flights || []).substring(0, 500) // Truncate to avoid URL length issues
    });
    
    setLocation(`/destination-details?${urlParams.toString()}`);
  };

  return (
    <Card className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
      {/* Hero Image */}
      <div className="relative h-48 bg-gray-200 overflow-hidden">
        <img
          src={`/api/hero-image?city=${encodeURIComponent(city.name)}&country=${encodeURIComponent((city as any)?.country || (destination as any)?.country || '')}`}
          alt={`${city.name} cityscape`}
          className="w-full h-full object-cover"
          onError={(e) => {
            // fallback tiny SVG if the endpoint 404s
            e.currentTarget.src = `data:image/svg+xml;base64,${btoa(`
              <svg width="800" height="400" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" style="stop-color:#3B82F6;stop-opacity:1" />
                    <stop offset="100%" style="stop-color:#8B5CF6;stop-opacity:1" />
                  </linearGradient>
                </defs>
                <rect width="800" height="400" fill="url(#grad)"/>
              </svg>
            `)}`;
          }}
        />

        {/* Enhanced data badge */}
        {(destination as any).dataSource === 'amadeus_enhanced' && (
          <div className="absolute top-3 right-3">
            <Badge className="bg-green-600 text-white">
              <Star className="h-3 w-3 mr-1" />
              Live Data
            </Badge>
          </div>
        )}
      </div>

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-1">
              {city.name}
            </h3>
            <p className="text-sm text-gray-600 flex items-center">
              <MapPin className="h-4 w-4 mr-1" />
              {city.country}
            </p>
          </div>
          <div className="text-right">
            <div className="flex items-center text-xs text-gray-500 mb-1">
              <Plane className="h-3 w-3 mr-1" />
              {airports.map(a => a.code).join(", ")}
            </div>
            <div className="flex items-center text-xs text-gray-500">
              <Hotel className="h-3 w-3 mr-1" />
              {hotelBrands.length} brands
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0 space-y-4">
        {/* Flight Highlights */}
        {flights.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900 flex items-center">
              <Plane className="h-4 w-4 mr-2 text-blue-600" />
              Best Flight Deals
            </h4>

            {/* Show up to 2 best flights */}
            {flights.slice(0, 2).map((flight, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-sm font-medium text-gray-900">
                      From {flight.from}
                    </span>
                    <button
                      onClick={() => handleFlightBook(flight)}
                      className="text-blue-600 hover:text-blue-800 transition-colors cursor-pointer"
                      title={`Book flight from ${flight.from} to ${city.name}`}
                    >
                      <Plane className="h-4 w-4" />
                    </button>
                    {flight.source === 'amadeus' && (
                      <Badge variant="secondary" className="text-xs">
                        <Star className="h-3 w-3 mr-1" />
                        Live
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center space-x-3 text-xs text-gray-600">
                    <span>{flight.duration}</span>
                    {flight.departure && (
                      <span className="flex items-center">
                        <Clock className="h-3 w-3 mr-1" />
                        {new Date(flight.departure).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                    {flight.airline && (
                      <span className="text-blue-600">{flight.airline}</span>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-lg font-bold text-blue-600">
                    {flight.currency ? `${flight.currency} ${Math.round(flight.price)}` : formatPrice(flight.price, getCurrency(flight.from))}
                  </div>
                  {index === 0 && cheapestFlight === flight && (
                    <div className="text-xs text-green-600 font-medium">Best Price</div>
                  )}
                </div>
              </div>
            ))}

            {flights.length > 2 && (
              <div className="text-center">
                <span className="text-xs text-gray-500">
                  +{flights.length - 2} more flight options available
                </span>
              </div>
            )}
          </div>
        )}

        {/* Hotel Summary */}
        {hotels.length > 0 && (
          <div className="bg-blue-50 rounded-lg p-3">
            <h5 className="text-sm font-medium text-gray-900 mb-2 flex items-center">
              <Hotel className="h-4 w-4 mr-2 text-blue-600" />
              Hotels Available
            </h5>
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-600">
                {hotels.length} hotels from {hotelBrands.slice(0, 3).join(", ")}
                {hotelBrands.length > 3 && ` +${hotelBrands.length - 3} more`}
              </div>
              {hotels[0] && (
                <div className="text-sm font-medium text-blue-600">
                  From {(hotels[0] as any).currency ? `${(hotels[0] as any).currency} ${(hotels[0] as any).priceRange}` : hotels[0].priceRange}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main CTA */}
        <Button
          onClick={() => {
            handleViewDetails();
            setLocation('/destination/details');
          }}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 font-medium"
          size="lg"
        >
          View Full Details & Book
        </Button>
      </CardContent>
    </Card>
  );
}