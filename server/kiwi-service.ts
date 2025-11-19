/**
 * Kiwi.com Tequila API Service
 * Provides access to hundreds of airlines with free API access
 * Documentation: https://tequila.kiwi.com/portal/
 */

import fetch from 'node-fetch';

export interface KiwiFlightOffer {
  id: string;
  flyFrom: string;
  flyTo: string;
  cityFrom: string;
  cityTo: string;
  countryFrom: {
    code: string;
    name: string;
  };
  countryTo: {
    code: string;
    name: string;
  };
  price: number;
  airlines: string[];
  route: Array<{
    flyFrom: string;
    flyTo: string;
    airline: string;
    flight_no: number;
    dTime: number;
    aTime: number;
  }>;
  dTime: number;
  aTime: number;
  deep_link: string;
  duration: {
    total: number;
  };
  availability: {
    seats: number;
  };
}

export interface KiwiSearchResponse {
  data: KiwiFlightOffer[];
  _results: number;
  best_results: KiwiFlightOffer[];
  search_id: string;
}

export interface KiwiLocationResult {
  id: string;
  name: string;
  slug: string;
  code: string;
  type: string;
  location: {
    lat: number;
    lon: number;
  };
  city?: {
    id: string;
    name: string;
    code: string;
  };
  country?: {
    id: string;
    name: string;
    code: string;
  };
}

export interface KiwiRoute {
  flyFrom: string;
  flyTo: string;
  cityFrom: string;
  cityTo: string;
  countryFrom: {
    code: string;
    name: string;
  };
  countryTo: {
    code: string;
    name: string;
  };
  airlines: string[];
  price?: number;
  distance?: number;
  direct?: boolean;
}

export interface KiwiRoutesResponse {
  routes: KiwiRoute[];
  _results: number;
}

export class KiwiService {
  private baseUrl = 'https://tequila-api.kiwi.com';
  private apiKey: string;

  constructor() {
    // Using "picky" as free testing token - replace with actual API key for production
    this.apiKey = process.env.KIWI_API_KEY || 'picky';
  }

  /**
   * Search for flights from origin to any destination
   */
  async searchDestinations(
    origin: string,
    dateFrom: string,
    dateTo?: string,
    limit: number = 100
  ): Promise<KiwiFlightOffer[]> {
    try {
      console.log(`🥝 Kiwi: Searching destinations from ${origin} on ${dateFrom}`);
      
      const params = new URLSearchParams({
        fly_from: origin,
        fly_to: 'anywhere', // Search all destinations
        date_from: this.formatDate(dateFrom),
        date_to: dateTo ? this.formatDate(dateTo) : this.formatDate(dateFrom),
        flight_type: 'oneway',
        adults: '1',
        limit: limit.toString(),
        curr: 'USD',
        locale: 'en',
        partner: 'picky', // Required for free access
        sort: 'price' // Sort by price for best results
      });

      const response = await fetch(`${this.baseUrl}/v2/search?${params}`, {
        headers: {
          'apikey': this.apiKey,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        console.error(`🥝 Kiwi API error: ${response.status} ${response.statusText}`);
        return [];
      }

      const data = await response.json() as KiwiSearchResponse;
      console.log(`🥝 Kiwi: Found ${data.data?.length || 0} destinations from ${origin}`);
      
      return data.data || [];
    } catch (error) {
      console.error(`🥝 Kiwi service error for ${origin}:`, error);
      return [];
    }
  }

  /**
   * Search for specific route flights
   */
  async searchRoute(
    origin: string,
    destination: string,
    dateFrom: string,
    dateTo?: string
  ): Promise<KiwiFlightOffer[]> {
    try {
      const params = new URLSearchParams({
        fly_from: origin,
        fly_to: destination,
        date_from: this.formatDate(dateFrom),
        date_to: dateTo ? this.formatDate(dateTo) : this.formatDate(dateFrom),
        flight_type: 'oneway',
        adults: '1',
        limit: '50',
        curr: 'USD',
        locale: 'en',
        partner: 'picky',
        sort: 'price'
      });

      const response = await fetch(`${this.baseUrl}/v2/search?${params}`, {
        headers: {
          'apikey': this.apiKey,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        console.error(`🥝 Kiwi API error: ${response.status} ${response.statusText}`);
        return [];
      }

      const data = await response.json() as KiwiSearchResponse;
      return data.data || [];
    } catch (error) {
      console.error(`🥝 Kiwi service error for ${origin}-${destination}:`, error);
      return [];
    }
  }

  /**
   * Search for locations (airports/cities)
   */
  async searchLocations(query: string): Promise<KiwiLocationResult[]> {
    try {
      const params = new URLSearchParams({
        term: query,
        location_types: 'airport,city',
        limit: '10',
        active_only: 'true',
        sort: 'name'
      });

      const response = await fetch(`${this.baseUrl}/locations/query?${params}`, {
        headers: {
          'apikey': this.apiKey,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        console.error(`🥝 Kiwi locations API error: ${response.status} ${response.statusText}`);
        return [];
      }

      const data = await response.json() as { locations: KiwiLocationResult[] };
      return data.locations || [];
    } catch (error) {
      console.error(`🥝 Kiwi locations search error for ${query}:`, error);
      return [];
    }
  }

  /**
   * Convert flight offer to normalized format
   */
  normalizeFlightOffer(offer: KiwiFlightOffer): {
    provider: string;
    origin: string;
    destination: string;
    price: number;
    currency: string;
    departureTime: Date;
    arrivalTime: Date;
    duration: number;
    airline: string;
    confidence: number;
    deepLink: string;
    raw: any;
  } {
    return {
      provider: 'kiwi',
      origin: offer.flyFrom,
      destination: offer.flyTo,
      price: offer.price,
      currency: 'USD',
      departureTime: new Date(offer.dTime * 1000),
      arrivalTime: new Date(offer.aTime * 1000),
      duration: offer.duration?.total || 0,
      airline: offer.airlines[0] || 'Unknown',
      confidence: 0.85, // Good confidence for Kiwi data
      deepLink: offer.deep_link,
      raw: offer
    };
  }

  /**
   * Format date for Kiwi API (DD/MM/YYYY)
   */
  private formatDate(dateString: string): string {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }

  /**
   * Get all available routes from an airport (comprehensive route enumeration)
   * Using search endpoint with 'anywhere' destination instead of non-existent routes endpoint
   */
  async getRoutesFromAirport(airportCode: string): Promise<KiwiRoute[]> {
    try {
      console.log(`🥝 Kiwi: Fetching all routes from ${airportCode} using search endpoint`);
      
      // Use search endpoint with 'anywhere' destination for route enumeration
      const today = new Date();
      const searchDate = this.formatDate(today.toISOString().split('T')[0]);
      
      const params = new URLSearchParams({
        fly_from: airportCode,
        fly_to: 'anywhere',
        date_from: searchDate,
        date_to: searchDate,
        flight_type: 'oneway',
        adults: '1',
        limit: '1000',
        curr: 'USD',
        locale: 'en',
        partner: 'picky',
        sort: 'price'
      });

      const response = await fetch(`${this.baseUrl}/v2/search?${params}`, {
        headers: {
          'apikey': this.apiKey,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        console.error(`🥝 Kiwi search API error: ${response.status} ${response.statusText}`);
        return [];
      }

      const data = await response.json() as KiwiSearchResponse;
      console.log(`🥝 Kiwi: Found ${data.data?.length || 0} flight offers from ${airportCode}`);
      
      // Convert flight offers to route format
      const routes: KiwiRoute[] = (data.data || []).map(offer => ({
        flyFrom: offer.flyFrom,
        flyTo: offer.flyTo,
        cityFrom: offer.cityFrom,
        cityTo: offer.cityTo,
        countryFrom: offer.countryFrom,
        countryTo: offer.countryTo,
        airlines: offer.airlines,
        price: offer.price,
        distance: undefined,
        direct: offer.route?.length === 1
      }));
      
      console.log(`🥝 Kiwi: Converted to ${routes.length} route objects`);
      return routes;
    } catch (error) {
      console.error(`🥝 Kiwi routes service error for ${airportCode}:`, error);
      return [];
    }
  }

  /**
   * Get all destination codes reachable from an airport via routes API
   */
  async getDestinationCodesFromAirport(airportCode: string): Promise<Set<string>> {
    const routes = await this.getRoutesFromAirport(airportCode);
    const destinations = new Set<string>();
    
    routes.forEach(route => {
      if (route.flyTo && route.flyTo.length === 3) {
        destinations.add(route.flyTo.toUpperCase());
      }
    });
    
    return destinations;
  }

  /**
   * Get routes from multiple airports and find common destinations
   */
  async getCommonDestinationsFromRoutes(airportCodes: string[]): Promise<Set<string>> {
    console.log(`🥝 Kiwi: Finding common destinations from routes of ${airportCodes.join(', ')}`);
    
    if (airportCodes.length === 0) return new Set();
    
    const routePromises = airportCodes.map(code => this.getDestinationCodesFromAirport(code));
    const destinationSets = await Promise.all(routePromises);
    
    // Find intersection of all destination sets
    let commonDestinations = destinationSets[0] || new Set<string>();
    
    for (let i = 1; i < destinationSets.length; i++) {
      const intersection = new Set<string>();
      commonDestinations.forEach(dest => {
        if (destinationSets[i].has(dest)) {
          intersection.add(dest);
        }
      });
      commonDestinations = intersection;
    }
    
    console.log(`🥝 Kiwi: Found ${commonDestinations.size} common destinations from routes`);
    return commonDestinations;
  }

  /**
   * Extract destination IATA codes from search results
   */
  extractDestinationCodes(offers: KiwiFlightOffer[]): Set<string> {
    const destinations = new Set<string>();
    offers.forEach(offer => {
      if (offer.flyTo && offer.flyTo.length === 3) {
        destinations.add(offer.flyTo.toUpperCase());
      }
    });
    return destinations;
  }

  /**
   * Get best flight for each destination
   */
  getBestFlightPerDestination(offers: KiwiFlightOffer[]): Map<string, KiwiFlightOffer> {
    const bestFlights = new Map<string, KiwiFlightOffer>();
    
    offers.forEach(offer => {
      const destination = offer.flyTo;
      const existing = bestFlights.get(destination);
      
      if (!existing || offer.price < existing.price) {
        bestFlights.set(destination, offer);
      }
    });
    
    return bestFlights;
  }
}

// Export singleton instance
export const kiwiService = new KiwiService();