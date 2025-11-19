// server/booking-router.ts
import { Router } from 'express';
import { buildTripComFlightUrl } from './trip-url-service';
import { resolveAirportOrCityCode } from './airport-service';
import { searchFlightsCached } from './flight-service';
import { getRate } from './currency-service';
import { amadeusService } from './amadeus-service';

export const bookingRouter = Router();

/**
 * GET /api/airports/resolve?q=edinburgh or q=EDI
 */
bookingRouter.get('/api/airports/resolve', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.status(400).json({ error: 'Missing q' });
    const code = await resolveAirportOrCityCode(q);
    if (!code) return res.status(404).json({ error: 'Not found' });
    res.json({ code });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Internal error' });
  }
});

/**
 * GET /api/trip-url?... (builds Trip.com URL server-side)
 */
bookingRouter.get('/api/trip-url', async (req, res) => {
  try {
    const url = await buildTripComFlightUrl({
      fromCity: String(req.query.fromCity || ''),
      toCity: String(req.query.toCity || ''),
      fromCode: req.query.fromCode as string | undefined,
      toCode: req.query.toCode as string | undefined,
      departureDate: String(req.query.departureDate || ''),
      returnDate: req.query.returnDate as string | undefined,
      adults: Number(req.query.adults || 1),
      childrenCount: req.query.children ? Number(req.query.children) : undefined, // numeric only
      cabinClass: req.query.cabinClass as any,
      currency: req.query.currency as string | undefined,
      locale: req.query.locale as string | undefined,
      nonStop: String(req.query.nonStop || '') === 'true'
    });
    if (!url) return res.status(400).json({ error: 'Invalid parameters' });
    res.json({ url });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Internal error' });
  }
});


bookingRouter.post('/api/currencies/batch', async (req, res) => {
  try {
    const cities = Array.isArray(req.body?.cities) ? req.body.cities : [];
    if (!cities.length) return res.json({ currencies: {}, count: 0 });

    // Minimal country->currency map (extend as needed)
    const COUNTRY_TO_CCY: Record<string, { code: string; symbol: string; name: string }> = {
      'United Kingdom': { code: 'GBP', symbol: '£', name: 'Pound Sterling' },
      'Ireland': { code: 'EUR', symbol: '€', name: 'Euro' },
      'France': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Germany': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Spain': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Portugal': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Italy': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Netherlands': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Belgium': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Austria': { code: 'EUR', symbol: '€', name: 'Euro' },
      'Switzerland': { code: 'CHF', symbol: 'Fr', name: 'Swiss Franc' },
      'Norway': { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone' },
      'Sweden': { code: 'SEK', symbol: 'kr', name: 'Swedish Krona' },
      'Denmark': { code: 'DKK', symbol: 'kr', name: 'Danish Krone' },
      'Poland': { code: 'PLN', symbol: 'zł', name: 'Polish Złoty' },
      'Czech Republic': { code: 'CZK', symbol: 'Kč', name: 'Czech Koruna' },
      'Hungary': { code: 'HUF', symbol: 'Ft', name: 'Hungarian Forint' },
      'United States': { code: 'USD', symbol: '$', name: 'US Dollar' },
      'Canada': { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
      'Mexico': { code: 'MXN', symbol: '$', name: 'Mexican Peso' },
      'United Arab Emirates': { code: 'AED', symbol: 'د.إ', name: 'Dirham' },
      'Saudi Arabia': { code: 'SAR', symbol: '﷼', name: 'Riyal' },
      'Qatar': { code: 'QAR', symbol: 'ر.ق', name: 'Qatari Riyal' },
      'Turkey': { code: 'TRY', symbol: '₺', name: 'Turkish Lira' },
      'Japan': { code: 'JPY', symbol: '¥', name: 'Yen' },
      'Singapore': { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
      'Hong Kong': { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar' },
      'Australia': { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
      'New Zealand': { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar' },
      // add more when you see them in logs
    };

    const currencies: Record<string, { code: string; symbol: string; name: string }> = {};
    for (const raw of cities) {
      const clean = String(raw || '').split(',')[0].trim();
      if (!clean) continue;

      // First try to infer country directly from the user-provided string (if they typed "City, Country")
      const countryFromInput = String(raw).split(',')[1]?.trim();
      let country = countryFromInput && COUNTRY_TO_CCY[countryFromInput] ? countryFromInput : undefined;

      // If we don't have a country, ask Amadeus for the location and grab address.countryName
      if (!country) {
        try {
          const results = await amadeusService.searchLocations(clean, ['AIRPORT', 'CITY']);
          const best = (results || []).find(r => r.subType === 'AIRPORT') || results[0];
          country = best?.address?.countryName || undefined;
        } catch (_) {}
      }

      // Map to currency
      const ccy = (country && COUNTRY_TO_CCY[country]) || COUNTRY_TO_CCY['United Kingdom'] || { code: 'USD', symbol: '$', name: 'US Dollar' };
      currencies[clean] = ccy;
    }

    res.json({ currencies, count: Object.keys(currencies).length });
  } catch (e: any) {
    console.error('currency batch error', e);
    res.status(500).json({ error: e.message || 'currency batch failed' });
  }
});

/**
 * GET /api/currency/rate?base=USD&target=GBP
 */
bookingRouter.get('/api/currency/rate', async (req, res) => {
  try {
    const base = String(req.query.base || 'USD').toUpperCase();
    const target = String(req.query.target || 'USD').toUpperCase();
    const rate = await getRate(base, target);
    if (rate == null) return res.status(404).json({ error: 'Rate not available' });
    res.json({ base, target, rate });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Internal error' });
  }
});

/**
 * GET /api/flights/search?origin=EDI&destination=FCO&departureDate=2025-11-01&adults=2&children=1&travelClass=ECONOMY&nonStop=true
 */
bookingRouter.get('/api/flights/search', async (req, res) => {
  try {
    const origin = String(req.query.origin || '').toUpperCase();
    const destination = String(req.query.destination || '').toUpperCase();
    const departureDate = String(req.query.departureDate || '');
    if (!origin || !destination || !departureDate) {
      return res.status(400).json({ error: 'origin, destination, and departureDate are required' });
    }
    const adults = Number(req.query.adults || 1);
    const childrenCount = req.query.children ? Number(req.query.children) : undefined;
    const travelClass = req.query.travelClass as any;
    const nonStop = String(req.query.nonStop || '') === 'true';

    const offers = await searchFlightsCached({ origin, destination, departureDate, adults, childrenCount, travelClass, nonStop });
    res.json({ offers });
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Internal error' });
  }
});