import { pgTable, text, serial, integer, boolean, numeric, json, varchar, timestamp, index, jsonb } from "drizzle-orm/pg-core";
import { sql } from 'drizzle-orm';
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for express-session
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: json("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User authentication table - Updated to support guest users
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  name: varchar("name", { length: 100 }),
  email: varchar("email").unique(),
  phone: varchar("phone", { length: 20 }),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  provider: varchar("provider"), // "google", "facebook", "microsoft", "local", null for guests
  providerId: varchar("provider_id"), // Google ID, etc.
  isGuest: boolean("is_guest").default(false),
  anonymousToken: varchar("anonymous_token").unique(), // For guest users
  preferredStartingPoint: varchar("preferred_starting_point", { length: 100 }), // User's preferred departure city
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// User search history
export const userSearchHistory = pgTable("user_search_history", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id),
  searchData: json("search_data").notNull(),
  searchResults: json("search_results"),
  title: varchar("title", { length: 200 }),
  isFavorite: boolean("is_favorite").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Saved searches for quick access
export const savedSearches = pgTable("saved_searches", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").references(() => users.id),
  title: varchar("title", { length: 200 }).notNull(),
  searchData: json("search_data").notNull(),
  searchResults: json("search_results"),
  isPersonal: boolean("is_personal").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const cities = pgTable("cities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  code: text("code").notNull().unique(),
  thumbnailUrl: text("thumbnail_url"),
  latitude: numeric("latitude"),
  longitude: numeric("longitude"),
});

export const airports = pgTable("airports", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  cityId: integer("city_id").references(() => cities.id),
  type: text("type").notNull(), // "international", "domestic", "regional"
});

export const hotels = pgTable("hotels", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  cityId: integer("city_id").references(() => cities.id),
  rating: integer("rating"),
  pricePerNight: numeric("price_per_night"),
  available: boolean("available").default(true),
});

export const flights = pgTable("flights", {
  id: serial("id").primaryKey(),
  fromAirportId: integer("from_airport_id").references(() => airports.id),
  toAirportId: integer("to_airport_id").references(() => airports.id),
  price: numeric("price").notNull(),
  duration: text("duration"), // "2h 30m"
  direct: boolean("direct").default(true),
  airline: varchar("airline", { length: 100 }), // "British Airways", "easyJet"
  flightNumber: varchar("flight_number", { length: 10 }), // "BA1234", "EZY5678"
  departureTime: varchar("departure_time", { length: 5 }), // "08:30", "14:15"
  arrivalTime: varchar("arrival_time", { length: 5 }), // "10:45", "17:30"
  operatingDays: text("operating_days").array(), // ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
  frequency: integer("frequency").default(1), // flights per day
  aircraft: varchar("aircraft", { length: 50 }), // "Boeing 737", "Airbus A320"
  seasonalOperation: boolean("seasonal_operation").default(false), // true for seasonal routes
});

export const searchRequests = pgTable("search_requests", {
  id: serial("id").primaryKey(),
  departureCities: json("departure_cities").$type<string[]>().notNull(),
  departureDate: text("departure_date").notNull(),
  returnDate: text("return_date"), // Optional return date
  preferredTime: text("preferred_time"),
  hotelBrands: json("hotel_brands").$type<string[]>().notNull(),
  adults: integer("adults").notNull().default(1),
  children: integer("children").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

// City tags table for associating people with cities
export const cityTags = pgTable("city_tags", {
  id: serial("id").primaryKey(),
  cityId: integer("city_id").notNull().references(() => cities.id),
  personName: varchar("person_name", { length: 100 }).notNull(),
  taggedBy: varchar("tagged_by", { length: 100 }), // Optional: who tagged this person
  createdAt: timestamp("created_at").defaultNow(),
});

// Shared travel plans table
export const sharedTravelPlans = pgTable("shared_travel_plans", {
  id: serial("id").primaryKey(),
  shareCode: varchar("share_code", { length: 50 }).notNull().unique(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  searchData: json("search_data"), // Store the search parameters
  results: json("results"), // Store the search results
  createdBy: varchar("created_by", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
  lastVisited: timestamp("last_visited").defaultNow(),
  selectedDestination: json("selected_destination"),
  status: varchar("status", { length: 20 }).default("active"), // active, completed, past
});



// Trip participants for shared plans
export const tripParticipants = pgTable("trip_participants", {
  id: serial("id").primaryKey(),
  shareCode: varchar("share_code", { length: 50 }).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 200 }),
  startingAirport: varchar("starting_airport", { length: 10 }),
  bookingStatus: varchar("booking_status", { length: 20 }).default("pending"), // pending, confirmed, cancelled
  bookingDetails: json("booking_details"),
  userId: varchar("user_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Friend preferences for shared plans
export const friendPreferences = pgTable("friend_preferences", {
  id: serial("id").primaryKey(),
  sharedPlanId: integer("shared_plan_id").notNull().references(() => sharedTravelPlans.id),
  friendName: varchar("friend_name", { length: 100 }).notNull(),
  preferredCities: text("preferred_cities").array(),
  notes: text("notes"),
  submittedAt: timestamp("submitted_at").defaultNow(),
});

// Trip tags for personal and friend tagging
export const tripTags = pgTable("trip_tags", {
  id: serial("id").primaryKey(),
  tripId: varchar("trip_id", { length: 100 }).notNull(), // unique identifier for the trip
  tagType: varchar("tag_type", { length: 50 }).notNull(), // "personal", "friend_location", "friend_trip"
  taggedBy: varchar("tagged_by", { length: 100 }).notNull(), // who created the tag
  targetPerson: varchar("target_person", { length: 100 }), // for friend tags
  cityId: integer("city_id").references(() => cities.id),
  destinationName: varchar("destination_name", { length: 200 }),
  description: text("description"),
  isBooked: boolean("is_booked").default(false),
  bookedAt: timestamp("booked_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Enhanced collaborative travel plans - Updated to match requirements
export const collaborativeTravelPlans = pgTable("collaborative_travel_plans", {
  id: serial("id").primaryKey(),
  shareCode: varchar("share_code", { length: 50 }).notNull().unique(),
  initiatorName: varchar("initiator_name", { length: 100 }).notNull(),
  initiatorEmail: varchar("initiator_email", { length: 255 }),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  searchData: json("search_data").notNull(), // Original search parameters
  searchResults: json("search_results").notNull(), // Search results
  status: varchar("status", { length: 50 }).default("active"), // "active", "voting_open", "voting_closed", "destination_selected", "booking", "completed", "expired"
  selectedDestination: json("selected_destination"), // Final chosen destination
  votingDeadline: timestamp("voting_deadline"),
  votingClosedAt: timestamp("voting_closed_at"), // When organizer closed the voting
  votingClosedBy: varchar("voting_closed_by", { length: 255 }), // Who closed the voting
  destinationSelectedAt: timestamp("destination_selected_at"), // When organizer selected final destination
  destinationSelectedBy: varchar("destination_selected_by", { length: 255 }), // Who selected the destination
  isConfirmed: boolean("is_confirmed").default(false), // True when organizer confirms final plan
  confirmedAt: timestamp("confirmed_at"), // When organizer confirmed the plan
  bookingDeadline: timestamp("booking_deadline"), // Deadline set by organizer for bookings
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  ownerUserId: varchar("owner_user_id").references(() => users.id),
  name: varchar("name", { length: 200 }),
  tripDates: json("trip_dates"), // Optional start/end dates
  destinationAirportCode: varchar("destination_airport_code", { length: 10 }), // Selected destination
  shareUrlToken: varchar("share_url_token", { length: 50 }).unique(),
  passwordHash: varchar("password_hash", { length: 255 }), // Optional password protection
});

// Departure points for each itinerary
export const departurePoints = pgTable("departure_points", {
  id: serial("id").primaryKey(),
  itineraryId: integer("itinerary_id").notNull().references(() => collaborativeTravelPlans.id),
  airportCode: varchar("airport_code", { length: 10 }).notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Participants in each itinerary
export const participants = pgTable("participants", {
  id: serial("id").primaryKey(),
  departurePointId: integer("departure_point_id").notNull().references(() => departurePoints.id),
  userId: varchar("user_id").references(() => users.id), // Null for guest users
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  status: varchar("status", { length: 20 }).default("invited"), // "invited", "identified", "booked", "not_attending"
  bookedAt: timestamp("booked_at"),
  // Booking confirmation details
  hasConfirmedBooking: boolean("has_confirmed_booking").default(false),
  confirmedFlightNumber: varchar("confirmed_flight_number", { length: 20 }),
  confirmedDepartureCity: varchar("confirmed_departure_city", { length: 100 }),
  bookingConfirmedAt: timestamp("booking_confirmed_at"),
  // Attendance confirmation
  hasConfirmedAttendance: boolean("has_confirmed_attendance").default(false),
  attendanceConfirmedAt: timestamp("attendance_confirmed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Flight booking information
export const flightBookings = pgTable("flight_bookings", {
  id: serial("id").primaryKey(),
  participantId: integer("participant_id").notNull().references(() => participants.id),
  bookedViaTripCom: boolean("booked_via_trip_com").default(false),
  airline: varchar("airline", { length: 100 }),
  flightNumber: varchar("flight_number", { length: 20 }),
  departureTime: timestamp("departure_time"),
  bookingReference: varchar("booking_reference", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
});

// Friends invited to collaborative trips
export const travelPlanMembers = pgTable("travel_plan_members", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  friendName: varchar("friend_name", { length: 100 }).notNull(),
  friendEmail: varchar("friend_email", { length: 255 }),
  friendPhone: varchar("friend_phone", { length: 20 }),
  profileImageUrl: varchar("profile_image_url"),
  invitationSent: boolean("invitation_sent").default(false),
  invitationSentAt: timestamp("invitation_sent_at"),
  hasJoined: boolean("has_joined").default(false),
  joinedAt: timestamp("joined_at"),
  role: varchar("role", { length: 50 }).default("member"), // "member", "coordinator"
  createdAt: timestamp("created_at").defaultNow(),
});

// Voting on destinations
export const destinationVotes = pgTable("destination_votes", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  memberId: integer("member_id").references(() => travelPlanMembers.id),
  voterName: varchar("voter_name", { length: 100 }).notNull(),
  voterEmail: varchar("voter_email", { length: 255 }),
  destinationData: json("destination_data").notNull(), // The destination being voted on
  voteType: varchar("vote_type", { length: 20 }).notNull(), // "like", "love", "dislike", "maybe"
  priority: integer("priority").default(5), // 1-10 scale
  comment: text("comment"),
  votedAt: timestamp("voted_at").defaultNow(),
});

// Comments and discussions on travel plans
export const travelPlanComments = pgTable("travel_plan_comments", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  memberId: integer("member_id").references(() => travelPlanMembers.id),
  commenterName: varchar("commenter_name", { length: 100 }).notNull(),
  commenterEmail: varchar("commenter_email", { length: 255 }),
  message: text("message").notNull(),
  replyToId: integer("reply_to_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Flight booking clicks and confirmations
export const flightBookingTracking = pgTable("flight_booking_tracking", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  memberId: integer("member_id").references(() => travelPlanMembers.id),
  bookerName: varchar("booker_name", { length: 100 }).notNull(),
  bookerEmail: varchar("booker_email", { length: 255 }),
  flightDetails: json("flight_details").notNull(), // Flight information
  clickedAt: timestamp("clicked_at").defaultNow(),
  bookingConfirmed: boolean("booking_confirmed").default(false),
  confirmedAt: timestamp("confirmed_at"),
  numberOfTravelers: integer("number_of_travelers").default(1),
  bookingReference: varchar("booking_reference", { length: 100 }),
  totalAmount: numeric("total_amount"),
  currency: varchar("currency", { length: 10 }),
});

// Trip bookings for tracking confirmed trips
export const tripBookings = pgTable("trip_bookings", {
  id: serial("id").primaryKey(),
  tripTagId: integer("trip_tag_id").notNull().references(() => tripTags.id),
  bookingReference: varchar("booking_reference", { length: 100 }),
  bookingType: varchar("booking_type", { length: 50 }).notNull(), // "flight", "hotel", "package"
  bookingDetails: json("booking_details"), // flight/hotel details
  bookingDate: timestamp("booking_date").defaultNow(),
  totalAmount: numeric("total_amount"),
  currency: varchar("currency", { length: 10 }),
  confirmationStatus: varchar("confirmation_status", { length: 50 }).default("pending"), // "pending", "confirmed", "cancelled"
});

// User preferences for AI recommendations
export const userPreferences = pgTable("user_preferences", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().references(() => users.id),
  interests: json("interests").notNull().$type<string[]>(),
  budgetRange: varchar("budget_range", { length: 50 }),
  travelStyle: varchar("travel_style", { length: 100 }),
  activities: json("activities").$type<string[]>(),
  preferences: text("preferences"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// AI recommendations for destinations in shared travel plans
export const destinationRecommendations = pgTable("destination_recommendations", {
  id: serial("id").primaryKey(),
  shareCode: varchar("share_code", { length: 50 }).notNull(),
  destinationName: varchar("destination_name", { length: 100 }).notNull(),
  score: integer("score").notNull(),
  reasoning: text("reasoning").notNull(),
  highlights: json("highlights").notNull().$type<string[]>(),
  matchedPreferences: json("matched_preferences").notNull().$type<string[]>(),
  suggestedActivities: json("suggested_activities").notNull().$type<string[]>(),
  budgetFit: varchar("budget_fit", { length: 20 }).notNull(),
  bestForUsers: json("best_for_users").notNull().$type<string[]>(),
  createdAt: timestamp("created_at").defaultNow(),
});

// OpenFlights data tracking
// OpenFlights migration tracking
export const openflightsData = pgTable("openflights_data", {
  id: serial("id").primaryKey(),
  dataType: varchar("data_type", { length: 50 }).notNull(), // "airports", "routes", "airlines", "full_update"
  lastUpdated: timestamp("last_updated").defaultNow(),
  recordCount: integer("record_count").default(0),
  status: varchar("status", { length: 20 }).default("pending"), // "pending", "completed", "failed"
  errorMessage: text("error_message"),
  fileSize: integer("file_size"), // in bytes
  processingTime: integer("processing_time"), // in seconds
});

// OpenFlights Countries data
export const ofCountries = pgTable("of_countries", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  isoCode: varchar("iso_code", { length: 2 }),
  dafifCode: varchar("dafif_code", { length: 2 }),
});

// OpenFlights Airlines data
export const ofAirlines = pgTable("of_airlines", {
  id: serial("id").primaryKey(),
  airlineId: integer("airline_id").unique(), // Original OpenFlights ID
  name: text("name").notNull(),
  alias: text("alias"),
  iata: varchar("iata", { length: 2 }),
  icao: varchar("icao", { length: 3 }),
  callsign: text("callsign"),
  country: text("country"),
  active: boolean("active").default(true),
});

// OpenFlights Airports data
export const ofAirports = pgTable("of_airports", {
  id: serial("id").primaryKey(),
  airportId: integer("airport_id").unique(), // Original OpenFlights ID
  name: text("name").notNull(),
  city: text("city").notNull(),
  country: text("country").notNull(),
  iata: varchar("iata", { length: 3 }),
  icao: varchar("icao", { length: 4 }),
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
  altitude: integer("altitude"), // in feet
  timezone: numeric("timezone", { precision: 4, scale: 1 }), // UTC offset
  dst: varchar("dst", { length: 1 }), // Daylight savings time
  tzDatabase: text("tz_database"), // Timezone database
  type: text("type"),
  source: text("source"),
});

// OpenFlights Routes data
export const ofRoutes = pgTable("of_routes", {
  id: serial("id").primaryKey(),
  airline: varchar("airline", { length: 3 }),
  airlineId: integer("airline_id"),
  sourceAirport: varchar("source_airport", { length: 4 }),
  sourceAirportId: integer("source_airport_id"),
  destinationAirport: varchar("destination_airport", { length: 4 }),
  destinationAirportId: integer("destination_airport_id"),
  codeshare: boolean("codeshare").default(false),
  stops: integer("stops").default(0),
  equipment: text("equipment"), // Aircraft types
});

// Itinerary data for collaborative trips
export const itineraryDays = pgTable("itinerary_days", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  dayNumber: integer("day_number").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const itineraryActivities = pgTable("itinerary_activities", {
  id: serial("id").primaryKey(),
  itineraryDayId: integer("itinerary_day_id").notNull().references(() => itineraryDays.id),
  type: varchar("type", { length: 50 }).notNull(), // "flight", "hotel", "activity", "dining", "transport", "free-time"
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  startTime: varchar("start_time", { length: 10 }), // HH:MM
  endTime: varchar("end_time", { length: 10 }), // HH:MM
  location: varchar("location", { length: 200 }),
  cost: numeric("cost"),
  currency: varchar("currency", { length: 10 }),
  bookingReference: varchar("booking_reference", { length: 100 }),
  assignedTo: json("assigned_to").$type<string[]>(), // Array of member emails
  status: varchar("status", { length: 20 }).default("planned"), // "planned", "booked", "completed", "cancelled"
  priority: varchar("priority", { length: 10 }).default("medium"), // "low", "medium", "high"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Expense tracking for collaborative trips
export const tripExpenses = pgTable("trip_expenses", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  title: varchar("title", { length: 200 }).notNull(),
  amount: numeric("amount").notNull(),
  currency: varchar("currency", { length: 10 }).notNull(),
  category: varchar("category", { length: 50 }).notNull(), // "accommodation", "food", "transport", "activities", "shopping", "other"
  paidBy: varchar("paid_by", { length: 100 }).notNull(),
  paidByEmail: varchar("paid_by_email", { length: 255 }).notNull(),
  splitAmong: json("split_among").$type<string[]>().notNull(), // Array of member emails
  splitType: varchar("split_type", { length: 20 }).default("equal"), // "equal", "custom", "percentage"
  customSplits: json("custom_splits"), // { email: amount } for custom splits
  receiptUrl: varchar("receipt_url", { length: 500 }),
  notes: text("notes"),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  status: varchar("status", { length: 20 }).default("pending"), // "pending", "approved", "settled"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Expense settlements tracking
export const expenseSettlements = pgTable("expense_settlements", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  fromEmail: varchar("from_email", { length: 255 }).notNull(),
  toEmail: varchar("to_email", { length: 255 }).notNull(),
  amount: numeric("amount").notNull(),
  currency: varchar("currency", { length: 10 }).notNull(),
  status: varchar("status", { length: 20 }).default("pending"), // "pending", "completed"
  paymentMethod: varchar("payment_method", { length: 50 }), // "cash", "venmo", "paypal", "bank_transfer"
  referenceNumber: varchar("reference_number", { length: 100 }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  settledAt: timestamp("settled_at"),
});

// Flight cache for Amadeus API responses
export const flightCache = pgTable("flight_cache", {
  id: serial("id").primaryKey(),
  origin: varchar("origin", { length: 3 }).notNull(),
  destination: varchar("destination", { length: 3 }).notNull(),
  departureDate: varchar("departure_date", { length: 10 }).notNull(), // YYYY-MM-DD
  searchParams: text("search_params"),
  data: json("data").notNull(),
  lastUpdated: timestamp("last_updated").defaultNow(),
}, (table) => [
  // Composite unique index for cache key
  index("idx_flight_cache_key").on(table.origin, table.destination, table.departureDate),
]);

// Origin-destination cache table for daily flight destination data
// CRITICAL: Environment separation ensures dev synthetic data never appears in production
export const originDestinationCache = pgTable("origin_destination_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  originAirport: varchar("origin_airport", { length: 3 }).notNull(), // IATA code
  destinationAirport: varchar("destination_airport", { length: 3 }).notNull(), // IATA code
  searchDate: varchar("search_date", { length: 10 }).notNull(), // YYYY-MM-DD format
  isDirectFlight: boolean("is_direct_flight").default(true), // Track if this is a direct flight
  environment: varchar("environment", { length: 20 }).notNull().default("development"), // "development", "production"
  dataSource: varchar("data_source", { length: 20 }).notNull().default("amadeus_test"), // "amadeus_test", "amadeus_prod"
  priceData: jsonb("price_data"), // Store price and flight details from Amadeus
  cacheMetadata: jsonb("cache_metadata"), // Store API response metadata
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  // Composite index for fast lookups by origin + date + environment
  index("idx_origin_date_env").on(table.originAirport, table.searchDate, table.environment),
  // Composite index for fast lookups by destination + date + environment  
  index("idx_destination_date_env").on(table.destinationAirport, table.searchDate, table.environment),
  // Unique constraint to prevent duplicates per environment
  index("idx_origin_dest_date_env_unique").on(table.originAirport, table.destinationAirport, table.searchDate, table.environment),
]);

// Confirmed Itinerary Management Tables
export const itineraryConfirmations = pgTable("itinerary_confirmations", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  finalDestination: json("final_destination").notNull(), // Selected destination with flights and hotels
  bookingDeadline: timestamp("booking_deadline").notNull(),
  organizerNotes: text("organizer_notes"),
  status: varchar("status", { length: 20 }).default("confirmed"), // "confirmed", "locked", "expired"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const participantBookingConfirmations = pgTable("participant_booking_confirmations", {
  id: serial("id").primaryKey(),
  travelPlanId: integer("travel_plan_id").notNull().references(() => collaborativeTravelPlans.id),
  participantName: varchar("participant_name", { length: 100 }).notNull(),
  participantEmail: varchar("participant_email", { length: 255 }).notNull(),
  startingPoint: varchar("starting_point", { length: 100 }).notNull(),
  flightConfirmation: json("flight_confirmation").notNull(), // Flight booking details
  hotelConfirmation: json("hotel_confirmation"), // Hotel booking details (optional)
  attendanceConfirmed: boolean("attendance_confirmed").default(false),
  notes: text("notes"),
  bookingStatus: varchar("booking_status", { length: 20 }).default("pending"), // "pending", "confirmed", "cancelled"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({ createdAt: true, updatedAt: true });
export const insertUserSearchHistorySchema = createInsertSchema(userSearchHistory).omit({ id: true, createdAt: true });
export const insertSavedSearchSchema = createInsertSchema(savedSearches).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCitySchema = createInsertSchema(cities).omit({ id: true });
export const insertAirportSchema = createInsertSchema(airports).omit({ id: true });
export const insertHotelSchema = createInsertSchema(hotels).omit({ id: true });
export const insertFlightSchema = createInsertSchema(flights).omit({ id: true });
export const insertSearchRequestSchema = createInsertSchema(searchRequests).omit({ id: true });
export const insertCityTagSchema = createInsertSchema(cityTags).omit({ id: true, createdAt: true });
export const insertSharedTravelPlanSchema = createInsertSchema(sharedTravelPlans).omit({ id: true, createdAt: true });

export const insertTripParticipantSchema = createInsertSchema(tripParticipants).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFriendPreferenceSchema = createInsertSchema(friendPreferences).omit({ id: true, submittedAt: true });
export const insertTripTagSchema = createInsertSchema(tripTags).omit({ id: true, createdAt: true });
export const insertTripBookingSchema = createInsertSchema(tripBookings).omit({ id: true, bookingDate: true });
export const insertOpenflightsDataSchema = createInsertSchema(openflightsData).omit({ id: true, lastUpdated: true });
export const insertOfCountrySchema = createInsertSchema(ofCountries).omit({ id: true });
export const insertOfAirlineSchema = createInsertSchema(ofAirlines).omit({ id: true });
export const insertOfAirportSchema = createInsertSchema(ofAirports).omit({ id: true });
export const insertOfRouteSchema = createInsertSchema(ofRoutes).omit({ id: true });
export const insertUserPreferenceSchema = createInsertSchema(userPreferences).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDestinationRecommendationSchema = createInsertSchema(destinationRecommendations).omit({ id: true, createdAt: true });
export const insertItineraryDaySchema = createInsertSchema(itineraryDays).omit({ id: true, createdAt: true, updatedAt: true });
export const insertItineraryActivitySchema = createInsertSchema(itineraryActivities).omit({ id: true, createdAt: true, updatedAt: true });
export const insertTripExpenseSchema = createInsertSchema(tripExpenses).omit({ id: true, createdAt: true, updatedAt: true });
export const insertExpenseSettlementSchema = createInsertSchema(expenseSettlements).omit({ id: true, createdAt: true, settledAt: true });
export const insertItineraryConfirmationSchema = createInsertSchema(itineraryConfirmations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertParticipantBookingConfirmationSchema = createInsertSchema(participantBookingConfirmations).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFlightCacheSchema = createInsertSchema(flightCache).omit({ id: true, lastUpdated: true });
export const insertOriginDestinationCacheSchema = createInsertSchema(originDestinationCache).omit({ id: true, createdAt: true, updatedAt: true });

// Collaborative travel schemas - Updated for new structure
export const insertCollaborativeTravelPlanSchema = createInsertSchema(collaborativeTravelPlans).omit({ id: true, createdAt: true, updatedAt: true });
export const insertDeparturePointSchema = createInsertSchema(departurePoints).omit({ id: true, createdAt: true });
export const insertParticipantSchema = createInsertSchema(participants).omit({ id: true, createdAt: true, updatedAt: true });
export const insertFlightBookingSchema = createInsertSchema(flightBookings).omit({ id: true, createdAt: true });
export const insertTravelPlanMemberSchema = createInsertSchema(travelPlanMembers).omit({ id: true, createdAt: true });
export const insertDestinationVoteSchema = createInsertSchema(destinationVotes).omit({ id: true, votedAt: true });
export const insertTravelPlanCommentSchema = createInsertSchema(travelPlanComments).omit({ id: true, createdAt: true });
export const insertFlightBookingTrackingSchema = createInsertSchema(flightBookingTracking).omit({ id: true, clickedAt: true });

export type User = typeof users.$inferSelect;
export type UserSearchHistory = typeof userSearchHistory.$inferSelect;
export type SavedSearch = typeof savedSearches.$inferSelect;
export type City = typeof cities.$inferSelect;
export type Airport = typeof airports.$inferSelect;
export type Hotel = typeof hotels.$inferSelect;
export type Flight = typeof flights.$inferSelect;
export type SearchRequest = typeof searchRequests.$inferSelect;
export type CityTag = typeof cityTags.$inferSelect;
export type SharedTravelPlan = typeof sharedTravelPlans.$inferSelect;
export type TripParticipant = typeof tripParticipants.$inferSelect;
export type FriendPreference = typeof friendPreferences.$inferSelect;
export type TripTag = typeof tripTags.$inferSelect;
export type TripBooking = typeof tripBookings.$inferSelect;
export type OpenflightsData = typeof openflightsData.$inferSelect;
export type OfCountry = typeof ofCountries.$inferSelect;
export type OfAirline = typeof ofAirlines.$inferSelect;
export type OfAirport = typeof ofAirports.$inferSelect;
export type OfRoute = typeof ofRoutes.$inferSelect;
export type InsertOfCountry = z.infer<typeof insertOfCountrySchema>;
export type InsertOfAirline = z.infer<typeof insertOfAirlineSchema>;
export type InsertOfAirport = z.infer<typeof insertOfAirportSchema>;
export type InsertOfRoute = z.infer<typeof insertOfRouteSchema>;
export type UserPreference = typeof userPreferences.$inferSelect;
export type DestinationRecommendation = typeof destinationRecommendations.$inferSelect;
export type ItineraryDay = typeof itineraryDays.$inferSelect;
export type ItineraryActivity = typeof itineraryActivities.$inferSelect;
export type TripExpense = typeof tripExpenses.$inferSelect;
export type ExpenseSettlement = typeof expenseSettlements.$inferSelect;
export type ItineraryConfirmation = typeof itineraryConfirmations.$inferSelect;
export type ParticipantBookingConfirmation = typeof participantBookingConfirmations.$inferSelect;
export type FlightCache = typeof flightCache.$inferSelect;
export type OriginDestinationCache = typeof originDestinationCache.$inferSelect;
export type InsertOriginDestinationCache = z.infer<typeof insertOriginDestinationCacheSchema>;

// Collaborative travel types
export type CollaborativeTravelPlan = typeof collaborativeTravelPlans.$inferSelect;
export type DeparturePoint = typeof departurePoints.$inferSelect;
export type Participant = typeof participants.$inferSelect;
export type FlightBooking = typeof flightBookings.$inferSelect;
export type TravelPlanMember = typeof travelPlanMembers.$inferSelect;
export type DestinationVote = typeof destinationVotes.$inferSelect;
export type TravelPlanComment = typeof travelPlanComments.$inferSelect;
export type FlightBookingTracking = typeof flightBookingTracking.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpsertUser = typeof users.$inferInsert;
export type InsertUserSearchHistory = z.infer<typeof insertUserSearchHistorySchema>;
export type InsertSavedSearch = z.infer<typeof insertSavedSearchSchema>;
export type InsertCity = z.infer<typeof insertCitySchema>;
export type InsertAirport = z.infer<typeof insertAirportSchema>;
export type InsertHotel = z.infer<typeof insertHotelSchema>;
export type InsertFlight = z.infer<typeof insertFlightSchema>;
export type InsertSearchRequest = z.infer<typeof insertSearchRequestSchema>;
export type InsertCityTag = z.infer<typeof insertCityTagSchema>;
export type InsertSharedTravelPlan = z.infer<typeof insertSharedTravelPlanSchema>;
export type InsertFriendPreference = z.infer<typeof insertFriendPreferenceSchema>;
export type InsertTripTag = z.infer<typeof insertTripTagSchema>;
export type InsertTripBooking = z.infer<typeof insertTripBookingSchema>;
export type InsertOpenflightsData = z.infer<typeof insertOpenflightsDataSchema>;
export type InsertUserPreference = z.infer<typeof insertUserPreferenceSchema>;
export type InsertDestinationRecommendation = z.infer<typeof insertDestinationRecommendationSchema>;
export type InsertItineraryDay = z.infer<typeof insertItineraryDaySchema>;
export type InsertItineraryActivity = z.infer<typeof insertItineraryActivitySchema>;
export type InsertTripExpense = z.infer<typeof insertTripExpenseSchema>;
export type InsertExpenseSettlement = z.infer<typeof insertExpenseSettlementSchema>;
export type InsertItineraryConfirmation = z.infer<typeof insertItineraryConfirmationSchema>;
export type InsertParticipantBookingConfirmation = z.infer<typeof insertParticipantBookingConfirmationSchema>;
export type InsertFlightCache = z.infer<typeof insertFlightCacheSchema>;

// ============================================================================
// ENHANCED DATA MANAGEMENT TABLES
// ============================================================================

// Enhanced city images for dynamic background slideshow
export const cityImages = pgTable("city_images", {
  id: serial("id").primaryKey(),
  cityName: varchar("city_name", { length: 100 }).notNull(),
  countryName: varchar("country_name", { length: 100 }).notNull(),
  imageUrl: text("image_url").notNull(),
  altText: text("alt_text"),
  photographerCredit: varchar("photographer_credit", { length: 100 }),
  landmarkName: varchar("landmark_name", { length: 100 }),
  isActive: boolean("is_active").default(true),
  displayOrder: integer("display_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Enhanced airport mappings combining manual data with OpenFlights
export const enhancedAirports = pgTable("enhanced_airports", {
  id: serial("id").primaryKey(),
  cityName: varchar("city_name", { length: 100 }).notNull(),
  countryName: varchar("country_name", { length: 100 }).notNull(),
  iataCode: varchar("iata_code", { length: 3 }),
  icaoCode: varchar("icao_code", { length: 4 }),
  cityCode: varchar("city_code", { length: 3 }),
  airportName: text("airport_name"),
  timeZone: varchar("time_zone", { length: 10 }),
  latitude: numeric("latitude", { precision: 10, scale: 6 }),
  longitude: numeric("longitude", { precision: 10, scale: 6 }),
  elevation: integer("elevation"),
  isMainAirport: boolean("is_main_airport").default(false),
  isPrimaryCity: boolean("is_primary_city").default(false), // for cities with multiple airports
  dataSource: varchar("data_source", { length: 20 }).default("manual"), // 'manual', 'openflights', 'amadeus'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Hotel brand configurations
export const hotelBrands = pgTable("hotel_brands", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  brandCode: varchar("brand_code", { length: 20 }),
  logoUrl: text("logo_url"),
  tier: varchar("tier", { length: 20 }), // 'luxury', 'premium', 'standard', 'budget'
  parentCompany: varchar("parent_company", { length: 100 }),
  websiteUrl: text("website_url"),
  isActive: boolean("is_active").default(true),
  displayOrder: integer("display_order").default(0),
  regions: text("regions").array(), // Available regions
  createdAt: timestamp("created_at").defaultNow(),
});

// Currency and exchange rate data
export const currencies = pgTable("currencies", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 3 }).notNull().unique(), // USD, EUR, GBP
  name: varchar("name", { length: 50 }).notNull(), // US Dollar, Euro, British Pound
  symbol: varchar("symbol", { length: 5 }).notNull(), // $, €, £
  exchangeRateToUSD: numeric("exchange_rate_to_usd", { precision: 10, scale: 6 }),
  lastUpdated: timestamp("last_updated").defaultNow(),
  isActive: boolean("is_active").default(true),
});

// Enhanced schemas for new tables
export const insertCityImageSchema = createInsertSchema(cityImages).omit({ id: true, createdAt: true });
export const insertEnhancedAirportSchema = createInsertSchema(enhancedAirports).omit({ id: true, createdAt: true, updatedAt: true });
export const insertHotelBrandSchema = createInsertSchema(hotelBrands).omit({ id: true, createdAt: true });
export const insertCurrencySchema = createInsertSchema(currencies).omit({ id: true, lastUpdated: true });

// Enhanced types
export type CityImage = typeof cityImages.$inferSelect;
export type EnhancedAirport = typeof enhancedAirports.$inferSelect;
export type HotelBrand = typeof hotelBrands.$inferSelect;
export type Currency = typeof currencies.$inferSelect;

export type InsertCityImage = z.infer<typeof insertCityImageSchema>;
export type InsertEnhancedAirport = z.infer<typeof insertEnhancedAirportSchema>;
export type InsertHotelBrand = z.infer<typeof insertHotelBrandSchema>;
export type InsertCurrency = z.infer<typeof insertCurrencySchema>;

// Collaborative travel insert types
export type InsertCollaborativeTravelPlan = z.infer<typeof insertCollaborativeTravelPlanSchema>;
export type InsertDeparturePoint = z.infer<typeof insertDeparturePointSchema>;
export type InsertParticipant = z.infer<typeof insertParticipantSchema>;
export type InsertFlightBooking = z.infer<typeof insertFlightBookingSchema>;
export type InsertTravelPlanMember = z.infer<typeof insertTravelPlanMemberSchema>;
export type InsertDestinationVote = z.infer<typeof insertDestinationVoteSchema>;
export type InsertTravelPlanComment = z.infer<typeof insertTravelPlanCommentSchema>;
export type InsertFlightBookingTracking = z.infer<typeof insertFlightBookingTrackingSchema>;

// API response types
export interface CityWithAirports extends City {
  airports: Airport[];
}

export interface DestinationResult {
  city: City;
  airports: Airport[];
  hotels: Hotel[];
  flights: {
    from: string;
    price: number;
    duration: string;
  }[];
  hotelBrands: string[];
}

export interface CountryGroup {
  country: string;
  destinations: DestinationResult[];
  count: number;
}

export interface SearchResponse {
  destinationsByCountry: CountryGroup[];
  destinations: DestinationResult[]; // Maintained for backward compatibility
  totalResults: number;
  matchingHotelBrands?: number;
  additionalDestinations?: number;
}