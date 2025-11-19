/**
 * Optimized Destination Card Component
 * Consolidated and enhanced version of multiple destination card variants
 * Features lazy loading, image optimization, and efficient re-rendering
 */

import React, { memo, useMemo, useCallback, useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  MapPin, Plane, Clock, Star, Heart, ThumbsUp, 
  TrendingUp, Users, Calendar, DollarSign 
} from 'lucide-react';
import { useCurrency } from '@/hooks/use-currency';
import { useIntersectionObserver } from '@/hooks/use-intersection-observer';

// Types
interface FlightInfo {
  from: string;
  origin: string;
  price: string | number;
  currency: string;
  duration: string;
  airline: string;
  departureTime: string;
  arrivalTime: string;
  stops: number;
  flightNumber: string;
  aircraft?: string;
  alternativeFlights?: number;
}

interface DestinationData {
  id: string | number;
  city: {
    id: number;
    name: string;
    country: string;
    code: string;
    thumbnailUrl?: string;
    coordinates?: { latitude: number; longitude: number };
  };
  flights: FlightInfo[];
  averagePrice?: number;
  currency?: string;
  isFromAmadeus?: boolean;
  synthetic?: boolean;
  hotels?: any[];
  hotelBrands?: string[];
  votes?: Array<{ type: string; count: number }>;
  popularity?: number;
  trendingScore?: number;
}

interface OptimizedDestinationCardProps {
  destination: DestinationData;
  variant?: 'compact' | 'detailed' | 'voting' | 'collaborative';
  showVoting?: boolean;
  showBooking?: boolean;
  showMap?: boolean;
  onVote?: (destinationId: string | number, voteType: string) => void;
  onBook?: (destination: DestinationData) => void;
  onViewMap?: (destination: DestinationData) => void;
  className?: string;
  priority?: 'high' | 'normal' | 'low'; // For image loading priority
}

// Memoized sub-components for better performance
const FlightSummary = memo(({ flights, currency: defaultCurrency }: { 
  flights: FlightInfo[]; 
  currency?: string; 
}) => {
  const { formatPrice } = useCurrency();
  
  const { cheapestFlight, totalAlternatives } = useMemo(() => {
    if (!flights.length) return { cheapestFlight: null, totalAlternatives: 0 };
    
    const cheapest = flights.reduce((min, flight) => {
      const price = typeof flight.price === 'string' ? parseFloat(flight.price) : flight.price;
      const minPrice = typeof min.price === 'string' ? parseFloat(min.price) : min.price;
      return price < minPrice ? flight : min;
    });
    
    const alternatives = flights.reduce((sum, flight) => 
      sum + (flight.alternativeFlights || 0), 0
    );
    
    return { cheapestFlight: cheapest, totalAlternatives: alternatives };
  }, [flights]);

  if (!cheapestFlight) return null;

  const price = typeof cheapestFlight.price === 'string' 
    ? parseFloat(cheapestFlight.price) 
    : cheapestFlight.price;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Plane className="h-4 w-4 text-blue-500" />
          <span className="text-sm font-medium">
            {formatPrice(price, cheapestFlight.currency || defaultCurrency || 'USD')}
          </span>
        </div>
        <Badge variant="secondary" className="text-xs">
          {cheapestFlight.airline}
        </Badge>
      </div>
      
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {cheapestFlight.duration}
        </div>
        {cheapestFlight.stops === 0 && (
          <Badge variant="outline" className="text-xs">Direct</Badge>
        )}
        {totalAlternatives > 0 && (
          <span>+{totalAlternatives} more</span>
        )}
      </div>
    </div>
  );
});

const VotingControls = memo(({ 
  destinationId, 
  votes = [], 
  onVote 
}: { 
  destinationId: string | number;
  votes?: Array<{ type: string; count: number }>;
  onVote?: (id: string | number, type: string) => void;
}) => {
  const voteTypes = [
    { type: 'love', icon: Heart, color: 'text-red-500', label: 'Love' },
    { type: 'like', icon: ThumbsUp, color: 'text-blue-500', label: 'Like' },
    { type: 'interested', icon: Star, color: 'text-yellow-500', label: 'Maybe' },
  ];

  return (
    <div className="flex items-center gap-2">
      {voteTypes.map(({ type, icon: Icon, color, label }) => {
        const voteCount = votes.find(v => v.type === type)?.count || 0;
        
        return (
          <Button
            key={type}
            variant="ghost"
            size="sm"
            className={`flex items-center gap-1 h-8 ${color}`}
            onClick={() => onVote?.(destinationId, type)}
          >
            <Icon className="h-3 w-3" />
            <span className="text-xs">{voteCount}</span>
          </Button>
        );
      })}
    </div>
  );
});

const OptimizedImage = memo(({ 
  src, 
  alt, 
  priority = 'normal',
  className = '' 
}: { 
  src?: string; 
  alt: string; 
  priority?: 'high' | 'normal' | 'low';
  className?: string;
}) => {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  
  // Use intersection observer for lazy loading (except high priority)
  const { isIntersecting } = useIntersectionObserver(imgRef, {
    threshold: 0.1,
    rootMargin: '50px'
  });

  const shouldLoad = priority === 'high' || isIntersecting;

  const handleLoad = useCallback(() => setLoaded(true), []);
  const handleError = useCallback(() => setError(true), []);

  if (!src || error) {
    return (
      <div className={`bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center ${className}`}>
        <MapPin className="h-8 w-8 text-gray-400" />
      </div>
    );
  }

  return (
    <div ref={imgRef} className={`relative overflow-hidden ${className}`}>
      {shouldLoad && (
        <img
          src={src}
          alt={alt}
          loading={priority === 'high' ? 'eager' : 'lazy'}
          className={`w-full h-full object-cover transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={handleLoad}
          onError={handleError}
        />
      )}
      {!loaded && shouldLoad && (
        <div className="absolute inset-0 bg-gray-100 animate-pulse" />
      )}
    </div>
  );
});

// Main component
export const OptimizedDestinationCard = memo<OptimizedDestinationCardProps>(({
  destination,
  variant = 'detailed',
  showVoting = false,
  showBooking = true,
  showMap = false,
  onVote,
  onBook,
  onViewMap,
  className = '',
  priority = 'normal'
}) => {
  const { formatPrice } = useCurrency();
  
  // Memoize computed values
  const cardContent = useMemo(() => {
    const { city, flights, averagePrice, currency, votes, popularity } = destination;
    
    return {
      title: `${city.name}, ${city.country}`,
      subtitle: city.code,
      imageUrl: city.thumbnailUrl,
      hasFlights: flights && flights.length > 0,
      displayPrice: averagePrice ? formatPrice(averagePrice, currency || 'USD') : null,
      isAuthentic: destination.isFromAmadeus && !destination.synthetic,
      popularityScore: popularity || 0,
      totalVotes: votes?.reduce((sum, v) => sum + v.count, 0) || 0
    };
  }, [destination, formatPrice]);

  // Event handlers
  const handleBookClick = useCallback(() => {
    onBook?.(destination);
  }, [destination, onBook]);

  const handleMapClick = useCallback(() => {
    onViewMap?.(destination);
  }, [destination, onViewMap]);

  const handleVoteClick = useCallback((voteType: string) => {
    onVote?.(destination.id, voteType);
  }, [destination.id, onVote]);

  // Render variants
  const renderCompactVariant = () => (
    <Card className={`hover:shadow-md transition-shadow duration-200 ${className}`}>
      <div className="flex items-center p-4 gap-4">
        <OptimizedImage
          src={cardContent.imageUrl}
          alt={cardContent.title}
          priority={priority}
          className="w-16 h-16 rounded-lg flex-shrink-0"
        />
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-lg truncate">{cardContent.title}</h3>
            {cardContent.displayPrice && (
              <span className="font-bold text-green-600 whitespace-nowrap">
                {cardContent.displayPrice}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="outline" className="text-xs">{cardContent.subtitle}</Badge>
            {cardContent.isAuthentic && (
              <Badge variant="default" className="text-xs bg-green-100 text-green-700">
                Verified
              </Badge>
            )}
          </div>
          
          {cardContent.hasFlights && (
            <FlightSummary flights={destination.flights} currency={destination.currency} />
          )}
        </div>
        
        {showVoting && (
          <VotingControls
            destinationId={destination.id}
            votes={destination.votes}
            onVote={handleVoteClick}
          />
        )}
      </div>
    </Card>
  );

  const renderDetailedVariant = () => (
    <Card className={`hover:shadow-lg transition-all duration-300 ${className}`}>
      <div className="relative">
        <OptimizedImage
          src={cardContent.imageUrl}
          alt={cardContent.title}
          priority={priority}
          className="w-full h-48 rounded-t-lg"
        />
        
        {cardContent.isAuthentic && (
          <Badge className="absolute top-3 right-3 bg-green-600">
            Verified Data
          </Badge>
        )}
      </div>
      
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-xl">{cardContent.title}</CardTitle>
            <p className="text-muted-foreground text-sm mt-1">{cardContent.subtitle}</p>
          </div>
          {cardContent.displayPrice && (
            <div className="text-right">
              <p className="text-2xl font-bold text-green-600">{cardContent.displayPrice}</p>
              <p className="text-xs text-muted-foreground">avg. price</p>
            </div>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {cardContent.hasFlights && (
          <FlightSummary flights={destination.flights} currency={destination.currency} />
        )}
        
        {/* Additional info for detailed variant */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          {cardContent.popularityScore > 0 && (
            <div className="flex items-center gap-1">
              <TrendingUp className="h-4 w-4" />
              <span>Trending</span>
            </div>
          )}
          {cardContent.totalVotes > 0 && (
            <div className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              <span>{cardContent.totalVotes} votes</span>
            </div>
          )}
        </div>
        
        {showVoting && (
          <VotingControls
            destinationId={destination.id}
            votes={destination.votes}
            onVote={handleVoteClick}
          />
        )}
        
        <div className="flex gap-2 pt-2">
          {showBooking && (
            <Button 
              onClick={handleBookClick}
              className="flex-1"
              size="sm"
            >
              <Calendar className="h-4 w-4 mr-2" />
              Book Trip
            </Button>
          )}
          {showMap && (
            <Button 
              variant="outline" 
              onClick={handleMapClick}
              size="sm"
            >
              <MapPin className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  // Render based on variant
  switch (variant) {
    case 'compact':
      return renderCompactVariant();
    case 'voting':
    case 'collaborative':
      return renderDetailedVariant(); // Could be customized further
    default:
      return renderDetailedVariant();
  }
});

OptimizedDestinationCard.displayName = 'OptimizedDestinationCard';

// Custom hook for intersection observer
function useIntersectionObserver(
  ref: React.RefObject<Element>,
  options: IntersectionObserverInit = {}
) {
  const [isIntersecting, setIsIntersecting] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsIntersecting(entry.isIntersecting);
    }, options);

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [ref, options]);

  return { isIntersecting };
}