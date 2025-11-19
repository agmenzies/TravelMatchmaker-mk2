import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { 
  MapPin, 
  Star, 
  Wifi, 
  Car, 
  Utensils, 
  Waves, 
  Dumbbell, 
  Coffee,
  ArrowLeft,
  Plane,
  Clock,
  DollarSign,
  Users,
  Heart,
  Share,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Loader2
} from "lucide-react";
import { useQuery } from '@tanstack/react-query';
import { DestinationResult } from "@/lib/types";
import { CityTagger } from "@/components/city-tagger";
import { TripTagger } from "@/components/trip-tagger";
import { BookingConfirmation } from "@/components/booking-confirmation";
import { DestinationTripShare } from "@/components/destination-trip-share";
import { generateTripFlightUrl, generateTripHotelUrl, getDefaultReturnDate } from "@/lib/expediaUtils";
import { getCurrency } from "@/lib/utils";
import TripBookingLink from "@/components/trip-booking-link";
import { persistentStorage, STORAGE_KEYS } from "@/lib/persistent-storage";
import { ArrivalTimeline } from "@/components/arrival-timeline";
import { CollapsibleFlightOverview } from "@/components/collapsible-flight-overview";
import { formatFlightTimes } from "@/lib/time-utils";

// Airport mapping for cities with multiple airports
const CITY_AIRPORT_MAP: { [key: string]: { code: string; name: string; main?: boolean }[] } = {
  'London': [
    { code: 'LHR', name: 'Heathrow', main: true },
    { code: 'LGW', name: 'Gatwick' },
    { code: 'STN', name: 'Stansted' },
    { code: 'LTN', name: 'Luton' },
    { code: 'LCY', name: 'City' }
  ],
  'New York': [
    { code: 'JFK', name: 'John F. Kennedy', main: true },
    { code: 'LGA', name: 'LaGuardia' },
    { code: 'EWR', name: 'Newark' }
  ],
  'Paris': [
    { code: 'CDG', name: 'Charles de Gaulle', main: true },
    { code: 'ORY', name: 'Orly' }
  ],
  'Milan': [
    { code: 'MXP', name: 'Malpensa', main: true },
    { code: 'LIN', name: 'Linate' }
  ],
  'Tokyo': [
    { code: 'NRT', name: 'Narita', main: true },
    { code: 'HND', name: 'Haneda' }
  ],
  'Moscow': [
    { code: 'SVO', name: 'Sheremetyevo', main: true },
    { code: 'DME', name: 'Domodedovo' }
  ]
};

function getAirportDetails(cityName: string | undefined): { code: string; name: string; main?: boolean }[] {
  if (!cityName) {
    return [{ code: 'UNK', name: 'Unknown Airport', main: true }];
  }
  const airports = CITY_AIRPORT_MAP[cityName];
  if (airports) {
    return airports;
  }
  
  // Default single airport mapping
  const defaultAirports: { [key: string]: string } = {
    'Edinburgh': 'EDI',
    'Manchester': 'MAN',
    'Birmingham': 'BHX',
    'Glasgow': 'GLA',
    'Amsterdam': 'AMS',
    'Frankfurt': 'FRA',
    'Madrid': 'MAD',
    'Barcelona': 'BCN',
    'Rome': 'FCO',
    'Berlin': 'BER',
    'Munich': 'MUC',
    'Vienna': 'VIE',
    'Zurich': 'ZUR',
    'Dubai': 'DXB',
    'Singapore': 'SIN',
    'Hong Kong': 'HKG',
    'Bangkok': 'BKK',
    'Seoul': 'ICN',
    'Beijing': 'PEK',
    'Shanghai': 'PVG',
    'Sydney': 'SYD',
    'Toronto': 'YYZ',
    'Montreal': 'YUL',
    'Vancouver': 'YVR'
  };
  
  const code = defaultAirports[cityName] || (cityName ? cityName.substring(0, 3).toUpperCase() : 'UNK');
  return [{ code, name: `${cityName || 'Unknown'} Airport`, main: true }];
}

// Helper function to format flight duration to hours only
function formatFlightDurationToHours(duration: string): string {
  if (!duration || duration === 'N/A') return 'N/A';
  
  const match = duration.match(/(\d+)h?\s*(\d+)?m?/);
  if (match) {
    const hours = parseInt(match[1]) || 0;
    const minutes = parseInt(match[2]) || 0;
    const totalHours = Math.round(hours + minutes / 60);
    return totalHours === 1 ? '1 hour' : `${totalHours} hours`;
  }
  
  return duration;
}

interface DetailedFlightOptionsProps {
  fromCity: string;
  toCity: string;
}

function DetailedFlightOptions({ fromCity, toCity, searchData }: DetailedFlightOptionsProps & { searchData?: any }) {
  const { data: flightDetails, isLoading, error } = useQuery({
    queryKey: ['/api/flights/detailed', fromCity, toCity],
    queryFn: async () => {
      const response = await fetch(`/api/flights/detailed/${encodeURIComponent(fromCity)}/${encodeURIComponent(toCity)}`);
      if (!response.ok) {
        throw new Error('Failed to fetch flight details');
      }
      return response.json();
    },
    enabled: !!fromCity && !!toCity
  });

  if (isLoading) {
    return (
      <div className="border-t border-gray-200 bg-gray-50 p-4">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
          <span className="ml-2 text-gray-600">Loading flight options...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="border-t border-gray-200 bg-red-50 p-4">
        <div className="flex items-center justify-center py-4">
          <AlertCircle className="h-5 w-5 text-red-500" />
          <span className="ml-2 text-red-600">Unable to load detailed flight options</span>
        </div>
      </div>
    );
  }

  if (!flightDetails?.availableFlights?.length) {
    return (
      <div className="border-t border-gray-200 bg-gray-50 p-4">
        <div className="flex items-center justify-center py-4">
          <AlertCircle className="h-5 w-5 text-gray-500" />
          <span className="ml-2 text-gray-600">No additional flights available</span>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-gray-200 bg-gray-50 p-4">
      <div className="mb-4">
        <h4 className="font-semibold text-gray-900 mb-2">All Available Flights</h4>
        <div className="text-sm text-gray-600 mb-3">
          Route: {flightDetails.route} • {flightDetails.totalFlights} flights
        </div>
      </div>

      <div className="space-y-3 max-h-96 overflow-y-auto">
        {flightDetails.availableFlights.map((flight: any, index: number) => (
          <div key={index} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="p-4">
              {/* Header with Airline and Price */}
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Plane className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <div className="font-bold text-gray-900 text-lg">{flight.airline}</div>
                    <div className="text-sm text-gray-500">{flight.flightNumber}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-green-600">
                    {getCurrency(fromCity)}{flight.price}
                  </div>
                  <div className="text-xs text-gray-500">per person</div>
                </div>
              </div>

              {/* Flight Times - More Prominent */}
              <div className="grid grid-cols-3 gap-4 mb-3">
                <div className="text-center">
                  <div className="text-sm text-gray-500 mb-1">Departure</div>
                  <div className="text-xl font-bold text-gray-900">
                    {(() => {
                      const times = formatFlightTimes(flight.departureTime || '', flight.arrivalTime || '', flight.duration);
                      return times.departure;
                    })()}
                  </div>
                  <div className="text-sm text-gray-600">{flight.fromAirport}</div>
                </div>
                <div className="text-center flex flex-col justify-center">
                  <div className="flex items-center justify-center gap-2 text-blue-600">
                    <div className="w-6 h-px bg-blue-300"></div>
                    <Clock className="w-4 h-4" />
                    <div className="w-6 h-px bg-blue-300"></div>
                  </div>
                  <div className="text-sm font-medium text-blue-600 mt-1">{flight.duration}</div>
                </div>
                <div className="text-center">
                  <div className="text-sm text-gray-500 mb-1">Arrival</div>
                  <div className="text-xl font-bold text-gray-900">
                    {(() => {
                      const times = formatFlightTimes(flight.departureTime || '', flight.arrivalTime || '', flight.duration);
                      return times.arrival;
                    })()}
                  </div>
                  <div className="text-sm text-gray-600">{flight.toAirport}</div>
                </div>
              </div>

              {/* Aircraft Info */}
              {flight.aircraft && (
                <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                  <div className="w-4 h-4 bg-gray-100 rounded flex items-center justify-center">
                    <Plane className="w-3 h-3" />
                  </div>
                  <span>Aircraft: {flight.aircraft}</span>
                </div>
              )}
            </div>

            {flight.operatingDays && flight.operatingDays.length > 0 && (
              <div className="mt-2 pt-2 border-t border-gray-100">
                <div className="text-xs text-gray-600 mb-1">Operating Days</div>
                <div className="flex flex-wrap gap-1">
                  {flight.operatingDays.map((day: string, dayIndex: number) => (
                    <span key={dayIndex} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded">
                      {day}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3 pt-2 border-t border-gray-100">
              {fromCity && toCity && fromCity.trim() && toCity.trim() ? (
                <TripBookingLink 
                  fromCity={fromCity}
                  toCity={toCity}
                  departureDate={searchData?.departureDate}
                  returnDate={searchData?.returnDate}
                  className="w-full"
                >
                  Book This Flight
                </TripBookingLink>
              ) : (
                <Button 
                  variant="default"
                  size="sm"
                  className="w-full"
                  disabled
                  title={`Missing data - From: ${fromCity || 'N/A'}, To: ${toCity || 'N/A'}`}
                >
                  Book This Flight
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {flightDetails.totalFlights > flightDetails.availableFlights.length && (
        <div className="mt-4 text-center text-sm text-gray-500">
          Showing {flightDetails.availableFlights.length} of {flightDetails.totalFlights} available flights
        </div>
      )}
    </div>
  );
}

export default function DestinationDetails() {
  const [_, setLocation] = useLocation();
  const [selectedDestination, setSelectedDestination] = useState<DestinationResult | null>(null);
  const [selectedHotel, setSelectedHotel] = useState<any>(null);
  const [expandedFlights, setExpandedFlights] = useState<Record<string, boolean>>({});
  const [searchData, setSearchData] = useState<any>(null);

  // Get destination from persistent storage (survives cache clearing)
  useEffect(() => {
    let destinationFound = false;
    
    // Get search data for dates
    const storedSearchData = persistentStorage.get(STORAGE_KEYS.SEARCH_DATA);
    if (storedSearchData) {
      setSearchData(storedSearchData);
      console.log('📅 Found search data with dates:', {
        departureDate: (storedSearchData as any).departureDate,
        returnDate: (storedSearchData as any).returnDate
      });
    }
    
    console.log('🔍 Checking persistent storage for destination...');
    
    // Try persistent storage first - check for the most recently stored destination
    const storedDestination = persistentStorage.get(STORAGE_KEYS.SELECTED_DESTINATION) as any;
    if (storedDestination && storedDestination._timestamp) {
      // Check if this destination was stored recently (within last 5 minutes)
      const timeDiff = Date.now() - storedDestination._timestamp;
      if (timeDiff < 5 * 60 * 1000) {
        console.log('📦 Found recent destination in persistent storage:', storedDestination.city?.name);
        setSelectedDestination(storedDestination);
        destinationFound = true;
      } else {
        console.log('⏰ Stored destination is too old, will try other sources');
      }
    }
    
    // Try URL parameters first for direct navigation
    if (!destinationFound) {
      const urlParams = new URLSearchParams(window.location.search);
      const cityName = urlParams.get('city');
      const country = urlParams.get('country');
      const cityId = urlParams.get('cityId');
      const flightsParam = urlParams.get('flights');
      
      if (cityName) {
        console.log('🔍 Found city in URL params:', cityName);
        
        // Parse flights from URL if available
        let flights = [];
        if (flightsParam) {
          try {
            flights = JSON.parse(flightsParam);
          } catch (e) {
            console.log('⚠️ Could not parse flights from URL');
          }
        }
        
        // Create a basic destination object from URL params
        const basicDestination = {
          city: { 
            id: cityId ? parseInt(cityId) : Math.floor(Math.random() * 10000),
            name: cityName, 
            country: country || 'Unknown',
            code: cityName.substring(0, 3).toUpperCase()
          },
          airports: [],
          hotels: [],
          flights: flights,
          hotelBrands: []
        };
        setSelectedDestination(basicDestination);
        destinationFound = true;
        console.log('✅ Created destination from URL params:', cityName);
      }
    }
    
    // Try legacy localStorage as fallback (for compatibility)
    if (!destinationFound) {
      console.log('🔍 Checking legacy localStorage...');
      const legacyDestination = localStorage.getItem('highflyve_destination_details');
      if (legacyDestination) {
        try {
          const parsedDestination = JSON.parse(legacyDestination);
          // Check if it's recent (within last 5 minutes)
          if (parsedDestination.timestamp && (Date.now() - parsedDestination.timestamp) < 5 * 60 * 1000) {
            setSelectedDestination(parsedDestination);
            console.log('✅ Using legacy destination:', parsedDestination.city?.name);
            destinationFound = true;
          }
        } catch (e) {
          console.log('⚠️ Could not parse legacy destination data');
        }
      }
    }
    
    // Final fallback to search results if no destination found
    if (!destinationFound) {
      console.log('❌ No destination found, checking search results...');
      
      const searchResults = persistentStorage.get(STORAGE_KEYS.SEARCH_RESULTS) as any;
      if (searchResults && searchResults.destinations && searchResults.destinations.length > 0) {
        console.log('🔍 Found search results, destinations:', searchResults.destinations.length);
        
        // Check if there's a specific destination ID in the URL hash
        const hash = window.location.hash.substring(1);
        let targetDestination = searchResults.destinations[0];
        
        if (hash) {
          const destinationFromHash = searchResults.destinations.find((d: any) => 
            d.city.id?.toString() === hash || 
            d.city.name?.toLowerCase().replace(/\s+/g, '-') === hash.toLowerCase()
          );
          if (destinationFromHash) {
            targetDestination = destinationFromHash;
            console.log('🎯 Found specific destination from hash:', targetDestination.city.name);
          }
        }
        
        setSelectedDestination(targetDestination);
        console.log('⚠️ Using fallback destination from search results:', targetDestination.city.name);
        destinationFound = true;
      }
    }
    
    if (!destinationFound) {
      console.log('❌ No destination data found anywhere');
    }
  }, []);

  // Get hero image for the city
  const getHeroImage = (cityName: string | undefined) => {
    if (!cityName) {
      return "https://source.unsplash.com/2000x800/?city+skyline+landmark&auto=format&fit=crop";
    }
    const cityImages: { [key: string]: string } = {
      // European Cities
      "Paris": "https://images.unsplash.com/photo-1502602898536-47ad22581b52?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Eiffel Tower
      "London": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Big Ben
      "Barcelona": "https://images.unsplash.com/photo-1523531294919-4bcd7c65e216?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Sagrada Familia
      "Rome": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Colosseum
      "Amsterdam": "https://images.unsplash.com/photo-1534351590666-13e3e96b5017?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Canals
      "Berlin": "https://images.unsplash.com/photo-1587330979521-68382340e0c6?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Brandenburg Gate
      "Madrid": "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Royal Palace
      "Vienna": "https://images.unsplash.com/photo-1516550893923-42d4e7ba617b?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Schönbrunn Palace
      "Zurich": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Old town and lake
      "Munich": "https://images.unsplash.com/photo-1595867725318-db8fcb2322c4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Marienplatz
      "Stockholm": "https://images.unsplash.com/photo-1509356843151-3e7d96241e11?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Gamla Stan
      "Copenhagen": "https://images.unsplash.com/photo-1513622470522-26c3c8a854bc?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Nyhavn
      "Oslo": "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Opera House
      "Edinburgh": "https://images.unsplash.com/photo-1541959833400-049d37f98ccd?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Edinburgh Castle
      
      // Asian Cities
      "Tokyo": "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Tokyo skyline
      "Singapore": "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Marina Bay
      "Hong Kong": "https://images.unsplash.com/photo-1536599018102-9f803c140fc1?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Victoria Harbor
      "Bangkok": "https://images.unsplash.com/photo-1508009603885-50cf7c579365?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Temples
      "Dubai": "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Burj Khalifa
      
      // North American Cities
      "New York": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // Manhattan skyline
      "Los Angeles": "https://images.unsplash.com/photo-1444927714506-8492d94b5ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // LA skyline
      "Toronto": "https://images.unsplash.com/photo-1517935706615-2717063c2225?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80", // CN Tower
      
      // Oceanian Cities
      "Sydney": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?ixlib=rb-4.0.3&auto=format&fit=crop&w=2000&q=80" // Opera House
    };

    if (cityImages[cityName]) {
      return cityImages[cityName];
    }

    // Use dynamic city search for missing cities  
    return `https://source.unsplash.com/2000x800/?${encodeURIComponent((cityName || 'city') + ' city skyline landmark')}&auto=format&fit=crop`;
  };

  // Use existing hotel data from selectedDestination instead of external API
  const enhancedHotels = selectedDestination?.hotels || [];

  const getAmenityIcon = (amenity: string) => {
    const amenityLower = amenity.toLowerCase();
    if (amenityLower.includes('wifi') || amenityLower.includes('internet')) return <Wifi className="h-4 w-4" />;
    if (amenityLower.includes('parking') || amenityLower.includes('garage')) return <Car className="h-4 w-4" />;
    if (amenityLower.includes('restaurant') || amenityLower.includes('dining')) return <Utensils className="h-4 w-4" />;
    if (amenityLower.includes('pool') || amenityLower.includes('swimming')) return <Waves className="h-4 w-4" />;
    if (amenityLower.includes('gym') || amenityLower.includes('fitness')) return <Dumbbell className="h-4 w-4" />;
    if (amenityLower.includes('breakfast') || amenityLower.includes('cafe')) return <Coffee className="h-4 w-4" />;
    return <Star className="h-4 w-4" />;
  };

  if (!selectedDestination) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-900">Destination Not Found</CardTitle>
            <p className="text-gray-600 mt-2">The destination details could not be loaded.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-gray-500">
              <p><strong>Debug Info:</strong></p>
              <ul className="mt-2 space-y-1">
                <li>• Persistent selected destination: {persistentStorage.get(STORAGE_KEYS.SELECTED_DESTINATION) ? 'Found' : 'Not found'}</li>
                <li>• Persistent search results: {persistentStorage.get(STORAGE_KEYS.SEARCH_RESULTS) ? 'Found' : 'Not found'}</li>
                <li>• URL: {window.location.pathname}</li>
                <li>• URL Params: {window.location.search}</li>
                <li>• Storage Stats: {JSON.stringify(persistentStorage.getStats())}</li>
                <li>• Check browser console for more details</li>
              </ul>
            </div>
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>Quick Fix:</strong> Try clicking on a destination card from the search results page to view details properly.
              </p>
            </div>
            <div className="flex gap-3">
              <Button onClick={() => setLocation('/')} variant="outline" className="flex-1">
                Back to Search
              </Button>
              <Button onClick={() => window.location.reload()} className="flex-1">
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Hotel details modal component
  const HotelDetailsModal = ({ hotel, onClose }: { hotel: any, onClose: () => void }) => {
    if (!hotel) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          <div className="p-6">
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-2xl font-bold text-gray-900">{hotel.name}</h2>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={onClose}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </Button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 text-yellow-500" />
                <span className="font-semibold">{hotel.rating || 'N/A'}</span>
                <span className="text-gray-600">({hotel.reviewCount || 0} reviews)</span>
              </div>

              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-gray-500" />
                <span className="text-gray-700">{hotel.address || 'Address not available'}</span>
              </div>

              <div className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-green-500" />
                <span className="text-lg font-bold text-green-600">${hotel.price || 'N/A'}</span>
                <span className="text-gray-600">per night</span>
              </div>

              {hotel.amenities && hotel.amenities.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-2">Amenities</h3>
                  <div className="flex flex-wrap gap-2">
                    {hotel.amenities.map((amenity: string, index: number) => (
                      <Badge key={index} variant="secondary" className="flex items-center gap-1">
                        {getAmenityIcon(amenity)}
                        {amenity}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <TripBookingLink 
                  fromCity="Current Location"
                  toCity={selectedDestination?.city.name || ''}
                >
                  Book Hotel
                </TripBookingLink>
                <Button variant="outline" onClick={onClose} className="flex-1">
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Hero Section */}
      <div 
        className="relative h-96 bg-cover bg-center"
        style={{ 
          backgroundImage: `linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(${getHeroImage(selectedDestination?.city.name || '')})`
        }}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center text-white">
            <h1 className="text-4xl md:text-6xl font-bold mb-4">
              {selectedDestination?.city.name}
            </h1>
            <p className="text-xl md:text-2xl opacity-90">
              {selectedDestination?.city.country}
            </p>
          </div>
        </div>
        
        {/* Back button - positioned to avoid header overlap */}
        <div className="absolute top-20 left-6 z-50">
          <Button
            onClick={() => {
              // Go back to search results if available, otherwise home
              const hasSearchResults = persistentStorage.get(STORAGE_KEYS.SEARCH_RESULTS);
              setLocation(hasSearchResults ? '/' : '/');
            }}
            variant="secondary"
            className="bg-white/20 backdrop-blur-sm hover:bg-white/30 text-white border-white/20"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Results
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Flight Information */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-3xl font-bold text-gray-900">✈️ Comprehensive Flight Information</h2>
            <div className="flex gap-2">
              <Badge className="bg-green-100 text-green-800">
                Enhanced Details
              </Badge>
              <Badge className="bg-blue-100 text-blue-800">
                {selectedDestination?.flights?.length || 0} Flights
              </Badge>
            </div>
          </div>
          
          {/* Enhanced Flight Overview - Auto-collapsible */}
          {selectedDestination?.flights && selectedDestination.flights.length > 0 && (
            <CollapsibleFlightOverview 
              destination={selectedDestination} 
              searchData={searchData}
              className="mb-6"
            />
          )}
          
          {/* Arrival Timeline Visual */}
          {selectedDestination?.flights && selectedDestination.flights.length > 0 && (
            <ArrivalTimeline 
              flights={selectedDestination.flights} 
              className="mb-6"
            />
          )}
          
          {selectedDestination?.flights && selectedDestination.flights.length > 0 ? (
            <div className="space-y-6">
              {selectedDestination.flights.map((flight: any, index: number) => {
                // Debug log to understand the flight data structure
                console.log('Flight data in destination details:', flight);
                console.log('Selected destination:', selectedDestination);
                
                return (
                  <Card key={index} className="bg-white shadow-md hover:shadow-lg transition-shadow">
                    <CardHeader className="pb-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-xl text-gray-900">
                            From {flight.from}
                          </CardTitle>
                          <div className="flex items-center gap-4 text-sm text-gray-600 mt-2">
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            <span>{formatFlightDurationToHours(flight.duration)}</span>
                          </div>
                          {flight.airline && (
                            <div className="flex items-center gap-1">
                              <Plane className="h-4 w-4" />
                              <span>{flight.airline}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-green-600">
                          {getCurrency(flight.from)}{flight.price}
                        </div>
                        <div className="text-sm text-gray-500">per person</div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-4">
                      {/* Enhanced Flight Information */}
                      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-5 space-y-4">
                        <div className="flex items-center justify-between">
                          <h4 className="font-semibold text-gray-900 text-lg">Comprehensive Flight Details</h4>
                          <Badge variant="secondary" className="bg-blue-100 text-blue-800">
                            Enhanced Info
                          </Badge>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <div className="text-sm text-gray-600 mb-1">Departure</div>
                            <div className="font-semibold text-gray-900">
                              {(() => {
                                const depTime = flight.departure_time || flight.departureTime;
                                const arrTime = flight.arrival_time || flight.arrivalTime;
                                if (depTime && depTime !== 'N/A') {
                                  const times = formatFlightTimes(depTime, arrTime || '', flight.duration);
                                  return times.departure;
                                }
                                return 'Times vary';
                              })()}
                            </div>
                            <div className="text-sm text-gray-600">
                              {getAirportDetails(flight.from).length > 1 ? (
                                <div>
                                  <div className="font-medium">{getAirportDetails(flight.from)[0].name} ({getAirportDetails(flight.from)[0].code})</div>
                                  <div className="text-xs text-gray-500">
                                    +{getAirportDetails(flight.from).length - 1} more airports available
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  {getAirportDetails(flight.from)[0].name} ({getAirportDetails(flight.from)[0].code})
                                </div>
                              )}
                            </div>
                          </div>
                          
                          <div>
                            <div className="text-sm text-gray-600 mb-1">Arrival</div>
                            <div className="font-semibold text-gray-900">
                              {(() => {
                                const depTime = flight.departure_time || flight.departureTime;
                                const arrTime = flight.arrival_time || flight.arrivalTime;
                                if (arrTime && arrTime !== 'N/A') {
                                  const times = formatFlightTimes(depTime || '', arrTime, flight.duration);
                                  return times.arrival;
                                }
                                return 'Times vary';
                              })()}
                            </div>
                            <div className="text-sm text-gray-600">
                              {selectedDestination?.city.name && getAirportDetails(selectedDestination.city.name).length > 1 ? (
                                <div>
                                  <div className="font-medium">{getAirportDetails(selectedDestination.city.name)[0].name} ({getAirportDetails(selectedDestination.city.name)[0].code})</div>
                                  <div className="text-xs text-gray-500">
                                    +{getAirportDetails(selectedDestination.city.name).length - 1} more airports available
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  {selectedDestination?.city.name ? getAirportDetails(selectedDestination.city.name)[0].name : 'Airport'} ({selectedDestination?.city.name ? getAirportDetails(selectedDestination.city.name)[0].code : 'N/A'})
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                        
                        {/* Flight Details */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-gray-200">
                          <div>
                            <div className="text-sm text-gray-600 mb-1">Flight Number</div>
                            <div className="font-medium text-gray-900">
                              {(flight.flight_number || flight.flightNumber) && (flight.flight_number || flight.flightNumber) !== 'N/A' ? (flight.flight_number || flight.flightNumber) : 'Various'}
                            </div>
                          </div>
                          
                          <div>
                            <div className="text-sm text-gray-600 mb-1">Aircraft</div>
                            <div className="font-medium text-gray-900">
                              {flight.aircraft && flight.aircraft !== 'Unknown' && flight.aircraft !== 'N/A' ? flight.aircraft : 'Various'}
                            </div>
                          </div>
                          
                          <div>
                            <div className="text-sm text-gray-600 mb-1">Frequency</div>
                            <div className="font-medium text-gray-900">
                              {flight.frequency || 1} flight{(flight.frequency || 1) > 1 ? 's' : ''} daily
                            </div>
                          </div>
                        </div>
                        
                        {/* Operating Days */}
                        {(flight.operating_days || flight.operatingDays) && (flight.operating_days || flight.operatingDays).length > 0 && (
                          <div className="pt-2 border-t border-gray-200">
                            <div className="text-sm text-gray-600 mb-2">Operating Days</div>
                            <div className="flex flex-wrap gap-1">
                              {(flight.operating_days || flight.operatingDays).map((day: string, dayIndex: number) => (
                                <span key={dayIndex} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                                  {day}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Enhanced Flight Benefits */}
                      <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-4 border border-green-200">
                        <h5 className="font-medium text-gray-900 mb-3 flex items-center">
                          <Star className="h-4 w-4 mr-2 text-yellow-500" />
                          Enhanced Flight Details Available
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center text-sm text-gray-700">
                              <Clock className="h-4 w-4 mr-2 text-blue-500" />
                              <span>Detailed timing information</span>
                            </div>
                            <div className="flex items-center text-sm text-gray-700">
                              <Plane className="h-4 w-4 mr-2 text-purple-500" />
                              <span>Aircraft type and airline details</span>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-center text-sm text-gray-700">
                              <DollarSign className="h-4 w-4 mr-2 text-green-500" />
                              <span>Comprehensive pricing breakdown</span>
                            </div>
                            <div className="flex items-center text-sm text-gray-700">
                              <Users className="h-4 w-4 mr-2 text-orange-500" />
                              <span>Multiple daily flight options</span>
                            </div>
                          </div>
                        </div>
                        {(flight.frequency || 1) > 1 && (
                          <div className="mt-3 pt-3 border-t border-green-200">
                            <div className="flex items-center gap-2 text-green-800">
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                              <span className="text-sm font-medium">
                                {flight.frequency || 1} flight options available daily
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      <div className="flex justify-between items-center pt-3">
                        {flight.from && selectedDestination?.city.name ? (
                          <TripBookingLink 
                            fromCity={flight.from}
                            toCity={selectedDestination.city.name}
                            departureDate={searchData?.departureDate || new Date().toISOString().split('T')[0]}
                            returnDate={searchData?.returnDate}
                          >
                            Book Flight
                          </TripBookingLink>
                        ) : (
                          <Button 
                            variant="default"
                            size="sm"
                            disabled
                            title={`Missing data - From: ${flight.from || 'N/A'}, To: ${selectedDestination?.city.name || 'N/A'}`}
                          >
                            Book Flight
                          </Button>
                        )}
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            const flightKey = `${flight.from}-${selectedDestination?.city.name}`;
                            setExpandedFlights(prev => ({
                              ...prev,
                              [flightKey]: !prev[flightKey]
                            }));
                          }}
                        >
                          {expandedFlights[`${flight.from}-${selectedDestination?.city.name}`] ? (
                            <>
                              <ChevronUp className="h-4 w-4 mr-1" />
                              Hide Options
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-4 w-4 mr-1" />
                              More Options
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                  
                  {/* Detailed Flight Options */}
                  {expandedFlights[`${flight.from}-${selectedDestination?.city.name}`] && 
                   flight.from && selectedDestination?.city.name && (
                    <DetailedFlightOptions 
                      fromCity={flight.from} 
                      toCity={selectedDestination.city.name}
                      searchData={searchData}
                    />
                  )}
                </Card>
                );
              })}
            </div>
          ) : (
            <Card className="bg-white shadow-md">
              <CardContent className="p-8 text-center">
                <Plane className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No flight information available for this destination</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Hotel Information */}{/* 
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-6">🏨 Hotel Information</h2>
          
          {enhancedHotels.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {enhancedHotels.map((hotel: any, index: number) => (
                <Card key={index} className="bg-white shadow-md hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <CardTitle className="text-lg text-gray-900 line-clamp-2">
                          {hotel.name}
                        </CardTitle>
                        <div className="flex items-center gap-2 mt-1">
                          <Star className="h-4 w-4 text-yellow-500" />
                          <span className="text-sm text-gray-600">{hotel.rating || 'N/A'}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-bold text-green-600">
                          ${hotel.price || 'N/A'}
                        </div>
                        <div className="text-sm text-gray-500">per night</div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-3">
                      {hotel.address && (
                        <div className="flex items-start gap-2 text-sm">
                          <MapPin className="h-4 w-4 text-gray-500 mt-0.5 flex-shrink-0" />
                          <span className="text-gray-700 line-clamp-2">{hotel.address}</span>
                        </div>
                      )}
                      
                      {hotel.amenities && hotel.amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {hotel.amenities.slice(0, 3).map((amenity: string, amenityIndex: number) => (
                            <Badge key={amenityIndex} variant="secondary" className="text-xs">
                              {amenity}
                            </Badge>
                          ))}
                          {hotel.amenities.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{hotel.amenities.length - 3} more
                            </Badge>
                          )}
                        </div>
                      )}
                      
                      <div className="flex gap-2 pt-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setSelectedHotel(hotel)}
                          className="flex-1"
                        >
                          View Details
                        </Button>
                        <TripBookingLink 
                          city={selectedDestination?.city.name || ''}
                          price={hotel.price || 0}
                          nights={7}
                          type="hotel"
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="bg-white shadow-md">
              <CardContent className="p-8 text-center">
                <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No hotel information available for this destination</p>
              </CardContent>
            </Card>
          )}
        </div> */}

        {/* Destination Trip Share */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-6">🌍 Share This Destination</h2>
          <DestinationTripShare destination={selectedDestination} />
        </div>

        {/* Collaborative Features */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-6">👥 Collaborative Features</h2>
          
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="bg-white shadow-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-600" />
                  Tag Friends
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CityTagger 
                  cityId={selectedDestination?.city?.id || 0}
                  cityName={selectedDestination?.city?.name || ''}
                />
              </CardContent>
            </Card>
            
            <Card className="bg-white shadow-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Heart className="h-5 w-5 text-red-600" />
                  Create Trip
                </CardTitle>
              </CardHeader>
              <CardContent>
                <TripTagger destinationName={selectedDestination?.city.name || ''} />
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Booking Confirmation */}
        <BookingConfirmation tripTagId={0} destinationName={selectedDestination?.city?.name || ''} />
      </div>

      {/* Hotel Details Modal */}
      {selectedHotel && (
        <HotelDetailsModal 
          hotel={selectedHotel} 
          onClose={() => setSelectedHotel(null)}
        />
      )}
    </div>
  );
}