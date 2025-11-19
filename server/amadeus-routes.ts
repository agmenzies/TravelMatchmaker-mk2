import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { amadeusService } from './amadeus-service';

const router = Router();

// Validation schemas
const flightSearchSchema = z.object({
  originLocationCode: z.string().length(3, 'Origin must be 3-letter IATA code'),
  destinationLocationCode: z.string().length(3, 'Destination must be 3-letter IATA code'),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format'),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format').optional(),
  adults: z.number().min(1).max(9),
  children: z.number().min(0).max(9).optional(),
  infants: z.number().min(0).max(9).optional(),
  travelClass: z.enum(['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST']).optional(),
  nonStop: z.boolean().optional(),
  maxNumberOfConnections: z.number().min(0).max(5).optional(),
  maxPrice: z.number().positive().optional(),
  max: z.number().min(1).max(250).optional()
});

const locationSearchSchema = z.object({
  keyword: z.string().min(2, 'Keyword must be at least 2 characters'),
  subTypes: z.array(z.string()).optional().default(['AIRPORT', 'CITY'])
});

const destinationSearchSchema = z.object({
  origin: z.string().length(3, 'Origin must be 3-letter IATA code'),
  departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format').optional(),
  maxPrice: z.number().positive().optional(),
  oneWay: z.boolean().optional()
});

const hotelSearchSchema = z.object({
  cityCode: z.string().min(2, 'City code required').optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  radius: z.number().min(1).max(50).optional().default(5),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format'),
  checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format'),
  adults: z.number().min(1).max(9).optional().default(1),
  rooms: z.number().min(1).max(8).optional().default(1)
});

// Test Amadeus API connection
router.get('/api/amadeus/test', async (req: Request, res: Response) => {
  try {
    const isConnected = await amadeusService.testConnection();

    if (isConnected) {
      res.json({ 
        status: 'success', 
        message: 'Amadeus API connection successful',
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(500).json({ 
        status: 'error', 
        message: 'Amadeus API connection failed',
        timestamp: new Date().toISOString()
      });
    }
  } catch (error: any) {
    console.error('Amadeus test error:', error);
    res.status(500).json({ 
      error: 'Failed to test Amadeus connection',
      details: error.message 
    });
  }
});

// Search flights
router.post('/api/amadeus/flights/search', async (req: Request, res: Response) => {
  try {
    const params = flightSearchSchema.parse(req.body);
    const flights = await amadeusService.searchFlights(params);

    res.json({
      success: true,
      data: flights,
      count: flights.length,
      searchParams: params,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Amadeus flight search error:', error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: 'Invalid request parameters',
        details: error.errors 
      });
    }

    res.status(500).json({ 
      error: 'Flight search failed',
      details: error.message 
    });
  }
});

// Search locations (airports and cities) for autocomplete
router.get('/api/amadeus/locations/search', async (req: Request, res: Response) => {
  try {
    const { keyword, subTypes } = locationSearchSchema.parse({
      keyword: req.query.keyword,
      subTypes: req.query.subTypes ? String(req.query.subTypes).split(',') : undefined
    });

    console.log(`[LOCATIONS] q="${keyword}" subTypes=${subTypes.join(',')}`);
    const locations = await amadeusService.searchLocations(keyword, subTypes);
    const withIata = (locations || []).filter(x => x?.iataCode && /^[A-Z]{3}$/.test(x.iataCode));
    res.json({
      success: true,
      data: locations,
      count: locations.length,
      keyword,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Amadeus location search error:', error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: 'Invalid request parameters',
        details: error.errors 
      });
    }

    res.status(500).json({ 
      error: 'Location search failed',
      details: error.message 
    });
  }
});

// Get flight destinations (inspiration)
router.post('/api/amadeus/destinations/search', async (req: Request, res: Response) => {
  try {
    const params = destinationSearchSchema.parse(req.body);
    const destinations = await amadeusService.getFlightDestinations(
      params.origin,
      params.departureDate,
      params.maxPrice,
      params.oneWay
    );

    res.json({
      success: true,
      data: destinations,
      count: destinations.length,
      searchParams: params,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Amadeus destination search error:', error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: 'Invalid request parameters',
        details: error.errors 
      });
    }

    res.status(500).json({ 
      error: 'Destination search failed',
      details: error.message 
    });
  }
});

// Search hotels by city
router.post('/api/amadeus/hotels/search', async (req: Request, res: Response) => {
  try {
    const params = hotelSearchSchema.parse(req.body);
    let hotels;

    if (params.cityCode) {
      hotels = await amadeusService.searchHotelsByCity(
        params.cityCode,
        params.checkInDate,
        params.checkOutDate,
        params.adults,
        params.rooms
      );
    } else if (params.latitude && params.longitude) {
      hotels = await amadeusService.searchHotelsByCoordinates(
        params.latitude,
        params.longitude,
        params.radius,
        params.checkInDate,
        params.checkOutDate,
        params.adults
      );
    } else {
      return res.status(400).json({ 
        error: 'Either cityCode or latitude/longitude must be provided' 
      });
    }

    res.json({
      success: true,
      data: hotels,
      count: hotels.length,
      searchParams: params,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Amadeus hotel search error:', error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: 'Invalid request parameters',
        details: error.errors 
      });
    }

    res.status(500).json({ 
      error: 'Hotel search failed',
      details: error.message 
    });
  }
});

// Get airport information
router.get('/api/amadeus/airport/:iataCode', async (req: Request, res: Response) => {
  try {
    const { iataCode } = req.params;

    if (!iataCode || iataCode.length !== 3) {
      return res.status(400).json({ 
        error: 'Invalid IATA code. Must be 3 characters.' 
      });
    }

    const airport = await amadeusService.getAirportInfo(iataCode.toUpperCase());

    if (airport) {
      res.json({
        success: true,
        data: airport,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(404).json({ 
        error: 'Airport not found',
        iataCode: iataCode.toUpperCase()
      });
    }
  } catch (error: any) {
    console.error('Amadeus airport info error:', error);
    res.status(500).json({ 
      error: 'Failed to get airport information',
      details: error.message 
    });
  }
});

// Get city information
router.get('/api/amadeus/city/:cityCode', async (req: Request, res: Response) => {
  try {
    const { cityCode } = req.params;

    if (!cityCode || cityCode.length < 2) {
      return res.status(400).json({ 
        error: 'Invalid city code. Must be at least 2 characters.' 
      });
    }

    const city = await amadeusService.getCityInfo(cityCode.toUpperCase());

    if (city) {
      res.json({
        success: true,
        data: city,
        timestamp: new Date().toISOString()
      });
    } else {
      res.status(404).json({ 
        error: 'City not found',
        cityCode: cityCode.toUpperCase()
      });
    }
  } catch (error: any) {
    console.error('Amadeus city info error:', error);
    res.status(500).json({ 
      error: 'Failed to get city information',
      details: error.message 
    });
  }
});

export default router;