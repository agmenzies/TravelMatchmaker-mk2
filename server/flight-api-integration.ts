// Integration guide for commercial flight APIs in the travel search app

/*
COMMERCIAL FLIGHT API INTEGRATION GUIDE

This app can be enhanced with real-time flight data from multiple sources:

1. FREE OPTIONS:
   - OpenSky Network: Real-time aircraft tracking (4,000 calls/day)
   - OpenAIP: Aeronautical information and airport data

2. BUDGET COMMERCIAL APIs:
   - AviationStack: $49.99/month (30,000 calls)
   - FlightAPI: $49/month (30,000 calls)
   - AirLabs: Competitive pricing for flight tracking

3. PREMIUM ENTERPRISE APIs:
   - FlightAware AeroAPI: Enterprise pricing, high accuracy
   - Cirium FlightStats: Comprehensive global data
   - OAG Flight Data: Industry standard for airlines

ENVIRONMENT VARIABLES TO SET:
- AVIATIONSTACK_API_KEY: For AviationStack API
- FLIGHTAPI_API_KEY: For FlightAPI service
- OPENSKY_USERNAME: Optional for OpenSky Network
- OPENSKY_PASSWORD: Optional for OpenSky Network

USAGE:
The FlightDataService in server/flight-data-service.ts automatically detects
available API keys and uses the appropriate providers. It falls back to the
database if no external APIs are configured.

COST ANALYSIS:
- Free tier: OpenSky Network (limited to research use)
- Budget: AviationStack/FlightAPI (~$50/month for 30K calls)
- Enterprise: FlightAware/Cirium (custom pricing)

INTEGRATION BENEFITS:
- Real-time flight prices and availability
- Live flight status and delays
- Accurate schedules and route information
- Global coverage with up-to-date data
- Better user experience with current information

The app currently uses a comprehensive database with 166 cities and 177 airports
as a fallback, ensuring functionality even without external APIs.
*/

export const FLIGHT_API_PROVIDERS = {
  AVIATIONSTACK: {
    name: 'AviationStack',
    website: 'https://aviationstack.com/',
    pricing: 'Free: 100 calls/month, Paid: $49.99/month',
    features: ['Flight schedules', 'Real-time status', 'Airport timetables'],
    coverage: '250+ countries, 13,000+ airlines'
  },
  FLIGHTAPI: {
    name: 'FlightAPI',
    website: 'https://www.flightapi.io/',
    pricing: 'Free: 50 calls, Lite: $49/month',
    features: ['Flight prices', 'Schedules', 'Status tracking'],
    coverage: 'Global flight data from industry sources'
  },
  OPENSKY: {
    name: 'OpenSky Network',
    website: 'https://opensky-network.org/',
    pricing: 'Free: 4,000 calls/day (research use)',
    features: ['Real-time aircraft positions', 'Flight tracking'],
    coverage: '30+ trillion ADS-B messages globally'
  },
  FLIGHTAWARE: {
    name: 'FlightAware AeroAPI',
    website: 'https://flightaware.com/',
    pricing: 'Enterprise pricing (contact for details)',
    features: ['Premium tracking', 'Predictive ETAs', 'Historical data'],
    coverage: 'Global commercial & private aircraft'
  }
};

export default FLIGHT_API_PROVIDERS;