
import { Router } from "express";
import { flightDataService } from "../flight-data-service";
import { flightTimetableService } from "../flight-timetable-service";
import { amadeusService } from "../amadeus-service";
import { storage } from "../database-storage";
import { z } from "zod";

const router = Router();

// Simple duration formatter function
function formatDuration(isoDuration: string): string {
  if (!isoDuration) return 'N/A';
  
  // Parse ISO 8601 duration format PT1H30M -> 1h 30m
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
  if (!match) return isoDuration;
  
  const hours = match[1] ? parseInt(match[1]) : 0;
  const minutes = match[2] ? parseInt(match[2]) : 0;
  
  if (hours && minutes) {
    return `${hours}h ${minutes}m`;
  } else if (hours) {
    return `${hours}h`;
  } else if (minutes) {
    return `${minutes}m`;
  }
  
  return isoDuration;
}

const flightClickTrackingSchema = z.object({
  shareCode: z.string(),
  flightDetails: z.any(),
  bookerName: z.string(),
  bookerEmail: z.string(),
  numberOfTravelers: z.number().default(1),
  destination: z.string()
});

// Search for flights using external APIs
router.post("/api/flights/search", async (req, res) => {
  try {
    const { departure, destination, departureDate, returnDate } = req.body;

    if (!departure || !destination || !departureDate) {
      return res.status(400).json({ error: "Missing required parameters" });
    }

    console.log(`Searching flights from ${departure} to ${destination} on ${departureDate}`);
    const flights = await flightDataService.searchFlights({
      departure,
      destination,
      departureDate,
      returnDate
    });

    console.log(`Found ${flights.length} flights from external APIs`);
    res.json({ flights });
  } catch (error) {
    console.error("Error searching flights:", error);
    res.status(500).json({ error: "Failed to search flights" });
  }
});

// Get flight timetable information for a specific route
router.get("/api/flights/timetable/:from/:to", async (req, res) => {
  try {
    const { from, to } = req.params;

    if (!from || !to) {
      return res.status(400).json({ error: "Missing airport codes" });
    }

    console.log(`Getting flight timetable from ${from} to ${to}`);
    const timetable = await flightTimetableService.getFlightTimetable(from, to);

    if (!timetable) {
      return res.status(404).json({ error: "No flights found for this route" });
    }

    res.json({ timetable });
  } catch (error) {
    console.error("Error getting flight timetable:", error);
    res.status(500).json({ error: "Failed to get flight timetable" });
  }
});

// Get detailed flight options using Amadeus API for authentic data
router.get("/api/flights/detailed/:fromCity/:toCity", async (req, res) => {
  try {
    const { fromCity, toCity } = req.params;
    console.log(`🔍 Getting Amadeus flight details from ${fromCity} to ${toCity}`);

    // Get IATA codes directly using simple mapping, then Amadeus
    const simpleMapping: { [key: string]: string } = {
      'london': 'LHR',
      'paris': 'CDG',
      'new york': 'JFK',
      'tokyo': 'NRT',
      'barcelona': 'BCN',
      'rome': 'FCO',
      'amsterdam': 'AMS',
      'berlin': 'BER',
      'madrid': 'MAD',
      'dubai': 'DXB'
    };
    
    let fromCode = simpleMapping[fromCity?.toLowerCase()] || null;
    let toCode = simpleMapping[toCity?.toLowerCase()] || null;

    // If not in mapping, try Amadeus location search
    if (!fromCode) {
      const fromLocations = await amadeusService.searchLocations(fromCity, ['AIRPORT', 'CITY']);
      fromCode = fromLocations.length > 0 ? fromLocations[0].iataCode : null;
    }

    if (!toCode) {
      const toLocations = await amadeusService.searchLocations(toCity, ['AIRPORT', 'CITY']);
      toCode = toLocations.length > 0 ? toLocations[0].iataCode : null;
    }

    if (!fromCode || !toCode) {
      return res.status(404).json({ error: "Could not find airport codes for route" });
    }

    console.log(`✈️ Searching Amadeus flights ${fromCode} → ${toCode}`);

    // Get flight offers from Amadeus
    const flightOffers = await amadeusService.searchFlights({
      originLocationCode: fromCode,
      destinationLocationCode: toCode,
      departureDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 7 days from now
      adults: 1,
      max: 10 // Get up to 10 flight options
    });

    if (!flightOffers.length) {
      return res.status(404).json({ error: "No flights found for this route" });
    }

    // Format flight data for frontend
    const availableFlights = flightOffers.map((offer: any, index: number) => {
      const firstItinerary = offer.itineraries[0];
      const firstSegment = firstItinerary.segments[0];
      
      return {
        id: index + 1,
        airline: firstSegment.carrierCode,
        flight_number: `${firstSegment.carrierCode}${firstSegment.number}`,
        departure_time: new Date(firstSegment.departure.at).toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: false 
        }),
        arrival_time: new Date(firstSegment.arrival.at).toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: false 
        }),
        operating_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], // Real schedule would vary
        frequency: 1,
        aircraft: firstSegment.aircraft?.code || 'Various',
        price: offer.price.total,
        duration: formatDuration(firstItinerary.duration),
        direct: firstItinerary.segments.length === 1,
        seasonal_operation: false,
        currency: offer.price.currency,
        source: 'amadeus'
      };
    });

    res.json({
      route: `${fromCity} (${fromCode}) → ${toCity} (${toCode})`,
      fromAirport: fromCode,
      toAirport: toCode,
      totalFlights: availableFlights.length,
      availableFlights,
      dataSource: 'amadeus-api',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error("Error getting Amadeus flight details:", error);
    res.status(500).json({ 
      error: "Failed to get flight details",
      details: error instanceof Error ? error.message : "Unknown error"
    });
  }
});

// Get flights available on a specific day
router.get("/api/flights/timetable/:from/:to/:dayOfWeek", async (req, res) => {
  try {
    const { from, to, dayOfWeek } = req.params;

    if (!from || !to || !dayOfWeek) {
      return res.status(400).json({ error: "Missing required parameters" });
    }

    console.log(`Getting flights from ${from} to ${to} on ${dayOfWeek}`);
    const flights = await flightTimetableService.getFlightsForDay(from, to, dayOfWeek);

    res.json({ flights, dayOfWeek });
  } catch (error) {
    console.error("Error getting flights for day:", error);
    res.status(500).json({ error: "Failed to get flights for day" });
  }
});

// Track flight booking clicks
router.post("/api/flights/track-click", async (req, res) => {
  try {
    const validatedData = flightClickTrackingSchema.parse(req.body);

    // Get the collaborative travel plan by share code
    const collaborativePlan = await storage.getCollaborativeTravelPlan(validatedData.shareCode);

    if (!collaborativePlan) {
      return res.status(404).json({ error: "Collaborative travel plan not found" });
    }

    // Track the flight booking click
    const flightBookingTracking = await storage.trackFlightBookingClick({
      travelPlanId: collaborativePlan.id,
      memberId: null, // TODO: Get from session
      bookerName: validatedData.bookerName,
      bookerEmail: validatedData.bookerEmail,
      flightDetails: validatedData.flightDetails,
      numberOfTravelers: validatedData.numberOfTravelers,
      bookingConfirmed: false,
      bookingReference: null,
      totalAmount: validatedData.flightDetails.price || null,
      currency: "USD", // TODO: Get from flight details
    });

    console.log(`Flight booking click tracked for ${validatedData.bookerName} - ${validatedData.destination}`);

    res.json({
      success: true,
      trackingId: flightBookingTracking.id,
      message: "Flight booking click tracked successfully",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: "Invalid request data", 
        details: error.errors 
      });
    }

    console.error("Error tracking flight booking click:", error);
    res.status(500).json({ error: "Failed to track flight booking click" });
  }
});

// Get flight booking statistics for collaborative trips
router.get("/api/flights/booking-stats/:shareCode", async (req, res) => {
  try {
    const { shareCode } = req.params;

    // Get the collaborative travel plan by share code
    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);

    if (!collaborativePlan) {
      return res.status(404).json({ error: "Collaborative travel plan not found" });
    }

    // Get all flight booking clicks for this plan
    const flightBookingClicks = await storage.getFlightBookingClicks(collaborativePlan.id);

    // Calculate statistics
    const totalClicks = flightBookingClicks.length;
    const confirmedBookings = flightBookingClicks.filter(click => click.bookingConfirmed).length;
    const pendingBookings = totalClicks - confirmedBookings;

    // Group by destination
    const destinationStats = flightBookingClicks.reduce((acc, click) => {
      const destination = click.flightDetails?.destination || "Unknown";
      if (!acc[destination]) {
        acc[destination] = { clicks: 0, confirmed: 0, pending: 0 };
      }
      acc[destination].clicks++;
      if (click.bookingConfirmed) {
        acc[destination].confirmed++;
      } else {
        acc[destination].pending++;
      }
      return acc;
    }, {} as Record<string, { clicks: number; confirmed: number; pending: number }>);

    res.json({
      shareCode,
      totalClicks,
      confirmedBookings,
      pendingBookings,
      destinationStats,
      recentClicks: flightBookingClicks.slice(-10), // Last 10 clicks
    });
  } catch (error) {
    console.error("Error fetching flight booking statistics:", error);
    res.status(500).json({ error: "Failed to fetch flight booking statistics" });
  }
});

export default router;
