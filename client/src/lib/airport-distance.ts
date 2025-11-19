import { GeolocationCoordinates } from '@/hooks/use-geolocation';

export interface AirportWithDistance {
  name: string;
  code: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  distance: number;
}

// Haversine formula to calculate distance between two points on Earth
export const calculateDistance = (
  coord1: GeolocationCoordinates,
  coord2: { latitude: number; longitude: number }
): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = toRadians(coord2.latitude - coord1.latitude);
  const dLon = toRadians(coord2.longitude - coord1.longitude);
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(coord1.latitude)) * Math.cos(toRadians(coord2.latitude)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const toRadians = (degrees: number): number => {
  return degrees * (Math.PI / 180);
};

export const findNearestAirport = async (
  userLocation: GeolocationCoordinates
): Promise<AirportWithDistance | null> => {
  try {
    const response = await fetch('/api/airports/nearest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        latitude: userLocation.latitude,
        longitude: userLocation.longitude
      })
    });

    if (!response.ok) {
      throw new Error('Failed to find nearest airport');
    }

    const nearestAirport = await response.json();
    return nearestAirport;
  } catch (error) {
    console.error('Error finding nearest airport:', error);
    return null;
  }
};