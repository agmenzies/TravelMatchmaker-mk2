export class APIResponseOptimizer {
  private static instance: APIResponseOptimizer;
  private compressionCache = new Map<string, any>();
  private responseCache = new Map<string, { data: any; timestamp: number; ttl: number }>();

  // Priority airports for major cities (for deduplication)
  private readonly cityPrimaryAirports: { [key: string]: string } = {
    'london': 'LON', // Standard IATA city code for production API
    'new york': 'NYC', // Standard IATA city code for production API
    'paris': 'PAR', // Standard IATA city code for production API
    'tokyo': 'TYO', // Standard IATA city code for production API
    'milan': 'MIL', // Standard IATA city code for production API
    'berlin': 'BER',
    'chicago': 'CHI', // Standard IATA city code for production API
    'los angeles': 'LAX',
    'washington': 'WAS', // Standard IATA city code for production API
    'rome': 'ROM', // Standard IATA city code for production API
    'barcelona': 'BCN',
    'madrid': 'MAD',
    'amsterdam': 'AMS',
    'frankfurt': 'FRA',
    'munich': 'MUC',
    'vienna': 'VIE',
    'zurich': 'ZUR'
  };

  private constructor() {}

  static getInstance(): APIResponseOptimizer {
    if (!APIResponseOptimizer.instance) {
      APIResponseOptimizer.instance = new APIResponseOptimizer();
    }
    return APIResponseOptimizer.instance;
  }

  static optimizeSearchResponse(destinations: any[]): any {
    return {
      destinations: destinations.map(dest => ({
        id: dest.id,
        city: this.optimizeCityData(dest.city),
        country: dest.country,
        flights: this.optimizeFlightData(dest.flights),
        hotels: dest.hotels?.slice(0, 3), // Limit hotel results
        imageUrl: dest.imageUrl,
        summary: {
          minPrice: Math.min(...(dest.flights?.map((f: any) => f.price) || [0])),
          avgPrice: this.calculateAverage(dest.flights?.map((f: any) => f.price) || []),
          flightCount: dest.flights?.length || 0
        }
      })),
      metadata: {
        searchTime: Date.now(),
        totalResults: destinations.length,
        optimized: true
      }
    };
  }

  private static optimizeCityData(city: any): any {
    if (typeof city === 'string') return city;
    return {
      name: city.name,
      country: city.country,
      imageUrl: city.imageUrl
    };
  }

  private static optimizeFlightData(flights: any[]): any[] {
    if (!flights) return [];

    // Group flights by departure city and return best options
    const grouped = flights.reduce((acc, flight) => {
      const from = flight.from || flight.departure;
      if (!acc[from]) acc[from] = [];
      acc[from].push(flight);
      return acc;
    }, {});

    return Object.values(grouped).map((cityFlights: any) => {
      // Return cheapest and shortest flights
      const sorted = cityFlights.sort((a: any, b: any) => a.price - b.price);
      return sorted.slice(0, 2); // Top 2 options per city
    }).flat();
  }

  private static calculateAverage(numbers: number[]): number {
    if (!numbers.length) return 0;
    return numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
  }

  /**
   * Deduplicate and optimize city search results
   */
  optimizeCitySearchResults(cities: any[]): any[] {
    if (!cities || !Array.isArray(cities)) return cities;

    const cityMap = new Map<string, any>();

    cities.forEach(city => {
      const cityKey = `${city.name?.toLowerCase() || ''}-${city.country?.toLowerCase() || ''}`;
      const existing = cityMap.get(cityKey);

      if (!existing) {
        // First entry for this city
        const normalizedCityName = city.name?.toLowerCase().replace(/[^a-z\s]/g, '').trim();
        const primaryCode = this.cityPrimaryAirports[normalizedCityName] || city.code;

        cityMap.set(cityKey, {
          ...city,
          code: primaryCode,
          primaryCode,
          alternativeAirports: city.code !== primaryCode ? [city.code] : [],
          isOptimized: true
        });
      } else {
        // Additional airport for existing city
        if (existing.alternativeAirports && !existing.alternativeAirports.includes(city.code)) {
          existing.alternativeAirports.push(city.code);
        }

        // Update to primary airport if this is one
        const normalizedCityName = city.name?.toLowerCase().replace(/[^a-z\s]/g, '').trim();
        const primaryCode = this.cityPrimaryAirports[normalizedCityName];

        if (primaryCode && city.code === primaryCode) {
          existing.code = primaryCode;
          existing.primaryCode = primaryCode;
        }
      }
    });

    return Array.from(cityMap.values()).sort((a, b) => {
      // Sort by primary airports first, then alphabetically
      const aPrimary = Object.values(this.cityPrimaryAirports).includes(a.code);
      const bPrimary = Object.values(this.cityPrimaryAirports).includes(b.code);

      if (aPrimary && !bPrimary) return -1;
      if (bPrimary && !aPrimary) return 1;

      return (a.name || '').localeCompare(b.name || '');
    });
  }

  /**
   * Optimize API response for mobile devices
   */
  optimizeForMobile(data: any): any {
    if (!data) return data;

    // Reduce image sizes for mobile
    if (data.destinations && Array.isArray(data.destinations)) {
      return {
        ...data,
        destinations: data.destinations.map((dest: any) => ({
          ...dest,
          city: {
            ...dest.city,
            // Use smaller thumbnail for mobile
            thumbnailUrl: dest.city?.imageUrl ?
              dest.city.imageUrl.replace(/w_\d+/, 'w_400') : null
          }
        }))
      };
    }

    return data;
  }
}