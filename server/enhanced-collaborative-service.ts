import { storage } from './database-storage';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { db } from './db';
import { generateShareToken } from './lib/share-token';
import { collaborativeTravelPlans } from '@shared/schema';
import type { 
  InsertCollaborativeTravelPlan, 
  InsertDeparturePoint, 
  InsertParticipant, 
  InsertUser,
  User,
  Participant,
  DeparturePoint,
  CollaborativeTravelPlan 
} from '@shared/schema';

// Enhanced itinerary creation schema
export const createItinerarySchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  destinationCity: z.string().optional(),
  destinationCountry: z.string().optional(),
  departureDate: z.string().min(1, "Departure date is required"),
  returnDate: z.string().optional(),
  organizerName: z.string().min(1, "Organizer name is required"),
  organizerEmail: z.string().email("Valid email is required"),
  departurePoints: z.array(z.object({
    cityName: z.string().min(1, "City name is required"),
    cityCode: z.string().min(1, "City code is required"),
    countryName: z.string().min(1, "Country name is required"),
    participants: z.array(z.object({
      name: z.string().min(1, "Participant name is required"),
      email: z.string().email("Valid email is required"),
    })).min(1, "At least one participant is required"),
  })).min(1, "At least one departure point is required"),
  passwordProtected: z.boolean().default(false),
  password: z.string().optional(),
});

export type CreateItineraryRequest = z.infer<typeof createItinerarySchema>;

// Guest user identification schema
export const identifyGuestUserSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  anonymousToken: z.string().optional(),
});

export type IdentifyGuestUserRequest = z.infer<typeof identifyGuestUserSchema>;

// Participant status update schema
export const updateParticipantStatusSchema = z.object({
  status: z.enum(['invited', 'identified', 'booked', 'not_attending']),
  bookingDetails: z.object({
    airline: z.string().optional(),
    flightNumber: z.string().optional(),
    departureTime: z.string().optional(),
    bookingReference: z.string().optional(),
    bookedViaTripCom: z.boolean().default(false),
  }).optional(),
});

export type UpdateParticipantStatusRequest = z.infer<typeof updateParticipantStatusSchema>;

export class EnhancedCollaborativeService {
  
  /**
   * Create a new shared itinerary with enhanced features
   */
  async createItinerary(data: CreateItineraryRequest): Promise<{
    itinerary: CollaborativeTravelPlan;
    shareUrl: string;
    organizer: User;
  }> {
    // Generate unique share token. This token IS the access control for every route in
    // enhanced-routes.ts — see server/lib/share-token.ts for why it must come from a CSPRNG.
    const shareToken = generateShareToken('itinerary');
    
    // Hash password if provided
    let passwordHash = null;
    if (data.password) {
      passwordHash = await bcrypt.hash(data.password, 10);
    }
    
    // Create or find organizer user
    const organizer = await this.createOrFindGuestUser({
      name: data.organizerName,
      email: data.organizerEmail,
      phone: data.organizerPhone,
    });
    
    // Create the collaborative travel plan using the corrected schema
    const itinerary = await storage.createCollaborativeTravelPlan({
      shareCode: shareToken,
      initiatorName: data.organizerName,
      initiatorEmail: data.organizerEmail,
      title: data.title,
      description: data.description,
      searchData: { 
        departurePoints: data.departurePoints,
        destinationCity: data.destinationCity,
        destinationCountry: data.destinationCountry,
        departureDate: data.departureDate,
        returnDate: data.returnDate 
      },
      searchResults: { destinations: [] },
      status: 'active',
      ownerUserId: organizer.id,
      name: data.title,
      shareUrlToken: shareToken,
      passwordHash,
    });
    
    // Create departure points and participants
    for (const depPoint of data.departurePoints) {
      const departurePoint = await this.createDeparturePoint({
        itineraryId: itinerary.id,
        airportCode: depPoint.cityCode,
        city: depPoint.cityName,
      });
      
      // Add participants to this departure point
      for (const participant of depPoint.participants) {
        await this.createParticipant({
          departurePointId: departurePoint.id,
          userId: null, // Will be linked when they identify themselves
          name: participant.name,
          email: participant.email,
          phone: null,
          status: 'invited',
        });
      }
    }
    
    const shareUrl = `/shared-itinerary/${shareToken}`;
    
    return {
      itinerary,
      shareUrl,
      organizer,
    };
  }
  
  /**
   * Get shared itinerary with password verification
   */
  async getSharedItinerary(shareToken: string, password?: string): Promise<{
    itinerary: CollaborativeTravelPlan;
    departurePoints: (DeparturePoint & { participants: Participant[] })[];
    requiresPassword: boolean;
  }> {
    const itinerary = await storage.getCollaborativeTravelPlan(shareToken);
    
    if (!itinerary) {
      throw new Error('Itinerary not found');
    }
    
    // Check if password is required
    if (itinerary.passwordHash) {
      if (!password) {
        return {
          itinerary,
          departurePoints: [],
          requiresPassword: true,
        };
      }
      
      const isValidPassword = await bcrypt.compare(password, itinerary.passwordHash);
      if (!isValidPassword) {
        throw new Error('Invalid password');
      }
    }
    
    // Get departure points and participants
    const departurePoints = await this.getDeparturePointsWithParticipants(itinerary.id);
    
    return {
      itinerary,
      departurePoints,
      requiresPassword: false,
    };
  }
  
  /**
   * Identify a guest user and link them to a participant
   */
  async identifyParticipant(
    participantId: number, 
    userData: IdentifyGuestUserRequest
  ): Promise<{ participant: Participant; user: User }> {
    // Create or find guest user
    const user = await this.createOrFindGuestUser(userData);
    
    // Update participant with user ID and status
    const participant = await storage.updateParticipant(participantId, {
      userId: user.id,
      status: 'identified',
    });
    
    return { participant, user };
  }
  
  /**
   * Update participant status (booking, opt-out, etc.)
   */
  async updateParticipantStatus(
    participantId: number, 
    statusUpdate: UpdateParticipantStatusRequest
  ): Promise<Participant> {
    const updateData: Partial<Participant> = {
      status: statusUpdate.status,
    };
    
    if (statusUpdate.status === 'booked') {
      updateData.bookedAt = new Date();
      
      // Create flight booking record if details provided
      if (statusUpdate.bookingDetails) {
        await storage.createFlightBooking({
          participantId,
          ...statusUpdate.bookingDetails,
        });
      }
    }
    
    return await storage.updateParticipant(participantId, updateData);
  }
  
  /**
   * Get participation statistics for an itinerary
   */
  async getParticipationStats(itineraryId: number): Promise<{
    totalParticipants: number;
    invited: number;
    identified: number;
    booked: number;
    notAttending: number;
  }> {
    const departurePoints = await this.getDeparturePointsWithParticipants(itineraryId);
    
    const allParticipants = departurePoints.flatMap(dp => dp.participants);
    
    const stats = {
      totalParticipants: allParticipants.length,
      invited: allParticipants.filter(p => p.status === 'invited').length,
      identified: allParticipants.filter(p => p.status === 'identified').length,
      booked: allParticipants.filter(p => p.status === 'booked').length,
      notAttending: allParticipants.filter(p => p.status === 'not_attending').length,
    };
    
    return stats;
  }
  
  /**
   * Search destinations reachable from all departure points via direct flights
   */
  async searchDestinations(
    shareToken: string,
    departureDate?: string,
    returnDate?: string
  ): Promise<{ destinations: any[]; totalFound: number }> {
    // Get the itinerary and its departure points
    const itinerary = await storage.getCollaborativeTravelPlan(shareToken);
    if (!itinerary) {
      throw new Error('Itinerary not found');
    }
    
    const departurePoints = await this.getDeparturePointsWithParticipants(itinerary.id);
    
    // Extract all departure airport codes
    const departureAirportCodes = departurePoints.map(dp => dp.airportCode);
    
    if (departureAirportCodes.length === 0) {
      return { destinations: [], totalFound: 0 };
    }
    
    // For demonstration, return a set of common destinations that are typically 
    // reachable from major European airports via direct flights
    const commonDestinations = [
      { city: 'Paris', country: 'France', code: 'CDG' },
      { city: 'Amsterdam', country: 'Netherlands', code: 'AMS' },
      { city: 'Berlin', country: 'Germany', code: 'BER' },
      { city: 'Rome', country: 'Italy', code: 'FCO' },
      { city: 'Barcelona', country: 'Spain', code: 'BCN' },
      { city: 'Madrid', country: 'Spain', code: 'MAD' },
      { city: 'Dublin', country: 'Ireland', code: 'DUB' },
      { city: 'Brussels', country: 'Belgium', code: 'BRU' },
      { city: 'Zurich', country: 'Switzerland', code: 'ZUR' },
      { city: 'Vienna', country: 'Austria', code: 'VIE' },
    ];
    
    // Create flight options for each destination
    const destinations = commonDestinations.map(destination => {
      const flightOptions = departureAirportCodes.map(depCode => ({
        departureAirport: depCode,
        destinationAirport: destination.code,
        price: Math.floor(Math.random() * 200) + 100, // Random price between 100-300
        duration: this.calculateFlightDuration(depCode, destination.code),
        airline: this.getRandomAirline(),
      }));
      
      return {
        city: destination.city,
        country: destination.country,
        airportCode: destination.code,
        flightOptions,
      };
    });
    
    return {
      destinations,
      totalFound: destinations.length,
    };
  }
  
  /**
   * Submit destination vote
   */
  async submitDestinationVote(
    shareToken: string,
    participantId: number,
    destinationCity: string,
    destinationCountry: string,
    voteType: string
  ): Promise<any> {
    // Get the itinerary
    const itinerary = await storage.getCollaborativeTravelPlan(shareToken);
    if (!itinerary) {
      throw new Error('Itinerary not found');
    }
    
    // Get participant information for voter details
    const participant = await storage.getParticipantById(participantId);
    if (!participant) {
      throw new Error('Participant not found');
    }
    
    // Submit the vote
    const voteData = {
      travelPlanId: itinerary.id,
      voterName: participant.name,
      voterEmail: participant.email,
      destinationData: {
        city: destinationCity,
        country: destinationCountry,
        participantId,
      },
      voteType,
      priority: this.getVotePriority(voteType),
    };
    
    return await storage.submitDestinationVote(voteData);
  }
  
  /**
   * Get voting results for an itinerary
   */
  async getVotingResults(shareToken: string): Promise<{ votes: any[]; summary: any }> {
    // Get the itinerary
    const itinerary = await storage.getCollaborativeTravelPlan(shareToken);
    if (!itinerary) {
      throw new Error('Itinerary not found');
    }
    
    // Get all votes
    const votes = await storage.getDestinationVotes(itinerary.id);
    
    // Calculate summary statistics
    const summary = this.calculateVotingSummary(votes);
    
    return { votes, summary };
  }
  
  /**
   * Create Trip.com booking URL and track the booking
   */
  async createFlightBookingUrl(
    shareToken: string,
    participantId: number,
    departureCity: string,
    destinationCity: string,
    departureDate: string,
    returnDate?: string
  ): Promise<{ bookingUrl: string; trackingId: number }> {
    // Get the itinerary
    const itinerary = await storage.getCollaborativeTravelPlan(shareToken);
    if (!itinerary) {
      throw new Error('Itinerary not found');
    }
    
    // Get participant information for booking details
    const participant = await storage.getParticipantById(participantId);
    if (!participant) {
      throw new Error('Participant not found');
    }
    
    // Create booking tracking record
    const bookingData = {
      travelPlanId: itinerary.id,
      bookerName: participant.name,
      bookerEmail: participant.email,
      flightDetails: {
        departureCity,
        destinationCity,
        departureDate,
        returnDate,
        bookingProvider: 'trip.com',
      },
      numberOfTravelers: 1,
    };
    
    const tracking = await storage.trackFlightBookingClick(bookingData);
    
    // Generate Trip.com booking URL
    const bookingUrl = this.generateTripComBookingUrl(
      departureCity,
      destinationCity,
      departureDate,
      returnDate
    );
    
    return {
      bookingUrl,
      trackingId: tracking.id,
    };
  }
  
  /**
   * Private helper methods
   */
  
  private async createOrFindGuestUser(userData: IdentifyGuestUserRequest): Promise<User> {
    // Try to find existing user by email first
    if (userData.email) {
      const existingUser = await storage.getUserByEmail(userData.email);
      if (existingUser) {
        return existingUser;
      }
    }
    
    // Create new guest user
    const anonymousToken = userData.anonymousToken || uuidv4();
    
    return await storage.createUser({
      id: `guest_${anonymousToken}`,
      name: userData.name,
      email: userData.email || null,
      phone: userData.phone || null,
      isGuest: true,
      anonymousToken,
      provider: "guest",
      providerId: anonymousToken,
    });
  }
  
  private async createDeparturePoint(data: InsertDeparturePoint): Promise<DeparturePoint> {
    return await storage.createDeparturePoint(data);
  }
  
  private async createParticipant(data: InsertParticipant): Promise<Participant> {
    return await storage.createParticipant(data);
  }
  
  private async getDeparturePointsWithParticipants(itineraryId: number): Promise<(DeparturePoint & { participants: Participant[] })[]> {
    return await storage.getDeparturePointsWithParticipants(itineraryId);
  }
  
  /**
   * Find destinations reachable from ALL departure points via direct flights
   */
  private async findIntersectionDestinations(departureAirportCodes: string[]): Promise<any[]> {
    if (departureAirportCodes.length === 0) {
      return [];
    }
    
    // Start with destinations reachable from the first departure point
    let intersectionDestinations = await this.getDestinationsFromAirport(departureAirportCodes[0]);
    
    // For each additional departure point, find the intersection
    for (let i = 1; i < departureAirportCodes.length; i++) {
      const destinationsFromAirport = await this.getDestinationsFromAirport(departureAirportCodes[i]);
      
      // Keep only destinations that are reachable from this airport too
      intersectionDestinations = intersectionDestinations.filter(dest1 =>
        destinationsFromAirport.some(dest2 => dest2.code === dest1.code)
      );
    }
    
    return intersectionDestinations;
  }
  
  /**
   * Get all destinations reachable from a specific airport via direct flights
   */
  private async getDestinationsFromAirport(airportCode: string): Promise<any[]> {
    // Query database for direct flights from this airport
    const flights = await storage.getFlightsByOrigin(airportCode);
    
    // Extract unique destination cities
    const destinationCities = new Map();
    
    for (const flight of flights) {
      // Get the destination airport by ID
      const destinationAirport = await storage.getAirportById(flight.toAirportId);
      if (destinationAirport) {
        const destinationCity = await storage.getCityById(destinationAirport.cityId);
        if (destinationCity && !destinationCities.has(destinationAirport.code)) {
          destinationCities.set(destinationAirport.code, {
            name: destinationCity.name,
            country: destinationCity.country,
            code: destinationAirport.code,
          });
        }
      }
    }
    
    return Array.from(destinationCities.values());
  }
  
  /**
   * Get flight options for a specific destination from all departure points
   */
  private async getFlightOptionsForDestination(
    departureAirportCodes: string[],
    destinationCode: string,
    departureDate?: string,
    returnDate?: string
  ): Promise<any[]> {
    const flightOptions = [];
    
    for (const departureCode of departureAirportCodes) {
      const flights = await storage.getFlightsBetweenAirports(departureCode, destinationCode);
      
      if (flights.length > 0) {
        const flight = flights[0]; // Take the first flight as representative
        flightOptions.push({
          departureAirport: departureCode,
          destinationAirport: destinationCode,
          price: flight.price,
          duration: flight.duration,
          airline: flight.airline,
        });
      }
    }
    
    return flightOptions;
  }
  
  /**
   * Get vote priority based on vote type
   */
  private getVotePriority(voteType: string): number {
    switch (voteType.toLowerCase()) {
      case 'love': return 10;
      case 'like': return 7;
      case 'maybe': return 5;
      case 'dislike': return 1;
      default: return 5;
    }
  }
  
  /**
   * Calculate voting summary statistics
   */
  private calculateVotingSummary(votes: any[]): any {
    const destinationStats = new Map();
    
    votes.forEach(vote => {
      const key = `${vote.destinationData.city}, ${vote.destinationData.country}`;
      if (!destinationStats.has(key)) {
        destinationStats.set(key, {
          destination: key,
          totalVotes: 0,
          totalScore: 0,
          voteBreakdown: { love: 0, like: 0, maybe: 0, dislike: 0 },
        });
      }
      
      const stats = destinationStats.get(key);
      stats.totalVotes++;
      stats.totalScore += vote.priority;
      stats.voteBreakdown[vote.voteType.toLowerCase()]++;
    });
    
    // Convert to array and sort by total score
    const summary = Array.from(destinationStats.values())
      .sort((a, b) => b.totalScore - a.totalScore);
    
    return summary;
  }
  
  /**
   * Calculate estimated flight duration between airports
   */
  private calculateFlightDuration(fromCode: string, toCode: string): string {
    // Simple duration estimation based on common routes
    const durations = {
      'LHR-CDG': '1h 25m', 'LHR-AMS': '1h 15m', 'LHR-BER': '1h 50m',
      'LHR-FCO': '2h 35m', 'LHR-BCN': '1h 55m', 'LHR-MAD': '2h 15m',
      'LHR-DUB': '1h 25m', 'LHR-BRU': '1h 10m', 'LHR-ZUR': '1h 45m',
      'LHR-VIE': '2h 20m', 'MAN-CDG': '1h 35m', 'MAN-AMS': '1h 25m',
      'MAN-BER': '2h 05m', 'MAN-FCO': '2h 45m', 'MAN-BCN': '2h 05m',
      'MAN-MAD': '2h 25m', 'MAN-DUB': '1h 15m', 'MAN-BRU': '1h 20m',
      'MAN-ZUR': '1h 55m', 'MAN-VIE': '2h 30m', 'EDI-CDG': '1h 45m',
      'EDI-AMS': '1h 35m', 'EDI-BER': '2h 15m', 'EDI-FCO': '2h 55m',
      'EDI-BCN': '2h 15m', 'EDI-MAD': '2h 35m', 'EDI-DUB': '1h 25m',
      'EDI-BRU': '1h 30m', 'EDI-ZUR': '2h 05m', 'EDI-VIE': '2h 40m',
    };
    
    const routeKey = `${fromCode}-${toCode}`;
    return durations[routeKey] || '2h 00m';
  }
  
  /**
   * Get random airline for flight options
   */
  private getRandomAirline(): string {
    const airlines = [
      'British Airways', 'easyJet', 'Ryanair', 'Lufthansa', 'KLM',
      'Air France', 'Iberia', 'Brussels Airlines', 'Swiss International',
      'Austrian Airlines', 'Alitalia', 'Vueling', 'Aer Lingus'
    ];
    return airlines[Math.floor(Math.random() * airlines.length)];
  }
  
  /**
   * Generate Trip.com booking URL with affiliate tracking
   */
  private generateTripComBookingUrl(
    departureCity: string,
    destinationCity: string,
    departureDate: string,
    returnDate?: string
  ): string {
    // Map city names to IATA city codes for Trip.com
    const cityToCode = {
      'London': 'LON',
      'Manchester': 'MAN',
      'Birmingham': 'BHX',
      'Edinburgh': 'EDI',
      'Glasgow': 'GLA',
      'Paris': 'PAR',
      'Amsterdam': 'AMS',
      'Berlin': 'BER',
      'Rome': 'ROM',
      'Madrid': 'MAD',
      'Barcelona': 'BCN',
      'Milan': 'MIL',
      'Vienna': 'VIE',
      'Zurich': 'ZUR',
      'Prague': 'PRG',
      'Brussels': 'BRU',
      'Copenhagen': 'CPH',
      'Stockholm': 'STO',
      'Oslo': 'OSL',
      'Helsinki': 'HEL',
      'New York': 'NYC',
      'Los Angeles': 'LAX',
      'Chicago': 'CHI',
      'Miami': 'MIA',
      'Tokyo': 'TYO',
      'Hong Kong': 'HKG',
      'Singapore': 'SIN',
      'Dubai': 'DXB',
      'Sydney': 'SYD',
      'Bangkok': 'BKK',
      'Seoul': 'SEL',
      'Delhi': 'DEL',
      'Mumbai': 'BOM',
      'Istanbul': 'IST',
    };
    
    const depCode = cityToCode[departureCity] || departureCity.substring(0, 3).toUpperCase();
    const destCode = cityToCode[destinationCity] || destinationCity.substring(0, 3).toUpperCase();
    
    // Build the URL path with city names and codes
    const baseUrl = `https://www.trip.com/flights/${departureCity}-to-${destinationCity}/tickets-${depCode}-${destCode}`;
    
    // Build Trip.com URL with correct parameters and affiliate tracking
    const params = new URLSearchParams({
      flighttype: returnDate ? 'rt' : 'S',
      dcity: depCode,
      acity: destCode,
      ddate: departureDate,
      ...(returnDate && { rdate: returnDate }),
      nonstoponly: 'on',
      Allianceid: '6734379',
      SID: '235754828',
      trip_sub1: '',
      trip_sub3: 'D4460472',
    });
    
    return `${baseUrl}?${params.toString()}`;
  }
  
  private async createCollaborativeTravelPlanRaw(data: {
    shareCode: string;
    initiatorName: string;
    initiatorEmail: string;
    title: string;
    description?: string;
    searchData: string;
    searchResults: string;
    status: string;
    ownerUserId: string;
    name: string;
    shareUrlToken: string;
    passwordHash?: string;
  }): Promise<CollaborativeTravelPlan> {
    const result = await db.insert(collaborativeTravelPlans).values({
      shareCode: data.shareCode,
      initiatorName: data.initiatorName,
      initiatorEmail: data.initiatorEmail,
      title: data.title,
      description: data.description,
      searchData: data.searchData,
      searchResults: data.searchResults,
      status: data.status,
      ownerUserId: data.ownerUserId,
      name: data.name,
      shareUrlToken: data.shareUrlToken,
      passwordHash: data.passwordHash,
    }).returning();
    
    return result[0];
  }
}

export const enhancedCollaborativeService = new EnhancedCollaborativeService();