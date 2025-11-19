import React from 'react';
import { MapPin, Clock, Plane, Star, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getCurrencySymbolFromCache } from '@/hooks/use-currency';


// Comprehensive city-specific hero images
const getCityImage = (cityName: string) => {
  const cityImages: { [key: string]: string } = {
    // Major European Cities
    "Vienna": "https://images.unsplash.com/photo-1516550893923-42d4e7ba617b?w=400&h=300&fit=crop&q=80&auto=format", // Schönbrunn Palace
    "Paris": "https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=400&h=300&fit=crop&q=80&auto=format", // Eiffel Tower
    "London": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=400&h=300&fit=crop&q=80&auto=format", // Big Ben
    "Barcelona": "https://images.unsplash.com/photo-1523531294919-4bcd7c65e216?w=400&h=300&fit=crop&q=80&auto=format", // Sagrada Familia
    "Rome": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=400&h=300&fit=crop&q=80&auto=format", // Colosseum
    "Amsterdam": "https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=400&h=300&fit=crop&q=80&auto=format", // Canals
    "Berlin": "https://images.unsplash.com/photo-1587330979521-68382340e0c6?w=400&h=300&fit=crop&q=80&auto=format", // Brandenburg Gate
    "Madrid": "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=400&h=300&fit=crop&q=80&auto=format", // Royal Palace
    "Zurich": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop&q=80&auto=format", // Lake and Alps
    "Munich": "https://images.unsplash.com/photo-1595867725318-db8fcb2322c4?w=400&h=300&fit=crop&q=80&auto=format", // Marienplatz
    "Stockholm": "https://images.unsplash.com/photo-1509356843151-3e7d96241e11?w=400&h=300&fit=crop&q=80&auto=format", // Gamla Stan
    "Copenhagen": "https://images.unsplash.com/photo-1513622470522-26c3c8a854bc?w=400&h=300&fit=crop&q=80&auto=format", // Nyhavn
    "Oslo": "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=300&fit=crop&q=80&auto=format", // Opera House
    "Edinburgh": "https://images.unsplash.com/photo-1541959833400-049d37f98ccd?w=400&h=300&fit=crop&q=80&auto=format", // Castle
    "Dublin": "https://images.unsplash.com/photo-1549918864-48ac978761a4?w=400&h=300&fit=crop&q=80&auto=format", // Ha'penny Bridge
    "Florence": "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=400&h=300&fit=crop&q=80&auto=format", // Duomo
    "Venice": "https://images.unsplash.com/photo-1514890547357-a9ee288728e0?w=400&h=300&fit=crop&q=80&auto=format", // Grand Canal
    "Prague": "https://images.unsplash.com/photo-1541849546-216549ae216d?w=400&h=300&fit=crop&q=80&auto=format", // Charles Bridge
    "Budapest": "https://images.unsplash.com/photo-1541567680020-2b7b8a6b8c5c?w=400&h=300&fit=crop&q=80&auto=format", // Parliament
    "Warsaw": "https://images.unsplash.com/photo-1544804526-1f8e6b53f4a9?w=400&h=300&fit=crop&q=80&auto=format", // Old Town
    "Brussels": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=300&fit=crop&q=80&auto=format", // Grand Place
    "Lisbon": "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=400&h=300&fit=crop&q=80&auto=format", // Tram and hills
    "Helsinki": "https://images.unsplash.com/photo-1539650116574-75c0c6d4d6d7?w=400&h=300&fit=crop&q=80&auto=format", // Cathedral
    "Reykjavik": "https://images.unsplash.com/photo-1539650116574-75c0c6d4d6d7?w=400&h=300&fit=crop&q=80&auto=format", // Hallgrimskirkja
    "Geneva": "https://images.unsplash.com/photo-1540979388789-6cee28a1cdc9?w=400&h=300&fit=crop&q=80&auto=format", // Lake and Jet
    "Frankfurt": "https://images.unsplash.com/photo-1560969184-10fe8719e047?w=400&h=300&fit=crop&q=80&auto=format", // Financial district
    "Milan": "https://images.unsplash.com/photo-1513581166391-887a96ddeafd?w=400&h=300&fit=crop&q=80&auto=format", // Duomo
    "Naples": "https://images.unsplash.com/photo-1544737151525-6cd131b78331?w=400&h=300&fit=crop&q=80&auto=format", // Bay and Vesuvius
    "Krakow": "https://images.unsplash.com/photo-1544802189-4f2f5c81634e?w=400&h=300&fit=crop&q=80&auto=format", // Main Square
    
    // Asian Cities
    "Tokyo": "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=400&h=300&fit=crop&q=80&auto=format", // Shibuya skyline
    "Singapore": "https://images.unsplash.com/photo-1525625293386-3f8f99389edd?w=400&h=300&fit=crop&q=80&auto=format", // Marina Bay Sands
    "Hong Kong": "https://images.unsplash.com/photo-1536599018102-9f803c140fc1?w=400&h=300&fit=crop&q=80&auto=format", // Victoria Harbor
    "Bangkok": "https://images.unsplash.com/photo-1508009603885-50cf7c579365?w=400&h=300&fit=crop&q=80&auto=format", // Grand Palace
    "Dubai": "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=400&h=300&fit=crop&q=80&auto=format", // Burj Khalifa
    "Seoul": "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400&h=300&fit=crop&q=80&auto=format", // Gyeongbokgung
    "Beijing": "https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=400&h=300&fit=crop&q=80&auto=format", // Forbidden City
    "Shanghai": "https://images.unsplash.com/photo-1545893835-abaa50cbe628?w=400&h=300&fit=crop&q=80&auto=format", // Bund skyline
    "Kuala Lumpur": "https://images.unsplash.com/photo-1596422846543-75c6fc197f07?w=400&h=300&fit=crop&q=80&auto=format", // Petronas Towers
    "Mumbai": "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=400&h=300&fit=crop&q=80&auto=format", // Gateway of India
    "Delhi": "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=400&h=300&fit=crop&q=80&auto=format", // Red Fort
    "Jakarta": "https://images.unsplash.com/photo-1555212697-194d092e3b8f?w=400&h=300&fit=crop&q=80&auto=format", // National Monument
    "Manila": "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=300&fit=crop&q=80&auto=format", // Skyline
    "Ho Chi Minh City": "https://images.unsplash.com/photo-1583417319070-4a69db38a482?w=400&h=300&fit=crop&q=80&auto=format", // Notre Dame Cathedral
    "Hanoi": "https://images.unsplash.com/photo-1509356843151-3e7d96241e11?w=400&h=300&fit=crop&q=80&auto=format", // Hoan Kiem Lake
    "Doha": "https://images.unsplash.com/photo-1539650116574-75c0c6d4d6d7?w=400&h=300&fit=crop&q=80&auto=format", // Corniche
    "Kuwait City": "https://images.unsplash.com/photo-1544802189-4f2f5c81634e?w=400&h=300&fit=crop&q=80&auto=format", // Kuwait Towers
    "Riyadh": "https://images.unsplash.com/photo-1544737151525-6cd131b78331?w=400&h=300&fit=crop&q=80&auto=format", // Kingdom Tower
    "Tel Aviv": "https://images.unsplash.com/photo-1544804526-1f8e6b53f4a9?w=400&h=300&fit=crop&q=80&auto=format", // Beach and skyline
    "Istanbul": "https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?w=400&h=300&fit=crop&q=80&auto=format", // Hagia Sophia
    
    // North American Cities
    "New York": "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=400&h=300&fit=crop&q=80&auto=format", // Manhattan skyline
    "Los Angeles": "https://images.unsplash.com/photo-1444927714506-8492d94b5ba0?w=400&h=300&fit=crop&q=80&auto=format", // Hollywood sign
    "Toronto": "https://images.unsplash.com/photo-1517935706615-2717063c2225?w=400&h=300&fit=crop&q=80&auto=format", // CN Tower
    "Chicago": "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=400&h=300&fit=crop&q=80&auto=format", // Skyline
    "San Francisco": "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?w=400&h=300&fit=crop&q=80&auto=format", // Golden Gate
    "Vancouver": "https://images.unsplash.com/photo-1549924231-f129b911e442?w=400&h=300&fit=crop&q=80&auto=format", // Mountains and harbor
    "Montreal": "https://images.unsplash.com/photo-1517935706615-2717063c2225?w=400&h=300&fit=crop&q=80&auto=format", // Old Montreal
    "Boston": "https://images.unsplash.com/photo-1516052250374-bab13bf872f2?w=400&h=300&fit=crop&q=80&auto=format", // Harbor
    "Miami": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop&q=80&auto=format", // Art Deco
    "Las Vegas": "https://images.unsplash.com/photo-1605833556294-ea5c7a74f57d?w=400&h=300&fit=crop&q=80&auto=format", // Strip
    "Washington": "https://images.unsplash.com/photo-1552832232-75d6b04bed6d?w=400&h=300&fit=crop&q=80&auto=format", // Capitol
    "Seattle": "https://images.unsplash.com/photo-1541698444083-023c97d3f4b6?w=400&h=300&fit=crop&q=80&auto=format", // Space Needle
    "Denver": "https://images.unsplash.com/photo-1619856699906-09e1f58c98b1?w=400&h=300&fit=crop&q=80&auto=format", // Skyline with Rockies
    "Atlanta": "https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=400&h=300&fit=crop&q=80&auto=format", // Downtown
    "Phoenix": "https://images.unsplash.com/photo-1544804526-1f8e6b53f4a9?w=400&h=300&fit=crop&q=80&auto=format", // Desert skyline
    "Dallas": "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=400&h=300&fit=crop&q=80&auto=format", // Downtown
    "Houston": "https://images.unsplash.com/photo-1577450375475-c0f5b4d945b3?w=400&h=300&fit=crop&q=80&auto=format", // Downtown
    "Philadelphia": "https://images.unsplash.com/photo-1539650116574-75c0c6d4d6d7?w=400&h=300&fit=crop&q=80&auto=format", // Liberty Bell area
    
    // South American Cities
    "São Paulo": "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=300&fit=crop&q=80&auto=format",
    "Rio de Janeiro": "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?w=400&h=300&fit=crop&q=80&auto=format", // Christ the Redeemer
    "Buenos Aires": "https://images.unsplash.com/photo-1589909202802-8b4e5d0d6318?w=400&h=300&fit=crop&q=80&auto=format", // Obelisk
    "Lima": "https://images.unsplash.com/photo-1531968455001-5c5272a41129?w=400&h=300&fit=crop&q=80&auto=format", // Historic center
    "Bogotá": "https://images.unsplash.com/photo-1551632436-cbf8dd35adfa?w=400&h=300&fit=crop&q=80&auto=format", // Monserrate
    "Santiago": "https://images.unsplash.com/photo-1555212697-194d092e3b8f?w=400&h=300&fit=crop&q=80&auto=format", // Andes backdrop
    
    // African Cities  
    "Cape Town": "https://images.unsplash.com/photo-1580060839134-75a5edca2e99?w=400&h=300&fit=crop&q=80&auto=format", // Table Mountain
    "Cairo": "https://images.unsplash.com/photo-1539650116574-75c0c6d4d6d7?w=400&h=300&fit=crop&q=80&auto=format", // Pyramids
    "Johannesburg": "https://images.unsplash.com/photo-1544804526-1f8e6b53f4a9?w=400&h=300&fit=crop&q=80&auto=format", // Skyline
    "Nairobi": "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=400&h=300&fit=crop&q=80&auto=format", // City center
    "Marrakech": "https://images.unsplash.com/photo-1539650116574-75c0c6d4d6d7?w=400&h=300&fit=crop&q=80&auto=format", // Koutoubia
    "Casablanca": "https://images.unsplash.com/photo-1544804526-1f8e6b53f4a9?w=400&h=300&fit=crop&q=80&auto=format", // Hassan II Mosque
    
    // Oceanian Cities
    "Sydney": "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop&q=80&auto=format", // Opera House
    "Melbourne": "https://images.unsplash.com/photo-1514395462725-fb4566210144?w=400&h=300&fit=crop&q=80&auto=format", // Federation Square
    "Brisbane": "https://images.unsplash.com/photo-1544804526-1f8e6b53f4a9?w=400&h=300&fit=crop&q=80&auto=format", // River city
    "Perth": "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=400&h=300&fit=crop&q=80&auto=format", // Kings Park
    "Auckland": "https://images.unsplash.com/photo-1507699622108-4be3abd695ad?w=400&h=300&fit=crop&q=80&auto=format", // Harbor Bridge
    "Wellington": "https://images.unsplash.com/photo-1509356843151-3e7d96241e11?w=400&h=300&fit=crop&q=80&auto=format", // Wellington Harbor
  };

  return cityImages[cityName] || `https://source.unsplash.com/400x300/?${encodeURIComponent(cityName + ' city skyline landmark')}&auto=format&fit=crop`;
};


// Layout Option 1: Hero Image Card with Overlay Information
export const HeroImageCard = ({ destination, onViewDetails }: any) => {
  const lowestPrice = Math.min(...destination.flights.map((f: any) => f.price));
  const currency = destination.flights[0]?.currency || '£';
  const cityCount = new Set(destination.flights.map((f: any) => f.from)).size;

  // Shared helper (outside any component)
  const symbolForCity = (
    from: string,
    currencyData?: Record<string, { code: string; symbol: string; name: string }>,
    fallback = '£'
  ) => {
    const city = String(from || '').split(',')[0].trim();
    return getCurrencySymbolFromCache(city, currencyData, fallback);
  };
  
  return (
    <div className="group relative bg-white rounded-xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1">
      {/* Synthetic Data Indicator */}
      {destination.synthetic && (
        <div className="absolute top-2 right-2 z-10 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
          *
        </div>
      )}
      {/* Hero Image with Gradient Overlay */}
      <div className="relative h-48 bg-gradient-to-br from-blue-400 via-purple-500 to-pink-500">
        <img 
          src={`/api/hero-image?city=${encodeURIComponent(destination.city?.name || '')}&country=${encodeURIComponent(destination.city?.country || '')}`}
          alt={destination.city?.name}
          className="w-full h-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        
        {/* City Information Overlay */}
        <div className="absolute bottom-4 left-4 text-white">
          <h3 className="text-xl font-bold mb-1">{destination.city?.name}</h3>
          <p className="text-sm opacity-90 flex items-center">
            <MapPin className="w-3 h-3 mr-1" />
            {destination.city?.country}
          </p>
        </div>
      </div>
      
      {/* Compact Flight Summary */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-gray-600 flex items-center">
            <Plane className="w-4 h-4 mr-1" />
            From {cityCount} cities
          </span>
          <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
            Direct flights
          </span>
        </div>
        
        {/* Flight Preview with Price Per City Layout */}
        <div className="space-y-2 mb-4">
          {destination.flights.slice(0, 2).map((flight: any, idx: number) => {
            // Format duration to hours only
            const formatDuration = (duration: string) => {
              const match = duration.match(/(\d+)h?\s*(\d+)?m?/);
              if (match) {
                const hours = parseInt(match[1]) || 0;
                const minutes = parseInt(match[2]) || 0;
                const totalHours = Math.round(hours + minutes / 60);
                return totalHours === 1 ? '1hr' : `${totalHours}hrs`;
              }
              return duration;
            };
            
            return (
              <div key={idx} className="flex items-center justify-between text-sm bg-gray-50 p-2 rounded">
                <span className="text-gray-700 font-medium">{flight.from}</span>
                <span className="text-blue-600 font-semibold">
                  {symbolForCity(flight.from)}
                  {Math.round(flight.price)}
                </span>
                <span className="text-gray-500 text-xs">{formatDuration(flight.duration)}</span>
              </div>
            );
          })}
          {destination.flights.length == 3 && (
            <div className="text-xs text-gray-500 text-center">
              +{destination.flights.length - 2} more city
            </div>
          )}
          {destination.flights.length > 3 && (
            <div className="text-xs text-gray-500 text-center">
              +{destination.flights.length - 2} more cities
            </div>
          )}
        </div>
        
        <Button 
          onClick={() => onViewDetails(destination)}
          className="w-full bg-blue-600 hover:bg-blue-700"
        >
          View Details
        </Button>
      </div>
    </div>
  );
};

// Layout Option 2: Minimal Card with Smart Information Grouping
export const MinimalSmartCard = ({ destination, onViewDetails }: any) => {
  const priceRange = {
    min: Math.min(...destination.flights.map((f: any) => f.price)),
    max: Math.max(...destination.flights.map((f: any) => f.price))
  };
  const currency = destination.flights[0]?.currency || '£';
  const avgDuration = destination.flights.reduce((sum: number, f: any) => {
    const match = f.duration.match(/(\d+)h?\s*(\d+)?m?/);
    if (match) {
      const hours = parseInt(match[1]) || 0;
      const minutes = parseInt(match[2]) || 0;
      return sum + hours * 60 + minutes;
    }
    return sum + 60; // fallback
  }, 0) / destination.flights.length;
  const roundedHours = Math.round(avgDuration / 60);

  return (
    <div className="relative bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all duration-200 p-4">
      {/* Synthetic Data Indicator */}
      {destination.synthetic && (
        <div className="absolute top-2 right-2 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
          *
        </div>
      )}
      {/* Header with Image and Basic Info */}
      <div className="flex items-start space-x-3 mb-3">
        <div className="w-16 h-16 rounded-lg overflow-hidden bg-gradient-to-br from-blue-400 to-purple-500 flex-shrink-0">
          <img 
            src={`/api/hero-image?city=${encodeURIComponent(destination.city?.name || '')}&country=${encodeURIComponent(destination.city?.country || '')}`}            
            alt={destination.city?.name}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">{destination.city?.name}</h3>
          <p className="text-sm text-gray-500">{destination.city?.country}</p>
          <div className="flex items-center space-x-4 mt-1 text-xs text-gray-600">
            <span className="flex items-center">
              <Clock className="w-3 h-3 mr-1" />
              {roundedHours === 1 ? '1 hour' : `${roundedHours} hours`} avg
            </span>
            <span className="flex items-center">
              <Users className="w-3 h-3 mr-1" />
              {destination.flights.length} options
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold text-blue-600">
            {currency}{priceRange.min}
            {priceRange.min !== priceRange.max && <span className="text-sm text-gray-500">-{priceRange.max}</span>}
          </div>
          <div className="text-xs text-gray-500">per person</div>
        </div>
      </div>
      
      {/* Action Button */}
      <Button 
        onClick={() => onViewDetails(destination)}
        variant="outline" 
        className="w-full border-blue-200 text-blue-600 hover:bg-blue-50"
      >
        View Details & Book
      </Button>
    </div>
  );
};

// Layout Option 3: Instagram-style Feed Card
export const FeedStyleCard = ({ destination, onViewDetails }: any) => {
  const lowestPrice = Math.min(...destination.flights.map((f: any) => f.price));
  const currency = destination.flights[0]?.currency || '£';
  const bestFlight = destination.flights.find((f: any) => f.price === lowestPrice);

  return (
    <div className="relative bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-lg transition-all duration-300">
      {/* Synthetic Data Indicator */}
      {destination.synthetic && (
        <div className="absolute top-2 right-2 z-20 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
          *
        </div>
      )}
      
      {/* Square Image */}
      <div className="aspect-square relative bg-gradient-to-br from-indigo-400 via-purple-400 to-pink-400">
        <img 
          src={`/api/hero-image?city=${encodeURIComponent(destination.city?.name || '')}&country=${encodeURIComponent(destination.city?.country || '')}`}
          alt={destination.city?.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm rounded-full px-3 py-1">
          <span className="text-white text-sm font-medium">{destination.city?.name}</span>
        </div>
        <div className="absolute bottom-3 right-3 bg-white rounded-full px-3 py-1">
          <span className="text-sm font-bold text-gray-900">{currency}{lowestPrice}</span>
        </div>
      </div>
      
      {/* Content */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-gray-900">{destination.city?.country}</h3>
          <div className="flex items-center text-yellow-500">
            <Star className="w-4 h-4 fill-current" />
            <span className="text-sm ml-1">4.8</span>
          </div>
        </div>
        
        {bestFlight && (
          <p className="text-sm text-gray-600 mb-3">
            Best: {bestFlight.from} • {formatDurationToHours(bestFlight.duration)} • {bestFlight.airline}
          </p>
        )}
        
        <Button 
          onClick={() => onViewDetails(destination)}
          className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
        >
          Explore
        </Button>
      </div>
    </div>
  );
};

// Helper function to format duration to hours only
const formatDurationToHours = (duration: string): string => {
  if (!duration || duration === 'N/A') return 'N/A';
  
  const match = duration.match(/(\d+)h?\s*(\d+)?m?/);
  if (match) {
    const hours = parseInt(match[1]) || 0;
    const minutes = parseInt(match[2]) || 0;
    const totalHours = Math.round(hours + minutes / 60);
    return totalHours === 1 ? '1hr' : `${totalHours}hrs`;
  }
  
  return duration;
};

// Layout Option 4: Horizontal Compact Card
export const HorizontalCompactCard = ({ destination, onViewDetails, currencyData }: any) => {
  const lowestPrice = Math.min(...destination.flights.map((f: any) => f.price));
  
  const currency = destination.flights[0]?.currency || '£';
  
  // Helper function to get currency symbol for a city
  const symbolForCity = (from: string) => {
    const city = String(from || '').split(',')[0].trim();
    return getCurrencySymbolFromCache(city, currencyData, '£'); // default '£' if unknown
  };
  
  const shortestFlight = destination.flights.reduce((shortest: any, current: any) => {
    const currentMinutes = parseInt(current.duration.replace(/[^\d]/g, '')) || 999;
    const shortestMinutes = parseInt(shortest.duration.replace(/[^\d]/g, '')) || 999;
    return currentMinutes < shortestMinutes ? current : shortest;
  });

  return (
    <div className="relative bg-white rounded-xl border border-gray-200 hover:border-blue-300 hover:shadow-md transition-all duration-200 p-4">
      {/* Synthetic Data Indicator */}
      {destination.synthetic && (
        <div className="absolute top-2 right-2 bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
          *
        </div>
      )}
      
      <div className="flex items-center space-x-4">
        {/* City Image */}
        <div className="w-20 h-20 rounded-xl overflow-hidden bg-gradient-to-br from-blue-400 to-purple-500 flex-shrink-0">
          <img 
            src={`/api/hero-image?city=${encodeURIComponent(destination.city?.name || '')}&country=${encodeURIComponent(destination.city?.country || '')}`}
            alt={destination.city?.name}
            className="w-full h-full object-cover"
          />
        </div>
        
        {/* City Info */}
        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 truncate">{destination.city?.name}</h3>
          <p className="text-sm text-gray-500">{destination.city?.country}</p>
          <div className="flex items-center space-x-3 mt-1">
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
              From {shortestFlight.from}
            </span>
            <span className="text-xs text-gray-600">
              {formatDurationToHours(shortestFlight.duration)}
            </span>
          </div>
        </div>
        
        {/* Price Per City Layout */}
        <div className="text-right flex-shrink-0 min-w-0">
          <div className="text-xs text-gray-500 mb-1">From</div>
          <div className="space-y-1">
            {destination.flights.slice(0, 2).map((flight: any, idx: number) => (
              <div key={idx} className="flex items-center gap-2 text-xs">
                <span className="text-gray-600 min-w-0 truncate">{flight.from}</span>
                <span className="text-blue-600 font-semibold">
                  {symbolForCity(flight.from)}
                  {Math.round(flight.price)}
                </span>
              </div>
            ))}
            {destination.flights.length > 2 && (
              <div className="text-xs text-gray-400">+{destination.flights.length - 2} more</div>
            )}
          </div>
          <Button 
            onClick={() => onViewDetails(destination)}
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 mt-2 w-full"
          >
            Details
          </Button>
        </div>
      </div>
    </div>
  );
};