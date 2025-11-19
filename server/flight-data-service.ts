import { z } from "zod";

// Flight data interfaces
export interface FlightRoute {
  from: string;
  to: string;
  price: number;
  duration: string;
  airline?: string;
  direct: boolean;
}

export interface FlightSearchParams {
  departure: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
}

export interface FlightDataProvider {
  name: string;
  searchFlights(params: FlightSearchParams): Promise<FlightRoute[]>;
  getAirportInfo(code: string): Promise<any>;
}

// Mock Flight Provider for demonstration purposes
export class MockFlightProvider implements FlightDataProvider {
  name = "Mock Flight Data";
  private mockData: Map<string, FlightRoute[]> = new Map();
  
  constructor() {
    // Add some sample flight data for demonstration
    this.mockData.set("NYC-LON", [
      { from: "NYC", to: "LON", price: 599, duration: "7h 30m", airline: "British Airways", direct: true },
      { from: "NYC", to: "LON", price: 649, duration: "8h 15m", airline: "Virgin Atlantic", direct: true }
    ]);
    this.mockData.set("NYC-PAR", [
      { from: "NYC", to: "PAR", price: 629, duration: "7h 45m", airline: "Air France", direct: true },
      { from: "NYC", to: "PAR", price: 699, duration: "8h 30m", airline: "Delta", direct: true }
    ]);
    this.mockData.set("BOS-LON", [
      { from: "BOS", to: "LON", price: 549, duration: "6h 45m", airline: "British Airways", direct: true },
      { from: "BOS", to: "LON", price: 599, duration: "7h 20m", airline: "Virgin Atlantic", direct: true }
    ]);
    this.mockData.set("LAX-TOK", [
      { from: "LAX", to: "TOK", price: 799, duration: "11h 30m", airline: "Japan Airlines", direct: true },
      { from: "LAX", to: "TOK", price: 849, duration: "12h 15m", airline: "ANA", direct: true }
    ]);
  }

  async searchFlights(params: FlightSearchParams): Promise<FlightRoute[]> {
    const key = `${params.departure}-${params.destination}`;
    return this.mockData.get(key) || [];
  }

  async getAirportInfo(code: string): Promise<any> {
    return { code, name: `${code} International Airport` };
  }
}

// OpenSky Network API - Free real-time flight tracking
export class OpenSkyFlightProvider implements FlightDataProvider {
  name = "OpenSky Network";
  private baseUrl = "https://opensky-network.org/api";
  private lastRequestTime = 0;
  private minRequestInterval = 10000; // 10 seconds between requests
  
  async searchFlights(params: FlightSearchParams): Promise<FlightRoute[]> {
    // Rate limiting - don't make requests too frequently
    const now = Date.now();
    if (now - this.lastRequestTime < this.minRequestInterval) {
      console.log("OpenSky rate limited, skipping request");
      return [];
    }
    
    try {
      this.lastRequestTime = now;
      const response = await fetch(`${this.baseUrl}/states/all`);
      
      if (!response.ok) {
        throw new Error(`OpenSky API error: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Transform OpenSky data to our format (limited capability for commercial schedules)
      return this.transformOpenSkyData(data, params);
    } catch (error) {
      console.error('OpenSky API error:', error);
      return [];
    }
  }

  private transformOpenSkyData(data: any, params: FlightSearchParams): FlightRoute[] {
    // OpenSky provides real-time aircraft positions but not commercial flight schedules
    // This is mainly useful for real-time tracking, not route planning
    // For now, return empty array and use database fallback
    return [];
  }

  async getAirportInfo(code: string): Promise<any> {
    // OpenSky doesn't provide airport info, return null for database fallback
    return null;
  }
}

// AviationStack API - Commercial flight data
export class AviationStackProvider implements FlightDataProvider {
  name = "AviationStack";
  private baseUrl = "https://api.aviationstack.com/v1";
  private apiKey: string;
  
  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async searchFlights(params: FlightSearchParams): Promise<FlightRoute[]> {
    try {
      const response = await fetch(
        `${this.baseUrl}/flights?access_key=${this.apiKey}&dep_iata=${params.departure}&arr_iata=${params.destination}&flight_status=scheduled`,
        { headers: { 'Accept': 'application/json' } }
      );
      
      if (!response.ok) {
        throw new Error(`AviationStack API error: ${response.status}`);
      }
      
      const data = await response.json();
      return this.transformAviationStackData(data);
    } catch (error) {
      console.error('AviationStack API error:', error);
      return [];
    }
  }

  private transformAviationStackData(data: any): FlightRoute[] {
    if (!data.data || !Array.isArray(data.data)) {
      return [];
    }

    return data.data.map((flight: any) => ({
      from: flight.departure?.iata || '',
      to: flight.arrival?.iata || '',
      price: 0, // AviationStack doesn't provide pricing
      duration: this.calculateDuration(flight.departure?.scheduled, flight.arrival?.scheduled),
      airline: flight.airline?.name || '',
      direct: true // Assume direct flights from this API
    }));
  }

  private calculateDuration(departure: string, arrival: string): string {
    if (!departure || !arrival) return "N/A";
    
    const dep = new Date(departure);
    const arr = new Date(arrival);
    const durationMs = arr.getTime() - dep.getTime();
    const hours = Math.floor(durationMs / (1000 * 60 * 60));
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
    
    return `${hours}h ${minutes}m`;
  }

  async getAirportInfo(code: string): Promise<any> {
    try {
      const response = await fetch(
        `${this.baseUrl}/airports?access_key=${this.apiKey}&iata_code=${code}`,
        { headers: { 'Accept': 'application/json' } }
      );
      
      if (!response.ok) {
        throw new Error(`AviationStack API error: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('AviationStack airport info error:', error);
      return null;
    }
  }
}

// FlightAPI - Budget-friendly option
export class FlightAPIProvider implements FlightDataProvider {
  name = "FlightAPI";
  private baseUrl = "https://flightapi.io/api";
  private apiKey: string;
  
  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async searchFlights(params: FlightSearchParams): Promise<FlightRoute[]> {
    try {
      const response = await fetch(
        `${this.baseUrl}/flights?api_key=${this.apiKey}&departure=${params.departure}&arrival=${params.destination}&date=${params.departureDate}`,
        { headers: { 'Accept': 'application/json' } }
      );
      
      if (!response.ok) {
        throw new Error(`FlightAPI error: ${response.status}`);
      }
      
      const data = await response.json();
      return this.transformFlightAPIData(data);
    } catch (error) {
      console.error('FlightAPI error:', error);
      return [];
    }
  }

  private transformFlightAPIData(data: any): FlightRoute[] {
    if (!data.flights || !Array.isArray(data.flights)) {
      return [];
    }

    return data.flights.map((flight: any) => ({
      from: flight.departure_airport || '',
      to: flight.arrival_airport || '',
      price: parseFloat(flight.price) || 0,
      duration: flight.duration || "N/A",
      airline: flight.airline || '',
      direct: flight.stops === 0
    }));
  }

  async getAirportInfo(code: string): Promise<any> {
    try {
      const response = await fetch(
        `${this.baseUrl}/airports?api_key=${this.apiKey}&code=${code}`,
        { headers: { 'Accept': 'application/json' } }
      );
      
      if (!response.ok) {
        throw new Error(`FlightAPI airport error: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('FlightAPI airport info error:', error);
      return null;
    }
  }
}

// Flight Data Service - orchestrates different providers
export class FlightDataService {
  private providers: FlightDataProvider[] = [];
  private fallbackToDatabase: boolean = true;

  constructor() {
    // Add Mock provider first for demonstration
    this.providers.push(new MockFlightProvider());
    
    // Add commercial providers if API keys are available
    if (process.env.AVIATIONSTACK_API_KEY) {
      this.providers.push(new AviationStackProvider(process.env.AVIATIONSTACK_API_KEY));
    }
    
    if (process.env.FLIGHTAPI_API_KEY) {
      this.providers.push(new FlightAPIProvider(process.env.FLIGHTAPI_API_KEY));
    }
    
    // Add OpenSky as backup (has rate limits)
    this.providers.push(new OpenSkyFlightProvider());
  }

  async searchFlights(params: FlightSearchParams): Promise<FlightRoute[]> {
    // Try each provider in order
    for (const provider of this.providers) {
      try {
        console.log(`Trying flight data provider: ${provider.name}`);
        const flights = await provider.searchFlights(params);
        
        if (flights.length > 0) {
          console.log(`✓ Found ${flights.length} flights from ${provider.name}`);
          return flights;
        }
      } catch (error) {
        console.error(`Provider ${provider.name} failed:`, error);
      }
    }

    console.log("No flights found from external providers, using database fallback");
    return [];
  }

  async getAirportInfo(code: string): Promise<any> {
    for (const provider of this.providers) {
      try {
        const info = await provider.getAirportInfo(code);
        if (info) {
          return info;
        }
      } catch (error) {
        console.error(`Provider ${provider.name} airport info failed:`, error);
      }
    }
    return null;
  }

  getAvailableProviders(): string[] {
    return this.providers.map(p => p.name);
  }
}

// Export singleton instance
export const flightDataService = new FlightDataService();