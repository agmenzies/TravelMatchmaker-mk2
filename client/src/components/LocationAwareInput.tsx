import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Loader2, X } from 'lucide-react';
import { useGeolocation } from '@/hooks/use-geolocation';
import { findNearestAirport, AirportWithDistance } from '@/lib/airport-distance';
import { useToast } from '@/hooks/use-toast';
import { trackEvent } from '@/lib/analytics';

interface LocationAwareInputProps {
  onLocationSelect: (location: string) => void;
  currentValue?: string;
  disabled?: boolean;
  placeholder?: string;
}

export function LocationAwareInput({ 
  onLocationSelect, 
  currentValue = '', 
  disabled = false, 
  placeholder = 'Enter city name...' 
}: LocationAwareInputProps) {
  const [nearestAirport, setNearestAirport] = useState<AirportWithDistance | null>(null);
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const { coordinates, error, loading, getCurrentPosition, supported } = useGeolocation();
  const { toast } = useToast();

  useEffect(() => {
    // Show location prompt if no value is set and location is supported
    if (!currentValue && supported && !coordinates && !error) {
      setShowLocationPrompt(true);
    }
  }, [currentValue, supported, coordinates, error]);

  useEffect(() => {
    if (coordinates && !nearestAirport) {
      findNearestAirport(coordinates).then(airport => {
        if (airport) {
          setNearestAirport(airport);
          
          // Track location usage
          trackEvent('location_detected', 'geolocation', `${airport.city}, ${airport.country}`);
          
          toast({
            title: "Location detected",
            description: `Found ${airport.name} (${airport.code}) - ${airport.distance}km away`,
            duration: 5000,
          });
        }
      });
    }
  }, [coordinates, nearestAirport, toast]);

  const handleGetLocation = () => {
    setIsGettingLocation(true);
    setShowLocationPrompt(false);
    
    trackEvent('location_requested', 'geolocation', 'user_initiated');
    
    getCurrentPosition();
    
    setTimeout(() => {
      setIsGettingLocation(false);
    }, 15000); // Stop loading after 15 seconds
  };

  const handleRetryLocation = () => {
    // Reset error state and try again
    setNearestAirport(null);
    setShowLocationPrompt(true);
  };

  const handleUseNearestAirport = () => {
    if (nearestAirport) {
      const locationString = `${nearestAirport.city}, ${nearestAirport.country} (${nearestAirport.code})`;
      onLocationSelect(locationString);
      setShowLocationPrompt(false);
      
      trackEvent('location_airport_selected', 'geolocation', nearestAirport.code);
      
      toast({
        title: "Airport selected",
        description: `Using ${nearestAirport.name} as your departure point`,
        duration: 3000,
      });
    }
  };

  const handleDismissLocation = () => {
    setShowLocationPrompt(false);
    setNearestAirport(null);
    
    trackEvent('location_dismissed', 'geolocation', 'user_declined');
  };

  if (loading || isGettingLocation) {
    return (
      <div className="flex items-center space-x-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
        <span className="text-sm text-blue-700 dark:text-blue-300">Getting your location...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3">
        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
          <div className="flex items-center space-x-2 mb-2">
            <MapPin className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-medium text-amber-700 dark:text-amber-300">Location Detection Failed</span>
          </div>
          <p className="text-sm text-amber-700 dark:text-amber-300 mb-3">{error}</p>
          
          <div className="flex items-center space-x-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleRetryLocation}
              disabled={disabled}
            >
              Try Again
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleDismissLocation}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        <div className="text-sm text-gray-600 dark:text-gray-400 text-center">
          Or enter your departure city manually below
        </div>
      </div>
    );
  }

  if (showLocationPrompt && !currentValue) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
          <div className="flex items-center space-x-2">
            <MapPin className="h-4 w-4 text-green-600" />
            <span className="text-sm text-green-700 dark:text-green-300">
              Want to use your nearest airport?
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleGetLocation}
              disabled={disabled}
            >
              Find Nearest
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleDismissLocation}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        <div className="text-sm text-gray-600 dark:text-gray-400 text-center">
          Or enter your departure city manually below
        </div>
      </div>
    );
  }

  if (nearestAirport && !currentValue) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
          <div className="flex items-center space-x-2">
            <MapPin className="h-4 w-4 text-blue-600" />
            <div>
              <div className="text-sm font-medium text-blue-700 dark:text-blue-300">
                {nearestAirport.name} ({nearestAirport.code})
              </div>
              <div className="text-xs text-blue-600 dark:text-blue-400">
                {nearestAirport.city}, {nearestAirport.country} • {nearestAirport.distance}km away
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleUseNearestAirport}
              disabled={disabled}
            >
              Use This Airport
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleDismissLocation}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        <div className="text-sm text-gray-600 dark:text-gray-400 text-center">
          Or enter a different departure city below
        </div>
      </div>
    );
  }

  return null;
}