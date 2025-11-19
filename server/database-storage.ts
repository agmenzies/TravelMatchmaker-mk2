import { 
  users, userSearchHistory, savedSearches, cities, airports, hotels, flights, cityTags, sharedTravelPlans, friendPreferences, tripTags, tripBookings,
  collaborativeTravelPlans, travelPlanMembers, destinationVotes, travelPlanComments, flightBookingTracking,
  openflightsData, itineraryDays, itineraryActivities, tripExpenses, expenseSettlements,
  departurePoints, participants, flightBookings, userPreferences, destinationRecommendations,
  type User, type UserSearchHistory, type SavedSearch, type City, type Airport, type Hotel, type Flight, type CityTag, type SharedTravelPlan, type FriendPreference, type TripTag, type TripBooking,
  type CollaborativeTravelPlan, type TravelPlanMember, type DestinationVote, type TravelPlanComment, type FlightBookingTracking,
  type OpenflightsData, type ItineraryDay, type ItineraryActivity, type TripExpense, type ExpenseSettlement,
  type DeparturePoint, type Participant, type FlightBooking, type UserPreference, type DestinationRecommendation,
  type InsertUser, type UpsertUser, type InsertUserSearchHistory, type InsertSavedSearch, type InsertCity, type InsertAirport, type InsertHotel, type InsertFlight, type InsertCityTag, type InsertSharedTravelPlan, type InsertFriendPreference, type InsertTripTag, type InsertTripBooking,
  type InsertCollaborativeTravelPlan, type InsertTravelPlanMember, type InsertDestinationVote, type InsertTravelPlanComment, type InsertFlightBookingTracking,
  type InsertOpenflightsData, type InsertItineraryDay, type InsertItineraryActivity, type InsertTripExpense, type ExpenseSettlement,
  type InsertDeparturePoint, type InsertParticipant, type FlightBooking, type InsertUserPreference, type InsertDestinationRecommendation,
  type CityWithAirports, type DestinationResult, type SearchResponse
} from "@shared/schema";
import { db } from "./db";
import { desc, eq, and, isNull, inArray, gt, gte, lte, like, sql, ne, or, ilike, exists } from 'drizzle-orm';
import { flightDataService, type FlightSearchParams } from "./flight-data-service";
import { IStorage } from "./storage";

export class DatabaseStorage implements IStorage {

  // Users
  async getUserById(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return result[0];
  }

  async getUserByProviderId(provider: string, providerId: string): Promise<User | undefined> {
    const result = await db.select().from(users)
      .where(and(eq(users.provider, provider), eq(users.providerId, providerId)))
      .limit(1);
    return result[0];
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users)
      .where(eq(users.email, email))
      .limit(1);
    return result[0];
  }

  async updateUserPreferences(id: string, preferences: { preferredStartingPoint?: string }): Promise<User> {
    const result = await db.update(users)
      .set({ 
        preferredStartingPoint: preferences.preferredStartingPoint,
        updatedAt: new Date() 
      })
      .where(eq(users.id, id))
      .returning();
    return result[0];
  }

  async createUser(user: InsertUser): Promise<User> {
    const result = await db.insert(users).values(user).returning();
    return result[0];
  }

  async updateUser(id: string, updates: Partial<InsertUser>): Promise<User> {
    const result = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return result[0];
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    try {
      const result = await db
        .insert(users)
        .values(userData)
        .onConflictDoUpdate({
          target: users.email,
          set: {
            ...userData,
            updatedAt: new Date(),
          },
        })
        .returning();
      return result[0];
    } catch (error) {
      // If still failing, try to find existing user and update
      const existingUser = await db.select().from(users)
        .where(eq(users.email, userData.email))
        .limit(1);

      if (existingUser.length > 0) {
        const result = await db
          .update(users)
          .set({
            ...userData,
            updatedAt: new Date(),
          })
          .where(eq(users.email, userData.email))
          .returning();
        return result[0];
      }
      throw error;
    }
  }

  // User Search History
  async getUserSearchHistory(userId: string): Promise<UserSearchHistory[]> {
    return await db.select().from(userSearchHistory)
      .where(eq(userSearchHistory.userId, userId))
      .orderBy(desc(userSearchHistory.createdAt))
      .limit(20);
  }

  async createUserSearchHistory(history: InsertUserSearchHistory): Promise<UserSearchHistory> {
    const result = await db.insert(userSearchHistory).values(history).returning();
    return result[0];
  }

  async updateUserSearchHistory(id: number, updates: Partial<InsertUserSearchHistory>): Promise<UserSearchHistory> {
    const result = await db.update(userSearchHistory).set(updates).where(eq(userSearchHistory.id, id)).returning();
    return result[0];
  }

  async deleteUserSearchHistory(id: number): Promise<void> {
    await db.delete(userSearchHistory).where(eq(userSearchHistory.id, id));
  }

  // Recent searches (from user search history)
  async getRecentSearches(userId: string, limit: number = 10): Promise<UserSearchHistory[]> {
    return await db.select().from(userSearchHistory)
      .where(eq(userSearchHistory.userId, userId))
      .orderBy(desc(userSearchHistory.createdAt))
      .limit(limit);
  }

  // Saved searches
  async getSavedSearches(userId: string): Promise<SavedSearch[]> {
    return await db.select().from(savedSearches)
      .where(eq(savedSearches.userId, userId))
      .orderBy(desc(savedSearches.createdAt));
  }

  async createSavedSearch(search: InsertSavedSearch): Promise<SavedSearch> {
    const result = await db.insert(savedSearches).values(search).returning();
    return result[0];
  }

  async updateSavedSearch(id: number, updates: Partial<InsertSavedSearch>): Promise<SavedSearch> {
    const result = await db.update(savedSearches).set(updates).where(eq(savedSearches.id, id)).returning();
    return result[0];
  }

  async deleteSavedSearch(id: number): Promise<void> {
    await db.delete(savedSearches).where(eq(savedSearches.id, id));
  }

  // Cities - OPTIMIZED: Fixed N+1 query by using JOIN
  async searchCities(query: string): Promise<CityWithAirports[]> {
    console.log(`📊 OPTIMIZED searchCities: Using JOIN to eliminate N+1 query issue`);
    
    // Use a single query with LEFT JOIN to get cities and their airports
    const results = await db
      .select({
        cityId: cities.id,
        cityName: cities.name,
        cityCode: cities.code,
        cityCountry: cities.country,
        cityLatitude: cities.latitude,
        cityLongitude: cities.longitude,
        cityThumbnailUrl: cities.thumbnailUrl,
        cityCreatedAt: cities.createdAt,
        cityUpdatedAt: cities.updatedAt,
        airportId: airports.id,
        airportCode: airports.code,
        airportName: airports.name,
        airportLatitude: airports.latitude,
        airportLongitude: airports.longitude,
      })
      .from(cities)
      .leftJoin(airports, eq(cities.id, airports.cityId))
      .where(or(
        ilike(cities.name, `%${query}%`),
        ilike(cities.country, `%${query}%`),
        ilike(cities.code, `%${query}%`)
      ))
      .limit(50); // Increased limit since we might get multiple rows per city

    // Group results by city to eliminate N+1 issue
    const cityMap = new Map<number, CityWithAirports>();
    
    for (const row of results) {
      let city = cityMap.get(row.cityId);
      
      if (!city) {
        city = {
          id: row.cityId,
          name: row.cityName,
          code: row.cityCode,
          country: row.cityCountry,
          latitude: row.cityLatitude,
          longitude: row.cityLongitude,
          thumbnailUrl: row.cityThumbnailUrl,
          createdAt: row.cityCreatedAt,
          updatedAt: row.cityUpdatedAt,
          airports: []
        };
        cityMap.set(row.cityId, city);
      }
      
      // Add airport if it exists
      if (row.airportId) {
        city.airports.push({
          id: row.airportId,
          code: row.airportCode,
          name: row.airportName,
          cityId: row.cityId,
          latitude: row.airportLatitude,
          longitude: row.airportLongitude
        });
      }
    }

    const citiesWithAirports = Array.from(cityMap.values()).slice(0, 10);
    console.log(`✅ OPTIMIZED: Retrieved ${citiesWithAirports.length} cities with airports in single query`);
    
    return citiesWithAirports;
  }

  async getCityById(id: number): Promise<City | undefined> {
    const result = await db.select().from(cities).where(eq(cities.id, id)).limit(1);
    return result[0];
  }

  async getCityByCode(code: string): Promise<City | undefined> {
    const result = await db.select().from(cities).where(eq(cities.code, code)).limit(1);
    return result[0];
  }

  async createCity(city: InsertCity): Promise<City> {
    const result = await db.insert(cities).values(city).returning();
    return result[0];
  }

  // Airports
  async getAirportsByCity(cityId: number): Promise<Airport[]> {
    return await db.select().from(airports).where(eq(airports.cityId, cityId));
  }

  async getAirportByCode(code: string): Promise<Airport | undefined> {
    const result = await db.select().from(airports).where(eq(airports.code, code)).limit(1);
    return result[0];
  }

  async getAirportById(id: number): Promise<Airport | undefined> {
    const result = await db.select().from(airports).where(eq(airports.id, id)).limit(1);
    return result[0];
  }

  async createAirport(airport: InsertAirport): Promise<Airport> {
    const result = await db.insert(airports).values(airport).returning();
    return result[0];
  }

  async getCityIataCode(cityName: string): Promise<string | null> {
    // First try to find the city by name
    const city = await db.select().from(cities)
      .where(or(
        ilike(cities.name, `%${cityName}%`),
        ilike(cities.code, cityName)
      ))
      .limit(1);

    if (city.length === 0) {
      return null;
    }

    // Get the primary airport for this city
    const airport = await db.select().from(airports)
      .where(eq(airports.cityId, city[0].id))
      .limit(1);

    return airport.length > 0 ? airport[0].code : null;
  }

  // Hotels
  async getHotelsByCity(cityId: number): Promise<Hotel[]> {
    return await db.select().from(hotels).where(eq(hotels.cityId, cityId));
  }

  async getHotelsByBrand(brand: string): Promise<Hotel[]> {
    return await db.select().from(hotels).where(eq(hotels.brand, brand));
  }

  async createHotel(hotel: InsertHotel): Promise<Hotel> {
    const result = await db.insert(hotels).values(hotel).returning();
    return result[0];
  }

  // Flights - DIRECT FLIGHTS ONLY
  async getFlightsBetweenCities(fromCityId: number, toCityId: number): Promise<Flight[]> {
    // Get all airports for both cities first
    const fromAirports = await db.select().from(airports).where(eq(airports.cityId, fromCityId));
    const toAirports = await db.select().from(airports).where(eq(airports.cityId, toCityId));

    if (fromAirports.length === 0 || toAirports.length === 0) {
      return [];
    }

    const fromAirportIds = fromAirports.map(a => a.id);
    const toAirportIds = toAirports.map(a => a.id);

    const results = await db.select()
      .from(flights)
      .where(and(
        inArray(flights.fromAirportId, fromAirportIds),
        inArray(flights.toAirportId, toAirportIds),
        eq(flights.direct, true) // ONLY DIRECT FLIGHTS
      ));

    return results;
  }

  async createFlight(flight: InsertFlight): Promise<Flight> {
    const result = await db.insert(flights).values(flight).returning();
    return result[0];
  }

  // Search Destinations - Temporarily return empty to use Amadeus fallback
  async searchDestinations(
    departureCities: string[], 
    hotelBrands: string[], 
    departureDate?: string, 
    returnDate?: string, 
    page: number = 1, 
    limit: number = 20
  ): Promise<SearchResponse> {
    console.log(`🔍 DatabaseStorage.searchDestinations called with: ${departureCities.join(', ')}`);
    console.log(`⚠️ Database search temporarily disabled - returning empty to use Amadeus fallback`);
    
    // Parse city names to get clean city names
    const cleanCityNames = departureCities.map(city => {
      // Handle formats like "London, UK (LHR, LGW)" -> "London"
      return city.split(',')[0].trim();
    });

    // Return empty results to trigger Amadeus fallback
    return {
      destinations: [],
      searchData: {
        departureCities: cleanCityNames,
        hotelBrands,
        departureDate,
        returnDate
      },
      departureCities: cleanCityNames
    };
  }

  // OpenFlights Data
  async createOpenflightsData(data: InsertOpenflightsData): Promise<OpenflightsData> {
    const result = await db.insert(openflightsData).values(data).returning();
    return result[0];
  }

  async getLatestOpenflightsData(): Promise<OpenflightsData | undefined> {
    const result = await db.select().from(openflightsData)
      .orderBy(desc(openflightsData.lastUpdated))
      .limit(1);
    return result[0];
  }

  // Itinerary Management
  async createItineraryDay(day: InsertItineraryDay): Promise<ItineraryDay> {
    const result = await db.insert(itineraryDays).values(day).returning();
    return result[0];
  }

  async getItineraryDays(travelPlanId: number): Promise<ItineraryDay[]> {
    return await db.select().from(itineraryDays)
      .where(eq(itineraryDays.travelPlanId, travelPlanId))
      .orderBy(itineraryDays.dayNumber);
  }

  async updateItineraryDay(id: number, updates: Partial<ItineraryDay>): Promise<ItineraryDay> {
    const result = await db.update(itineraryDays).set(updates).where(eq(itineraryDays.id, id)).returning();
    return result[0];
  }

  async createItineraryActivity(activity: InsertItineraryActivity): Promise<ItineraryActivity> {
    const result = await db.insert(itineraryActivities).values(activity).returning();
    return result[0];
  }

  async getItineraryActivities(dayId: number): Promise<ItineraryActivity[]> {
    return await db.select().from(itineraryActivities)
      .where(eq(itineraryActivities.itineraryDayId, dayId))
      .orderBy(itineraryActivities.startTime);
  }

  async updateItineraryActivity(id: number, updates: Partial<ItineraryActivity>): Promise<ItineraryActivity> {
    const result = await db.update(itineraryActivities).set(updates).where(eq(itineraryActivities.id, id)).returning();
    return result[0];
  }

  async deleteItineraryActivity(id: number): Promise<void> {
    await db.delete(itineraryActivities).where(eq(itineraryActivities.id, id));
  }

  // Expense Tracking
  async createTripExpense(expense: InsertTripExpense): Promise<TripExpense> {
    const result = await db.insert(tripExpenses).values(expense).returning();
    return result[0];
  }

  async getTripExpenses(travelPlanId: number): Promise<TripExpense[]> {
    return await db.select().from(tripExpenses)
      .where(eq(tripExpenses.travelPlanId, travelPlanId))
      .orderBy(desc(tripExpenses.createdAt));
  }

  async updateTripExpense(id: number, updates: Partial<TripExpense>): Promise<TripExpense> {
    const result = await db.update(tripExpenses).set(updates).where(eq(tripExpenses.id, id)).returning();
    return result[0];
  }

  async createExpenseSettlement(settlement: InsertExpenseSettlement): Promise<ExpenseSettlement> {
    const result = await db.insert(expenseSettlements).values(settlement).returning();
    return result[0];
  }

  async getExpenseSettlements(travelPlanId: number): Promise<ExpenseSettlement[]> {
    return await db.select().from(expenseSettlements)
      .where(eq(expenseSettlements.travelPlanId, travelPlanId))
      .orderBy(desc(expenseSettlements.createdAt));
  }

  async updateExpenseSettlement(id: number, updates: Partial<ExpenseSettlement>): Promise<ExpenseSettlement> {
    const result = await db.update(expenseSettlements).set(updates).where(eq(expenseSettlements.id, id)).returning();
    return result[0];
  }

  async deleteUserSearchHistory(searchId: number): Promise<void> {
    const [deleted] = await db
      .delete(userSearchHistory)
      .where(eq(userSearchHistory.id, searchId))
      .returning();

    if (!deleted) {
      throw new Error('Search history not found');
    }
  }

  async getUserSharedTrips(userId: string): Promise<any[]> {
    try {
      // Get collaborative travel plans where user is the initiator or a member
      const userTrips = await db
        .select({
          id: collaborativeTravelPlans.id,
          shareCode: collaborativeTravelPlans.shareCode,
          title: collaborativeTravelPlans.title,
          description: collaborativeTravelPlans.description,
          status: collaborativeTravelPlans.status,
          createdAt: collaborativeTravelPlans.createdAt,
          votingDeadline: collaborativeTravelPlans.votingDeadline,
          selectedDestination: collaborativeTravelPlans.selectedDestination,
          initiatorName: collaborativeTravelPlans.initiatorName,
          initiatorEmail: collaborativeTravelPlans.initiatorEmail,
        })
        .from(collaborativeTravelPlans)
        .where(
          // Match by either initiator email or check if user is a member
          or(
            eq(collaborativeTravelPlans.initiatorEmail, userId),
            // Also check if user is a member via travelPlanMembers
            exists(
              db.select({ id: travelPlanMembers.id })
                .from(travelPlanMembers)
                .where(
                  and(
                    eq(travelPlanMembers.travelPlanId, collaborativeTravelPlans.id),
                    eq(travelPlanMembers.friendEmail, userId)
                  )
                )
            )
          )
        )
        .orderBy(desc(collaborativeTravelPlans.createdAt));

      // Get member counts for each trip
      const tripsWithMemberCounts = await Promise.all(
        userTrips.map(async (trip) => {
          const memberCount = await db
            .select({ count: sql<number>`count(*)` })
            .from(travelPlanMembers)
            .where(eq(travelPlanMembers.travelPlanId, trip.id));

          return {
            ...trip,
            memberCount: memberCount[0]?.count || 0
          };
        })
      );

      return tripsWithMemberCounts;
    } catch (error) {
      console.error('Error fetching user shared trips:', error);
      return [];
    }
  }

  async createCollaborativeTravelPlan(plan: InsertCollaborativeTravelPlan): Promise<CollaborativeTravelPlan> {
    const result = await db.insert(collaborativeTravelPlans).values(plan).returning();
    return result[0];
  }

  async getUserCollaborativeTrips(userId: string): Promise<any[]> {
    try {
      const trips = await db
        .select({
          id: collaborativeTravelPlans.id,
          shareCode: collaborativeTravelPlans.shareCode,
          title: collaborativeTravelPlans.title,
          description: collaborativeTravelPlans.description,
          status: collaborativeTravelPlans.status,
          createdAt: collaborativeTravelPlans.createdAt,
          searchResults: collaborativeTravelPlans.searchResults,
          searchData: collaborativeTravelPlans.searchData,
          voteCount: sql<number>`(SELECT COUNT(*) FROM ${destinationVotes} WHERE ${destinationVotes.travelPlanId} = ${collaborativeTravelPlans.id})`,
          memberCount: sql<number>`(SELECT COUNT(*) FROM ${travelPlanMembers} WHERE ${travelPlanMembers.travelPlanId} = ${collaborativeTravelPlans.id})`
        })
        .from(collaborativeTravelPlans)
        .where(eq(collaborativeTravelPlans.ownerUserId, userId))
        .orderBy(desc(collaborativeTravelPlans.createdAt));

      return trips;
    } catch (error) {
      console.error('Error fetching user collaborative trips:', error);
      throw error;
    }
  }

  async getCollaborativeTravelPlan(shareCode: string): Promise<CollaborativeTravelPlan | undefined> {
    const result = await db.select().from(collaborativeTravelPlans).where(eq(collaborativeTravelPlans.shareCode, shareCode)).limit(1);
    return result[0];
  }

  async updateCollaborativeTravelPlan(id: number, updates: Partial<CollaborativeTravelPlan>): Promise<CollaborativeTravelPlan> {
    const result = await db.update(collaborativeTravelPlans)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(collaborativeTravelPlans.id, id))
      .returning();
    return result[0];
  }

  async getUserCollaborativePlans(userId: string): Promise<CollaborativeTravelPlan[]> {
    const result = await db.select({
      id: collaborativeTravelPlans.id,
      shareCode: collaborativeTravelPlans.shareCode,
      title: collaborativeTravelPlans.title,
      description: collaborativeTravelPlans.description,
      status: collaborativeTravelPlans.status,
      votingDeadline: collaborativeTravelPlans.votingDeadline,
      votingClosedAt: collaborativeTravelPlans.votingClosedAt,
      destinationSelectedAt: collaborativeTravelPlans.destinationSelectedAt,
      selectedDestination: collaborativeTravelPlans.selectedDestination,
      searchData: collaborativeTravelPlans.searchData,
      createdAt: collaborativeTravelPlans.createdAt,
      ownerUserId: collaborativeTravelPlans.ownerUserId,
      _count: {
        votes: sql<number>`(SELECT COUNT(*) FROM ${destinationVotes} WHERE ${destinationVotes.travelPlanId} = ${collaborativeTravelPlans.id})`,
        members: sql<number>`(SELECT COUNT(*) FROM ${travelPlanMembers} WHERE ${travelPlanMembers.travelPlanId} = ${collaborativeTravelPlans.id})`
      }
    })
    .from(collaborativeTravelPlans)
    .where(
      or(
        eq(collaborativeTravelPlans.ownerUserId, userId),
        exists(
          db.select().from(travelPlanMembers)
            .where(and(
              eq(travelPlanMembers.travelPlanId, collaborativeTravelPlans.id),
              eq(travelPlanMembers.friendEmail, userId)
            ))
        )
      )
    )
    .orderBy(desc(collaborativeTravelPlans.createdAt));

    return result;
  }

  async closeVoting(shareCode: string, userId: string): Promise<CollaborativeTravelPlan> {
    const result = await db.update(collaborativeTravelPlans)
      .set({ 
        status: 'voting_closed',
        votingClosedAt: new Date(),
        votingClosedBy: userId,
        updatedAt: new Date()
      })
      .where(eq(collaborativeTravelPlans.shareCode, shareCode))
      .returning();
    return result[0];
  }

  async lockDestination(shareCode: string, userId: string, destinationData: any): Promise<CollaborativeTravelPlan> {
    const result = await db.update(collaborativeTravelPlans)
      .set({ 
        status: 'destination_locked',
        selectedDestination: destinationData,
        destinationSelectedAt: new Date(),
        destinationSelectedBy: userId,
        updatedAt: new Date()
      })
      .where(and(
        eq(collaborativeTravelPlans.shareCode, shareCode),
        eq(collaborativeTravelPlans.ownerUserId, userId) // Only owner can lock destination
      ))
      .returning();

    if (!result[0]) {
      throw new Error('Travel plan not found or user not authorized to lock destination');
    }

    return result[0];
  }

  async setBookingDeadline(shareCode: string, deadline: string): Promise<CollaborativeTravelPlan> {
    const result = await db.update(collaborativeTravelPlans)
      .set({ 
        bookingDeadline: new Date(deadline) 
      })
      .where(eq(collaborativeTravelPlans.shareCode, shareCode))
      .returning();

    if (!result[0]) {
      throw new Error('Travel plan not found');
    }

    return result[0];
  }

  async selectDestination(shareCode: string, destination: any, selectedBy: string): Promise<CollaborativeTravelPlan> {
    const result = await db.update(collaborativeTravelPlans)
      .set({ 
        status: 'destination_selected',
        selectedDestination: destination,
        destinationSelectedAt: new Date(),
        destinationSelectedBy: selectedBy,
        updatedAt: new Date()
      })
      .where(eq(collaborativeTravelPlans.shareCode, shareCode))
      .returning();
    return result[0];
  }

  async addTravelPlanMember(member: InsertTravelPlanMember): Promise<TravelPlanMember> {
    const result = await db.insert(travelPlanMembers).values(member).returning();
    return result[0];
  }

  async getTravelPlanMembers(travelPlanId: number): Promise<TravelPlanMember[]> {
    return await db.select().from(travelPlanMembers).where(eq(travelPlanMembers.travelPlanId, travelPlanId));
  }

  async getTravelPlanMemberByEmail(travelPlanId: number, email: string): Promise<TravelPlanMember | undefined> {
    const result = await db.select().from(travelPlanMembers)
      .where(and(eq(travelPlanMembers.travelPlanId, travelPlanId), eq(travelPlanMembers.friendEmail, email)))
      .limit(1);
    return result[0];
  }

  async submitDestinationVote(voteData: any): Promise<any> {
    try {
      const result = await db.insert(destinationVotes).values({
        travelPlanId: voteData.travelPlanId,
        voterName: voteData.voterName,
        voterEmail: voteData.voterEmail,
        destinationData: voteData.destinationData,
        voteType: voteData.voteType,
        priority: voteData.priority,
        comment: voteData.comment,
      }).returning();

      return result[0];
    } catch (error) {
      console.error('Error submitting destination vote:', error);
      throw error;
    }
  }

  async removeDestinationVote(voteId: number): Promise<boolean> {
    try {
      const result = await db.delete(destinationVotes)
        .where(eq(destinationVotes.id, voteId))
        .returning();

      return result.length > 0;
    } catch (error) {
      console.error('Error removing destination vote:', error);
      throw error;
    }
  }

  async getDestinationVotes(travelPlanId: number): Promise<DestinationVote[]> {
    return await db.select().from(destinationVotes).where(eq(destinationVotes.travelPlanId, travelPlanId));
  }

  async addTravelPlanComment(comment: InsertTravelPlanComment): Promise<TravelPlanComment> {
    const result = await db.insert(travelPlanComments).values(comment).returning();
    return result[0];
  }

  async getTravelPlanComments(travelPlanId: number): Promise<TravelPlanComment[]> {
    return await db.select().from(travelPlanComments).where(eq(travelPlanComments.travelPlanId, travelPlanId));
  }

  async trackFlightBookingClick(booking: InsertFlightBookingTracking): Promise<FlightBookingTracking> {
    const result = await db.insert(flightBookingTracking).values(booking).returning();
    return result[0];
  }

  async getFlightBookingClicks(travelPlanId: number): Promise<FlightBookingTracking[]> {
    return await db.select().from(flightBookingTracking).where(eq(flightBookingTracking.travelPlanId, travelPlanId));
  }

  async updateFlightBookingConfirmation(id: number, confirmed: boolean, bookingReference?: string): Promise<FlightBookingTracking> {
    const result = await db.update(flightBookingTracking).set({
      bookingConfirmed: confirmed,
      confirmedAt: confirmed ? new Date() : null,
      bookingReference: bookingReference || null
    }).where(eq(flightBookingTracking.id, id)).returning();
    return result[0];
  }

  // Enhanced collaborative features for new itinerary system
  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return result[0];
  }

  async createDeparturePoint(data: InsertDeparturePoint): Promise<DeparturePoint> {
    const result = await db.insert(departurePoints).values(data).returning();
    return result[0];
  }

  async createParticipant(data: InsertParticipant): Promise<Participant> {
    const result = await db.insert(participants).values(data).returning();
    return result[0];
  }

  async updateParticipant(id: number, updates: Partial<Participant>): Promise<Participant> {
    const result = await db.update(participants)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(participants.id, id))
      .returning();
    return result[0];
  }

  async getParticipantById(id: number): Promise<Participant | undefined> {
    const result = await db.select().from(participants).where(eq(participants.id, id)).limit(1);
    return result[0];
  }

  async createFlightBooking(data: InsertFlightBooking): Promise<FlightBooking> {
    const result = await db.insert(flightBookings).values(data).returning();
    return result[0];
  }

  async getDeparturePointsWithParticipants(itineraryId: number): Promise<(DeparturePoint & { participants: Participant[] })[]> {
    const departurePointsResult = await db
      .select()
      .from(departurePoints)
      .where(eq(departurePoints.itineraryId, itineraryId));

    const result = [];
    for (const dp of departurePointsResult) {
      const participantsResult = await db
        .select()
        .from(participants)
        .where(eq(participants.departurePointId, dp.id));

      result.push({
        ...dp,
        participants: participantsResult,
      });
    }

    return result;
  }

  async getFlightsByOrigin(originAirportCode: string): Promise<Flight[]> {
    // First get the airport ID from the airport code
    const originAirport = await db.select().from(airports).where(eq(airports.code, originAirportCode)).limit(1);

    if (!originAirport.length) {
      return [];
    }

    return await db.select().from(flights).where(and(
      eq(flights.fromAirportId, originAirport[0].id),
      eq(flights.direct, true) // ONLY DIRECT FLIGHTS
    ));
  }

  async getFlightsBetweenAirports(fromAirportCode: string, toAirportCode: string): Promise<Flight[]> {
    // Get airport IDs from codes
    const fromAirport = await db.select().from(airports).where(eq(airports.code, fromAirportCode)).limit(1);
    const toAirport = await db.select().from(airports).where(eq(airports.code, toAirportCode)).limit(1);

    if (!fromAirport.length || !toAirport.length) {
      return [];
    }

    return await db.select().from(flights)
      .where(and(
        eq(flights.fromAirportId, fromAirport[0].id),
        eq(flights.toAirportId, toAirport[0].id),
        eq(flights.direct, true) // ONLY DIRECT FLIGHTS
      ));
  }

  // User Preferences
  async saveUserPreference(data: InsertUserPreference): Promise<UserPreference> {
    const result = await db.insert(userPreferences).values({
      ...data,
      interests: data.interests || [],
      activities: data.activities || []
    }).returning();
    return result[0];
  }

  async getUserPreference(userId: string): Promise<UserPreference | undefined> {
    const result = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
    return result[0];
  }

  async updateUserPreference(userId: string, updates: Partial<InsertUserPreference>): Promise<UserPreference> {
    const result = await db.update(userPreferences)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userPreferences.userId, userId))
      .returning();
    return result[0];
  }

  // Destination Recommendations
  async saveDestinationRecommendation(data: InsertDestinationRecommendation): Promise<DestinationRecommendation> {
    const result = await db.insert(destinationRecommendations).values({
      ...data,
      highlights: data.highlights || [],
      matchedPreferences: data.matchedPreferences || [],
      suggestedActivities: data.suggestedActivities || [],
      bestForUsers: data.bestForUsers || []
    }).returning();
    return result[0];
  }

  async getDestinationRecommendations(shareCode: string): Promise<DestinationRecommendation[]> {
    return await db.select().from(destinationRecommendations).where(eq(destinationRecommendations.shareCode, shareCode));
  }

  async deleteDestinationRecommendations(shareCode: string): Promise<void> {
    await db.delete(destinationRecommendations).where(eq(destinationRecommendations.shareCode, shareCode));
  }

  // Cancel collaborative trip
  async cancelCollaborativeTrip(tripId: number): Promise<CollaborativeTravelPlan> {
    const result = await db.update(collaborativeTravelPlans)
      .set({ 
        status: 'cancelled',
        updatedAt: new Date() 
      })
      .where(eq(collaborativeTravelPlans.id, tripId))
      .returning();
    return result[0];
  }
}

export const storage = new DatabaseStorage();