import { db } from './db';
import { ofAirports, ofRoutes, ofAirlines, ofCountries } from '@shared/schema';
import { eq, and, or, ilike, sql } from 'drizzle-orm';

export interface AirportInfo {
  id: number;
  airportId: number | null;
  name: string;
  city: string;
  country: string;
  iata: string | null;
  icao: string | null;
  latitude: string | null;
  longitude: string | null;
}

export interface RouteInfo {
  id: number;
  airline: string | null;
  airlineId: number | null;
  sourceAirport: string | null;
  sourceAirportId: number | null;
  destinationAirport: string | null;
  destinationAirportId: number | null;
  codeshare: boolean | null;
  stops: number | null;
  equipment: string | null;
}

export interface AirlineInfo {
  id: number;
  airlineId: number | null;
  name: string;
  alias: string | null;
  iata: string | null;
  icao: string | null;
  callsign: string | null;
  country: string | null;
  active: boolean | null;
}

export class OpenFlightsDataService {
  /**
   * Get all airports
   */
  async getAllAirports(): Promise<AirportInfo[]> {
    return await db.select().from(ofAirports);
  }

  /**
   * Get airports by IATA code
   */
  async getAirportByIATA(iataCode: string): Promise<AirportInfo | null> {
    const results = await db
      .select()
      .from(ofAirports)
      .where(eq(ofAirports.iata, iataCode.toUpperCase()))
      .limit(1);
    
    return results[0] || null;
  }

  /**
   * Get airports by ICAO code
   */
  async getAirportByICAO(icaoCode: string): Promise<AirportInfo | null> {
    const results = await db
      .select()
      .from(ofAirports)
      .where(eq(ofAirports.icao, icaoCode.toUpperCase()))
      .limit(1);
    
    return results[0] || null;
  }

  /**
   * Search airports by name or city
   */
  async searchAirports(query: string): Promise<AirportInfo[]> {
    const searchTerm = `%${query.toLowerCase()}%`;
    
    return await db
      .select()
      .from(ofAirports)
      .where(
        or(
          ilike(ofAirports.name, searchTerm),
          ilike(ofAirports.city, searchTerm),
          ilike(ofAirports.iata, query.toUpperCase()),
          ilike(ofAirports.icao, query.toUpperCase())
        )
      )
      .limit(50);
  }

  /**
   * Get airports by country
   */
  async getAirportsByCountry(country: string): Promise<AirportInfo[]> {
    return await db
      .select()
      .from(ofAirports)
      .where(ilike(ofAirports.country, `%${country}%`));
  }

  /**
   * Get all direct routes from an airport
   */
  async getDirectRoutesFromAirport(airportCode: string): Promise<RouteInfo[]> {
    return await db
      .select()
      .from(ofRoutes)
      .where(
        or(
          eq(ofRoutes.sourceAirport, airportCode.toUpperCase()),
          eq(ofRoutes.sourceAirportId, parseInt(airportCode) || -1)
        )
      );
  }

  /**
   * Get all direct routes to an airport
   */
  async getDirectRoutesToAirport(airportCode: string): Promise<RouteInfo[]> {
    return await db
      .select()
      .from(ofRoutes)
      .where(
        or(
          eq(ofRoutes.destinationAirport, airportCode.toUpperCase()),
          eq(ofRoutes.destinationAirportId, parseInt(airportCode) || -1)
        )
      );
  }

  /**
   * Check if there's a direct route between two airports
   */
  async hasDirectRoute(fromAirport: string, toAirport: string): Promise<boolean> {
    const routes = await db
      .select()
      .from(ofRoutes)
      .where(
        and(
          or(
            eq(ofRoutes.sourceAirport, fromAirport.toUpperCase()),
            eq(ofRoutes.sourceAirportId, parseInt(fromAirport) || -1)
          ),
          or(
            eq(ofRoutes.destinationAirport, toAirport.toUpperCase()),
            eq(ofRoutes.destinationAirportId, parseInt(toAirport) || -1)
          )
        )
      )
      .limit(1);
    
    return routes.length > 0;
  }

  /**
   * Get all destination codes reachable from an airport (optimized for route enumeration)
   * Now handles city name to airport code mapping
   */
  async getDestinationCodesFromAirport(airportCode: string): Promise<Set<string>> {
    console.log(`🛩️ OpenFlights: Getting destination codes from ${airportCode}`);
    
    // Handle city name to airport code mapping
    const searchCodes = await this.resolveToAirportCodes(airportCode);
    console.log(`🛩️ OpenFlights: Resolved '${airportCode}' to airport codes: [${searchCodes.join(', ')}]`);
    
    if (searchCodes.length === 0) {
      console.log(`🛩️ OpenFlights: No airport codes found for ${airportCode}`);
      return new Set();
    }
    
    // Query routes for all resolved airport codes
    const routes = await db
      .select({ 
        destinationAirport: ofRoutes.destinationAirport,
        destinationAirportId: ofRoutes.destinationAirportId 
      })
      .from(ofRoutes)
      .where(
        or(
          sql`${ofRoutes.sourceAirport} IN (${sql.join(searchCodes.map(code => sql`${code.toUpperCase()}`), sql`, `)})`
        )
      );

    const destinations = new Set<string>();
    
    // Add IATA codes directly
    routes.forEach(route => {
      if (route.destinationAirport && route.destinationAirport.length === 3) {
        destinations.add(route.destinationAirport);
      }
    });

    // For routes with only airport ID, resolve to IATA codes
    const airportIds = routes
      .filter(route => route.destinationAirportId && !route.destinationAirport)
      .map(route => route.destinationAirportId!);

    if (airportIds.length > 0) {
      const airports = await db
        .select({ iata: ofAirports.iata })
        .from(ofAirports)
        .where(
          sql`${ofAirports.airportId} IN (${sql.join(airportIds.map(id => sql`${id}`), sql`, `)})`
        );

      airports.forEach(airport => {
        if (airport.iata && airport.iata.length === 3) {
          destinations.add(airport.iata);
        }
      });
    }

    console.log(`🛩️ OpenFlights: Found ${destinations.size} destination codes from ${airportCode} (resolved from ${searchCodes.join(', ')})`);
    return destinations;
  }

  /**
   * Resolve city names or airport codes to actual airport codes in database
   */
  private async resolveToAirportCodes(input: string): Promise<string[]> {
    const inputUpper = input.toUpperCase();
    
    // If it's already a 3-letter IATA code, check if it exists
    if (inputUpper.length === 3) {
      const airport = await this.getAirportByIATA(inputUpper);
      return airport ? [inputUpper] : [];
    }
    
    // Handle common city name to airport mappings
    const cityMappings: { [key: string]: string[] } = {
      'LONDON': ['LHR', 'LGW', 'STN', 'LTN', 'LCY'],
      'EDINBURGH': ['EDI'],
      'PARIS': ['CDG', 'ORY'],
      'NEW YORK': ['JFK', 'LGA', 'EWR'],
      'TOKYO': ['NRT', 'HND'],
      'MILAN': ['MXP', 'LIN'],
      'ROME': ['FCO', 'CIA'],
      'BERLIN': ['BER'],
      'MOSCOW': ['SVO', 'DME', 'VKO'],
      'ISTANBUL': ['IST', 'SAW'],
      'BUENOS AIRES': ['EZE', 'AEP']
    };
    
    if (cityMappings[inputUpper]) {
      console.log(`🛩️ OpenFlights: Mapped city '${inputUpper}' to airports: [${cityMappings[inputUpper].join(', ')}]`);
      return cityMappings[inputUpper];
    }
    
    // Search by city name in database
    const airports = await this.searchAirports(input);
    const codes = airports
      .filter(airport => airport.iata && airport.iata.length === 3)
      .map(airport => airport.iata!)
      .slice(0, 5); // Limit to top 5 matches
    
    console.log(`🛩️ OpenFlights: Database search for '${input}' found airports: [${codes.join(', ')}]`);
    return codes;
  }

  /**
   * Get common destination codes from multiple airports (optimized intersection)
   */
  async getCommonDestinationCodesFromRoutes(airportCodes: string[]): Promise<Set<string>> {
    console.log(`🛩️ OpenFlights: Finding common destination codes from routes of ${airportCodes.join(', ')}`);
    
    if (airportCodes.length === 0) return new Set();
    
    const destinationPromises = airportCodes.map(code => this.getDestinationCodesFromAirport(code));
    const destinationSets = await Promise.all(destinationPromises);
    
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
    
    console.log(`🛩️ OpenFlights: Found ${commonDestinations.size} common destination codes from routes`);
    return commonDestinations;
  }

  /**
   * Bulk get destination codes from multiple airports in parallel
   */
  async getBulkDestinationCodes(airportCodes: string[]): Promise<Map<string, Set<string>>> {
    console.log(`🛩️ OpenFlights: Getting bulk destination codes for ${airportCodes.length} airports`);
    
    const promises = airportCodes.map(async code => {
      const destinations = await this.getDestinationCodesFromAirport(code);
      return [code, destinations] as [string, Set<string>];
    });
    
    const results = await Promise.all(promises);
    return new Map(results);
  }

  /**
   * Get common destinations from multiple departure airports (legacy method)
   */
  async getCommonDestinations(departureAirports: string[]): Promise<AirportInfo[]> {
    if (departureAirports.length === 0) return [];
    
    // Use optimized route-based intersection
    const commonDestinationCodes = await this.getCommonDestinationCodesFromRoutes(departureAirports);
    
    if (commonDestinationCodes.size === 0) return [];
    
    // Convert codes to airport info
    const destinations: AirportInfo[] = [];
    const codeArray = Array.from(commonDestinationCodes);
    
    for (const code of codeArray) {
      const airport = await this.getAirportByIATA(code);
      if (airport) {
        destinations.push(airport);
      }
    }
    
    return destinations;
  }

  /**
   * Get airline information by IATA code
   */
  async getAirlineByIATA(iataCode: string): Promise<AirlineInfo | null> {
    const results = await db
      .select()
      .from(ofAirlines)
      .where(eq(ofAirlines.iata, iataCode.toUpperCase()))
      .limit(1);
    
    return results[0] || null;
  }

  /**
   * Get airline information by ICAO code
   */
  async getAirlineByICAO(icaoCode: string): Promise<AirlineInfo | null> {
    const results = await db
      .select()
      .from(ofAirlines)
      .where(eq(ofAirlines.icao, icaoCode.toUpperCase()))
      .limit(1);
    
    return results[0] || null;
  }

  /**
   * Search airlines by name
   */
  async searchAirlines(query: string): Promise<AirlineInfo[]> {
    const searchTerm = `%${query.toLowerCase()}%`;
    
    return await db
      .select()
      .from(ofAirlines)
      .where(
        or(
          ilike(ofAirlines.name, searchTerm),
          ilike(ofAirlines.iata, query.toUpperCase()),
          ilike(ofAirlines.icao, query.toUpperCase())
        )
      )
      .limit(20);
  }

  /**
   * Get airlines by country
   */
  async getAirlinesByCountry(country: string): Promise<AirlineInfo[]> {
    return await db
      .select()
      .from(ofAirlines)
      .where(ilike(ofAirlines.country, `%${country}%`));
  }

  /**
   * Get database statistics
   */
  async getStats(): Promise<{
    airports: number;
    routes: number;
    airlines: number;
    countries: number;
  }> {
    const [airportCount] = await db.select({ count: sql<number>`count(*)` }).from(ofAirports);
    const [routeCount] = await db.select({ count: sql<number>`count(*)` }).from(ofRoutes);
    const [airlineCount] = await db.select({ count: sql<number>`count(*)` }).from(ofAirlines);
    const [countryCount] = await db.select({ count: sql<number>`count(*)` }).from(ofCountries);
    
    return {
      airports: airportCount.count,
      routes: routeCount.count,
      airlines: airlineCount.count,
      countries: countryCount.count
    };
  }
}

export const openFlightsDataService = new OpenFlightsDataService();
export const openFlightsService = new OpenFlightsDataService();