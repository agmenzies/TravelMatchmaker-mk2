// Open-source geocoding service using Nominatim (OpenStreetMap)
export interface GeocodingResult {
  name: string;
  lat: number;
  lng: number;
  display_name: string;
  country?: string;
  type: 'start' | 'destination';
  timestamp?: number;
}

export interface Connection {
  from: string;
  to: string;
  distance_km: number;
  coordinates: {
    start: { lat: number; lng: number };
    end: { lat: number; lng: number };
  };
}

export class GeocodingService {
  private static readonly NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org/search';
  private static readonly REQUEST_DELAY = 1000; // 1 second delay between requests
  private static cache = new Map<string, GeocodingResult>();
  private static readonly CACHE_EXPIRY = 24 * 60 * 60 * 1000; // 24 hours
  
  // Fallback coordinates for common cities when API fails
  private static readonly FALLBACK_COORDINATES: Record<string, { lat: number; lng: number; display_name: string }> = {
    'london': { lat: 51.5074, lng: -0.1278, display_name: 'London, United Kingdom' },
    'paris': { lat: 48.8566, lng: 2.3522, display_name: 'Paris, France' },
    'new york': { lat: 40.7128, lng: -74.0060, display_name: 'New York, United States' },
    'edinburgh': { lat: 55.9533, lng: -3.1883, display_name: 'Edinburgh, Scotland' },
    'manchester': { lat: 53.4808, lng: -2.2426, display_name: 'Manchester, United Kingdom' },
    'amsterdam': { lat: 52.3676, lng: 4.9041, display_name: 'Amsterdam, Netherlands' },
    'berlin': { lat: 52.5200, lng: 13.4050, display_name: 'Berlin, Germany' },
    'rome': { lat: 41.9028, lng: 12.4964, display_name: 'Rome, Italy' },
    'madrid': { lat: 40.4168, lng: -3.7038, display_name: 'Madrid, Spain' },
    'barcelona': { lat: 41.3851, lng: 2.1734, display_name: 'Barcelona, Spain' },
    'lisbon': { lat: 38.7223, lng: -9.1393, display_name: 'Lisbon, Portugal' },
    'dublin': { lat: 53.3498, lng: -6.2603, display_name: 'Dublin, Ireland' },
    'vienna': { lat: 48.2082, lng: 16.3738, display_name: 'Vienna, Austria' },
    'prague': { lat: 50.0755, lng: 14.4378, display_name: 'Prague, Czech Republic' },
    'budapest': { lat: 47.4979, lng: 19.0402, display_name: 'Budapest, Hungary' },
    'stockholm': { lat: 59.3293, lng: 18.0686, display_name: 'Stockholm, Sweden' },
    'copenhagen': { lat: 55.6761, lng: 12.5683, display_name: 'Copenhagen, Denmark' },
    'oslo': { lat: 59.9139, lng: 10.7522, display_name: 'Oslo, Norway' },
    'helsinki': { lat: 60.1699, lng: 24.9384, display_name: 'Helsinki, Finland' },
    'glasgow': { lat: 55.8642, lng: -4.2518, display_name: 'Glasgow, Scotland' },
    'birmingham': { lat: 52.4862, lng: -1.8904, display_name: 'Birmingham, United Kingdom' },
    'brussels': { lat: 50.8503, lng: 4.3517, display_name: 'Brussels, Belgium' },
    'zurich': { lat: 47.3769, lng: 8.5417, display_name: 'Zurich, Switzerland' },
    'warsaw': { lat: 52.2297, lng: 21.0122, display_name: 'Warsaw, Poland' },
    'florence': { lat: 43.7696, lng: 11.2558, display_name: 'Florence, Italy' },
    'venice': { lat: 45.4408, lng: 12.3155, display_name: 'Venice, Italy' },
    'milan': { lat: 45.4642, lng: 9.1900, display_name: 'Milan, Italy' },
    'lyon': { lat: 45.7640, lng: 4.8357, display_name: 'Lyon, France' },
    'marseille': { lat: 43.2965, lng: 5.3698, display_name: 'Marseille, France' },
    'cologne': { lat: 50.9375, lng: 6.9603, display_name: 'Cologne, Germany' },
    'chicago': { lat: 41.8781, lng: -87.6298, display_name: 'Chicago, United States' },
    'toronto': { lat: 43.6532, lng: -79.3832, display_name: 'Toronto, Canada' },
    'vancouver': { lat: 49.2827, lng: -123.1207, display_name: 'Vancouver, Canada' },
    'tokyo': { lat: 35.6762, lng: 139.6503, display_name: 'Tokyo, Japan' },
    'singapore': { lat: 1.3521, lng: 103.8198, display_name: 'Singapore' },
    'dubai': { lat: 25.2048, lng: 55.2708, display_name: 'Dubai, UAE' },
    'belfast': { lat: 54.5973, lng: -5.9301, display_name: 'Belfast, Northern Ireland' },
    'bergen': { lat: 60.3913, lng: 5.3221, display_name: 'Bergen, Norway' },
    'hamburg': { lat: 53.5511, lng: 9.9937, display_name: 'Hamburg, Germany' },
    'bremen': { lat: 53.0793, lng: 8.8017, display_name: 'Bremen, Germany' },
    'gdansk': { lat: 54.3520, lng: 18.6466, display_name: 'Gdansk, Poland' },
    'krakow': { lat: 50.0647, lng: 19.9450, display_name: 'Krakow, Poland' },
    'tallinn': { lat: 59.4370, lng: 24.7536, display_name: 'Tallinn, Estonia' },
    'riga': { lat: 56.9496, lng: 24.1052, display_name: 'Riga, Latvia' },
    'vilnius': { lat: 54.6872, lng: 25.2797, display_name: 'Vilnius, Lithuania' },
  };

  private static sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private static getCacheKey(cityName: string): string {
    return `geocode_${cityName.toLowerCase().trim()}`;
  }

  private static isCacheValid(timestamp: number): boolean {
    return Date.now() - timestamp < this.CACHE_EXPIRY;
  }

  /**
   * Geocode a city name using OpenStreetMap Nominatim API
   */
  static async geocodeCity(cityName: string): Promise<GeocodingResult | null> {
    const cacheKey = this.getCacheKey(cityName);

    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached && this.isCacheValid(cached.timestamp || 0)) {
      return cached;
    }

    // Normalize city name for better geocoding (remove airport codes, country details)
    const cleanCityName = cityName
      .split(',')[0]  // Take first part before comma
      .split('(')[0]  // Remove airport codes in parentheses
      .trim();

    console.log(`🗺️ Geocoding: "${cityName}" → cleaned: "${cleanCityName}"`);

    try {
      const params = new URLSearchParams({
        q: cleanCityName,
        format: 'json',
        addressdetails: '1',
        limit: '1',
        extratags: '1'
      });

      const response = await fetch(`${this.NOMINATIM_BASE_URL}?${params}`, {
        headers: {
          'User-Agent': 'HighFlyve-TravelApp/1.0'
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (!data || data.length === 0) {
        console.warn(`No geocoding results found for: ${cleanCityName}, checking fallback coordinates`);
        
        // Try fallback coordinates with better normalization
        const normalizedName = cleanCityName.toLowerCase().trim();
        const fallback = this.FALLBACK_COORDINATES[normalizedName];
        if (fallback) {
          console.log(`✅ Using fallback coordinates for: ${cityName} → ${cleanCityName}`);
          const result: GeocodingResult = {
            name: cleanCityName,
            lat: fallback.lat,
            lng: fallback.lng,
            display_name: fallback.display_name,
            type: 'destination',
            timestamp: Date.now()
          };
          this.cache.set(cacheKey, result);
          return result;
        }
        
        console.warn(`❌ No fallback coordinates found for: ${normalizedName}`);
        return null;
      }

      const result = data[0];
      const geocodingResult: GeocodingResult = {
        name: cityName,
        display_name: result.display_name,
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        type: 'destination' as const,
        timestamp: Date.now()
      };

      // Cache the result
      this.cache.set(cacheKey, geocodingResult);

      return geocodingResult;
    } catch (error) {
      console.warn(`Geocoding API unavailable for ${cityName}, using fallback coordinates`);
      
      // Try fallback coordinates immediately when network fails
      const normalizedName = cleanCityName.toLowerCase().trim();
      const fallback = this.FALLBACK_COORDINATES[normalizedName];
      if (fallback) {
        console.log(`✅ Using fallback coordinates for: ${cityName} → ${cleanCityName}`);
        const result: GeocodingResult = {
          name: cleanCityName,
          lat: fallback.lat,
          lng: fallback.lng,
          display_name: fallback.display_name,
          type: 'destination',
          timestamp: Date.now()
        };
        this.cache.set(cacheKey, result);
        return result;
      }
      
      console.warn(`❌ No fallback coordinates found for: ${normalizedName}`);
      return null;
    }
  }

  /**
   * Batch geocode multiple cities
   */
  static async geocodeCities(cityNames: string[]): Promise<GeocodingResult[]> {
    const promises = cityNames.map(city => this.geocodeCity(city));
    const results = await Promise.allSettled(promises);

    return results
      .filter((result): result is PromiseFulfilledResult<GeocodingResult> => 
        result.status === 'fulfilled' && result.value !== null
      )
      .map(result => result.value);
  }

  /**
   * Calculate great circle distance between two points using Haversine formula
   */
  static calculateDistance(
    lat1: number, 
    lng1: number, 
    lat2: number, 
    lng2: number
  ): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;

    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Create connections between starting points and destinations
   */
  static createConnections(
    startingPoints: GeocodingResult[],
    destinations: GeocodingResult[]
  ): Connection[] {
    const connections: Connection[] = [];

    console.log(`🗺️ GeocodingService: Creating connections from ${startingPoints.length} start points to ${destinations.length} destinations`);
    console.log(`🗺️ GeocodingService: Start points:`, startingPoints.map(p => p.name));
    console.log(`🗺️ GeocodingService: Destinations:`, destinations.map(p => p.name));

    startingPoints.forEach(start => {
      destinations.forEach(dest => {
        if (start.lat && start.lng && dest.lat && dest.lng) {
          const distance = this.calculateDistance(
            start.lat, start.lng,
            dest.lat, dest.lng
          );

          connections.push({
            from: start.name,
            to: dest.name,
            distance_km: Math.round(distance * 10) / 10, // Round to 1 decimal
            coordinates: {
              start: { lat: start.lat, lng: start.lng },
              end: { lat: dest.lat, lng: dest.lng }
            }
          });
        }
      });
    });

    console.log(`🗺️ GeocodingService: Created ${connections.length} connections`);
    return connections;
  }

  /**
   * Fallback coordinates for common cities when geocoding fails
   */
  private static getFallbackCoordinates(cityName: string): { lat: number; lng: number } | null {
    const fallbackCoords: Record<string, { lat: number; lng: number }> = {
      // Europe
      'London': { lat: 51.5074, lng: -0.1278 },
      'Paris': { lat: 48.8566, lng: 2.3522 },
      'Amsterdam': { lat: 52.3676, lng: 4.9041 },
      'Berlin': { lat: 52.5200, lng: 13.4050 },
      'Rome': { lat: 41.9028, lng: 12.4964 },
      'Barcelona': { lat: 41.3851, lng: 2.1734 },
      'Madrid': { lat: 40.4168, lng: -3.7038 },
      'Vienna': { lat: 48.2082, lng: 16.3738 },
      'Prague': { lat: 50.0755, lng: 14.4378 },
      'Budapest': { lat: 47.4979, lng: 19.0402 },
      'Edinburgh': { lat: 55.9533, lng: -3.1883 },
      'Manchester': { lat: 53.4808, lng: -2.2426 },
      'Glasgow': { lat: 55.8642, lng: -4.2518 },
      'Birmingham': { lat: 52.4862, lng: -1.8904 },

      // North America
      'New York': { lat: 40.7128, lng: -74.0060 },
      'Los Angeles': { lat: 34.0522, lng: -118.2437 },
      'Chicago': { lat: 41.8781, lng: -87.6298 },
      'Miami': { lat: 25.7617, lng: -80.1918 },
      'Toronto': { lat: 43.6532, lng: -79.3832 },
      'Vancouver': { lat: 49.2827, lng: -123.1207 },

      // Asia-Pacific
      'Tokyo': { lat: 35.6762, lng: 139.6503 },
      'Singapore': { lat: 1.3521, lng: 103.8198 },
      'Hong Kong': { lat: 22.3193, lng: 114.1694 },
      'Bangkok': { lat: 13.7563, lng: 100.5018 },
      'Seoul': { lat: 37.5665, lng: 126.9780 },
      'Sydney': { lat: -33.8688, lng: 151.2093 },
      'Melbourne': { lat: -37.8136, lng: 144.9631 },

      // Middle East & Africa
      'Dubai': { lat: 25.2048, lng: 55.2708 },
      'Doha': { lat: 25.2854, lng: 51.5310 },
      'Istanbul': { lat: 41.0082, lng: 28.9784 },
      'Cairo': { lat: 30.0444, lng: 31.2357 }
    };

    return fallbackCoords[cityName] || null;
  }

  /**
   * Convert lat/lng to Web Mercator projection (EPSG:3857)
   */
  static toWebMercator(lat: number, lng: number): { x: number; y: number } {
    const x = lng * 20037508.34 / 180;
    let y = Math.log(Math.tan((90 + lat) * Math.PI / 360)) / (Math.PI / 180);
    y = y * 20037508.34 / 180;

    return { x, y };
  }

  /**
   * Convert Web Mercator back to lat/lng
   */
  static fromWebMercator(x: number, y: number): { lat: number; lng: number } {
    const lng = (x / 20037508.34) * 180;
    let lat = (y / 20037508.34) * 180;
    lat = 180 / Math.PI * (2 * Math.atan(Math.exp(lat * Math.PI / 180)) - Math.PI / 2);

    return { lat, lng };
  }
}