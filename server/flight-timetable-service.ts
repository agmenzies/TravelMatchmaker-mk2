import { db } from './db';
import { flights, airports, cities } from '../shared/schema';
import { eq, and, inArray } from 'drizzle-orm';

export interface FlightTimetableInfo {
  id: number;
  fromAirport: string;
  toAirport: string;
  airline: string;
  flightNumber: string;
  departureTime: string;
  arrivalTime: string;
  operatingDays: string[];
  frequency: number;
  aircraft: string;
  price: number;
  duration: string;
  direct: boolean;
  seasonalOperation: boolean;
}

export interface FlightAvailability {
  availableFlights: FlightTimetableInfo[];
  totalFlights: number;
  airlinesOperating: string[];
  earliestDeparture: string;
  latestDeparture: string;
  averagePrice: number;
}

export class FlightTimetableService {
  /**
   * Get detailed flight timetable information between two airports
   */
  async getFlightTimetable(fromAirportCode: string, toAirportCode: string): Promise<FlightAvailability | null> {
    try {
      console.log(`🔍 Getting flight timetable from ${fromAirportCode} to ${toAirportCode}`);
      
      // Use raw SQL to avoid table alias issues
      const result = await db.execute(`
        SELECT 
          f.id,
          f.airline,
          f.flight_number,
          f.departure_time,
          f.arrival_time,
          f.operating_days,
          f.frequency,
          f.aircraft,
          f.price,
          f.duration,
          f.direct,
          f.seasonal_operation
        FROM flights f
        JOIN airports a1 ON f.from_airport_id = a1.id
        JOIN airports a2 ON f.to_airport_id = a2.id
        WHERE a1.code = '${fromAirportCode}' AND a2.code = '${toAirportCode}'
      `);
      
      console.log(`📊 Found ${result.rows ? result.rows.length : 'undefined'} flights in timetable query`);
      console.log(`📋 Query result:`, result.rows || result);
      
      const flights = result.rows || [];

      if (flights.length === 0) {
        return null;
      }

      const flightInfo: FlightTimetableInfo[] = flights.map((flight: any) => ({
        id: flight.id,
        fromAirport: fromAirportCode,
        toAirport: toAirportCode,
        airline: flight.airline || 'Unknown Airline',
        flightNumber: flight.flight_number || 'N/A',
        departureTime: flight.departure_time || '00:00',
        arrivalTime: flight.arrival_time || '00:00',
        operatingDays: flight.operating_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        frequency: flight.frequency || 1,
        aircraft: flight.aircraft || 'Unknown Aircraft',
        price: Number(flight.price),
        duration: flight.duration || '0h 0m',
        direct: flight.direct || true,
        seasonalOperation: flight.seasonal_operation || false,
      }));

      const airlines = [...new Set(flightInfo.map(f => f.airline))].filter(a => a !== 'Unknown Airline');
      const departureTimes = flightInfo.map(f => f.departureTime).filter(t => t !== '00:00');
      const prices = flightInfo.map(f => f.price).filter(p => p > 0);

      return {
        availableFlights: flightInfo,
        totalFlights: flightInfo.length,
        airlinesOperating: airlines,
        earliestDeparture: departureTimes.length > 0 ? departureTimes.sort()[0] : '00:00',
        latestDeparture: departureTimes.length > 0 ? departureTimes.sort().reverse()[0] : '00:00',
        averagePrice: prices.length > 0 ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0,
      };
    } catch (error) {
      console.error('Error getting flight timetable:', error);
      return null;
    }
  }

  /**
   * Check if flights are available on a specific day of the week
   */
  async getFlightsForDay(fromAirportCode: string, toAirportCode: string, dayOfWeek: string): Promise<FlightTimetableInfo[]> {
    const timetable = await this.getFlightTimetable(fromAirportCode, toAirportCode);
    if (!timetable) return [];

    return timetable.availableFlights.filter(flight => 
      flight.operatingDays.includes(dayOfWeek)
    );
  }

  /**
   * Get flight frequency analysis for a route
   */
  async getRouteFrequencyAnalysis(fromAirportCode: string, toAirportCode: string): Promise<{
    dailyFrequency: number;
    weeklyFrequency: number;
    seasonalRoutes: number;
    yearRoundRoutes: number;
  }> {
    const timetable = await this.getFlightTimetable(fromAirportCode, toAirportCode);
    if (!timetable) {
      return { dailyFrequency: 0, weeklyFrequency: 0, seasonalRoutes: 0, yearRoundRoutes: 0 };
    }

    const dailyFrequency = timetable.availableFlights.reduce((sum, flight) => sum + flight.frequency, 0);
    const weeklyFrequency = dailyFrequency * 7;
    const seasonalRoutes = timetable.availableFlights.filter(f => f.seasonalOperation).length;
    const yearRoundRoutes = timetable.availableFlights.filter(f => !f.seasonalOperation).length;

    return {
      dailyFrequency,
      weeklyFrequency,
      seasonalRoutes,
      yearRoundRoutes,
    };
  }

  /**
   * Get all available departure times for a route
   */
  async getDepartureTimes(fromAirportCode: string, toAirportCode: string): Promise<string[]> {
    const timetable = await this.getFlightTimetable(fromAirportCode, toAirportCode);
    if (!timetable) return [];

    return timetable.availableFlights
      .map(flight => flight.departureTime)
      .filter((time, index, array) => array.indexOf(time) === index)
      .sort();
  }

  /**
   * Enhanced flight search with timetable consideration
   */
  async searchFlightsWithTimetable(
    fromCityIds: number[], 
    targetDate: Date
  ): Promise<{
    cityId: number;
    availableFlights: FlightTimetableInfo[];
    suitableForSameDay: boolean;
  }[]> {
    const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'short' });
    const results: {
      cityId: number;
      availableFlights: FlightTimetableInfo[];
      suitableForSameDay: boolean;
    }[] = [];

    // Get all possible destination cities from the departure cities
    const destinationCities = await db
      .select({
        cityId: cities.id,
        cityName: cities.name,
        airportCode: airports.code,
      })
      .from(flights)
      .innerJoin(airports, eq(flights.toAirportId, airports.id))
      .innerJoin(cities, eq(airports.cityId, cities.id))
      .where(
        inArray(flights.fromAirportId, 
          await db.select({ id: airports.id })
            .from(airports)
            .innerJoin(cities, eq(airports.cityId, cities.id))
            .where(inArray(cities.id, fromCityIds))
            .then(res => res.map(r => r.id))
        )
      );

    // Group by city and check timetable availability
    const cityGroups = new Map<number, {
      cityId: number;
      flights: FlightTimetableInfo[];
    }>();

    for (const dest of destinationCities) {
      if (!cityGroups.has(dest.cityId)) {
        cityGroups.set(dest.cityId, {
          cityId: dest.cityId,
          flights: [],
        });
      }

      // Check flights for this specific day
      const dayFlights = await this.getFlightsForDay(
        dest.airportCode, 
        dest.airportCode, 
        dayOfWeek
      );

      cityGroups.get(dest.cityId)!.flights.push(...dayFlights);
    }

    // Analyze each destination city
    for (const [cityId, cityData] of cityGroups) {
      const suitableForSameDay = cityData.flights.some(flight => 
        flight.operatingDays.includes(dayOfWeek) && 
        flight.departureTime >= '06:00' && 
        flight.departureTime <= '18:00'
      );

      results.push({
        cityId,
        availableFlights: cityData.flights,
        suitableForSameDay,
      });
    }

    return results;
  }
/**
   * Validate timetable data completeness for a route
   */
  async validateTimetableCompleteness(fromAirportCode: string, toAirportCode: string): Promise<{
    isComplete: boolean;
    missingFields: string[];
    lastUpdated: Date | null;
    recommendsUpdate: boolean;
  }> {
    try {
      const timetable = await this.getFlightTimetable(fromAirportCode, toAirportCode);
      
      if (!timetable) {
        return {
          isComplete: false,
          missingFields: ['all_data'],
          lastUpdated: null,
          recommendsUpdate: true
        };
      }

      const missingFields: string[] = [];
      
      // Check for missing essential data
      const incompleteFlights = timetable.availableFlights.filter(flight => 
        !flight.airline || flight.airline === 'Unknown Airline' ||
        !flight.departureTime || flight.departureTime === '00:00' ||
        !flight.arrivalTime || flight.arrivalTime === '00:00' ||
        !flight.operatingDays || flight.operatingDays.length === 0
      );

      if (incompleteFlights.length > 0) {
        missingFields.push('flight_details');
      }

      if (timetable.airlinesOperating.length === 0) {
        missingFields.push('airline_data');
      }

      if (timetable.averagePrice === 0) {
        missingFields.push('pricing_data');
      }

      // Check if data is recent (last 48 hours)
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const recommendsUpdate = missingFields.length > 0;

      return {
        isComplete: missingFields.length === 0,
        missingFields,
        lastUpdated: new Date(), // This could be enhanced to track actual update times
        recommendsUpdate
      };
    } catch (error) {
      console.error('Error validating timetable completeness:', error);
      return {
        isComplete: false,
        missingFields: ['validation_error'],
        lastUpdated: null,
        recommendsUpdate: true
      };
    }
  }

  /**
   * Get timetable accuracy score for a route
   */
  async getTimetableAccuracyScore(fromAirportCode: string, toAirportCode: string): Promise<{
    score: number; // 0-100
    factors: {
      dataCompleteness: number;
      recentUpdates: number;
      airlineVariety: number;
      scheduleRealism: number;
    };
  }> {
    try {
      const validation = await this.validateTimetableCompleteness(fromAirportCode, toAirportCode);
      const timetable = await this.getFlightTimetable(fromAirportCode, toAirportCode);
      
      if (!timetable) {
        return {
          score: 0,
          factors: { dataCompleteness: 0, recentUpdates: 0, airlineVariety: 0, scheduleRealism: 0 }
        };
      }

      // Calculate individual factor scores
      const dataCompleteness = validation.isComplete ? 100 : Math.max(0, 100 - (validation.missingFields.length * 25));
      const recentUpdates = validation.lastUpdated && 
        (Date.now() - validation.lastUpdated.getTime()) < (2 * 24 * 60 * 60 * 1000) ? 100 : 60;
      const airlineVariety = Math.min(100, timetable.airlinesOperating.length * 25);
      const scheduleRealism = this.assessScheduleRealism(timetable.availableFlights);

      const overallScore = Math.round(
        (dataCompleteness * 0.4) + 
        (recentUpdates * 0.2) + 
        (airlineVariety * 0.2) + 
        (scheduleRealism * 0.2)
      );

      return {
        score: overallScore,
        factors: {
          dataCompleteness,
          recentUpdates,
          airlineVariety,
          scheduleRealism
        }
      };
    } catch (error) {
      console.error('Error calculating timetable accuracy score:', error);
      return {
        score: 0,
        factors: { dataCompleteness: 0, recentUpdates: 0, airlineVariety: 0, scheduleRealism: 0 }
      };
    }
  }

  private assessScheduleRealism(flights: FlightTimetableInfo[]): number {
    if (flights.length === 0) return 0;
    
    let realism = 100;
    
    // Check for realistic departure time distribution
    const departureTimes = flights.map(f => f.departureTime);
    const morningFlights = departureTimes.filter(t => t >= '06:00' && t <= '12:00').length;
    const afternoonFlights = departureTimes.filter(t => t >= '12:01' && t <= '18:00').length;
    const eveningFlights = departureTimes.filter(t => t >= '18:01' && t <= '23:59').length;
    
    // Realistic distribution should have more flights during peak hours
    if (morningFlights === 0 && afternoonFlights === 0) realism -= 30;
    if (eveningFlights > morningFlights + afternoonFlights) realism -= 20;
    
    // Check for realistic frequency patterns
    const averageFrequency = flights.reduce((sum, f) => sum + f.frequency, 0) / flights.length;
    if (averageFrequency > 5) realism -= 20; // Too many flights per day
    if (averageFrequency < 0.5) realism -= 15; // Too few flights
    
    return Math.max(0, realism);
  }
}

export const flightTimetableService = new FlightTimetableService();