import { useState, useEffect } from 'react';

export interface GeolocationCoordinates {
  latitude: number;
  longitude: number;
}

export interface GeolocationState {
  coordinates: GeolocationCoordinates | null;
  error: string | null;
  loading: boolean;
  supported: boolean;
}

export const useGeolocation = () => {
  const [state, setState] = useState<GeolocationState>({
    coordinates: null,
    error: null,
    loading: false,
    supported: 'geolocation' in navigator
  });

  const getCurrentPosition = () => {
    if (!state.supported) {
      setState(prev => ({ ...prev, error: 'Geolocation is not supported by your browser' }));
      return;
    }

    setState(prev => ({ ...prev, loading: true, error: null }));

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setState({
          coordinates: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          },
          error: null,
          loading: false,
          supported: true
        });
      },
      (error) => {
        let errorMessage = 'Unable to retrieve your location';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location access denied by user';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location unavailable - try enabling GPS/location services, disabling VPN, or moving to a location with better signal';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out - please try again';
            break;
        }

        console.error('Geolocation error:', error);
        console.log('Error details:', {
          code: error.code,
          message: error.message,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          isSecureContext: window.isSecureContext
        });

        setState(prev => ({
          ...prev,
          error: errorMessage,
          loading: false
        }));
      },
      {
        enableHighAccuracy: false, // Try network-based location first (more reliable)
        timeout: 15000, // Increase timeout
        maximumAge: 600000 // 10 minutes cache
      }
    );
  };

  return {
    ...state,
    getCurrentPosition
  };
};