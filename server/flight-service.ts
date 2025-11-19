// server/flight-service.ts
import { db } from './db';
import { flightCache } from '@shared/schema';
import { and, eq, sql } from 'drizzle-orm';
import { amadeusService, type FlightOffer } from './amadeus-service';

const TTL_MIN = Number(process.env.FLIGHT_CACHE_TTL_MIN || 30);

export interface FlightSearch {
  origin: string;
  destination: string;
  departureDate: string; // YYYY-MM-DD
  adults?: number;
  childrenCount?: number; // <-- numeric children count (avoid React children conflict)
  travelClass?: 'ECONOMY'|'PREMIUM_ECONOMY'|'BUSINESS'|'FIRST';
  nonStop?: boolean;
}

export async function searchFlightsCached(q: FlightSearch): Promise<FlightOffer[]> {
  const key = and(
    eq(flightCache.origin, q.origin.toUpperCase()),
    eq(flightCache.destination, q.destination.toUpperCase()),
    eq(flightCache.departureDate, q.departureDate)
  );

  const cached = await db.select().from(flightCache).where(key).limit(1);
  if (cached.length) {
    const ageMin = (Date.now() - new Date(cached[0].lastUpdated).getTime()) / 60000;
    if (ageMin < TTL_MIN) return cached[0].data as unknown as FlightOffer[];
  }

  const offers = await amadeusService.searchFlightOffers({
    originLocationCode: q.origin.toUpperCase(),
    destinationLocationCode: q.destination.toUpperCase(),
    departureDate: q.departureDate,
    adults: q.adults || 1,
    children: q.childrenCount,
    travelClass: q.travelClass,
    nonStop: q.nonStop
  });

  const row = {
    origin: q.origin.toUpperCase(),
    destination: q.destination.toUpperCase(),
    departureDate: q.departureDate,
    searchParams: JSON.stringify({ ...q, children: undefined }),
    data: offers as unknown as object,
    lastUpdated: sql`NOW()`
  };

  await db.insert(flightCache).values(row).onConflictDoUpdate({
    target: [flightCache.origin, flightCache.destination, flightCache.departureDate],
    set: { data: row.data, searchParams: row.searchParams, lastUpdated: row.lastUpdated }
  });

  // Process and filter the offers before returning
  return processFlightOffers(offers, q.departureDate);
}

export async function clearStaleFlightCache() {
  await db.execute(sql`
    DELETE FROM flight_cache
    WHERE last_updated < NOW() - INTERVAL '${TTL_MIN} minutes'
  `);
}
/*Added with GPT 5 */
type Offer = FlightOffer & {
  operating?: { carrierCode?: string; number?: string };
  itineraries?: Array<{ segments: Array<any> }>;
  seasonal?: { start?: string; end?: string }; // if you add this later
};

function isWithinSeason(d: Date, s?: {start?: string; end?: string}) {
  if (!s?.start || !s?.end) return true;
  const start = new Date(s.start), end = new Date(s.end);
  return d >= start && d <= end;
}

function isNonStop(offer: Offer) {
  const segs = offer.itineraries?.[0]?.segments || [];
  return segs.length === 1;
}
/*Added GPT5 */
function collapseCodeshares(offers: Offer[]) {
  const key = (o: Offer) => {
    const seg = o.itineraries?.[0]?.segments?.[0];
    const opCarrier = seg?.operating?.carrierCode ?? seg?.carrierCode ?? '';
    const opNum = seg?.number ?? '';
    const dep = seg?.departure?.iataCode ?? '';
    const arr = seg?.arrival?.iataCode ?? '';
    return `${opCarrier}|${opNum}|${dep}|${arr}`;
  };
  const seen = new Set<string>();
  return offers.filter(o => {
    const k = key(o);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function dedupeOperating(offers: Offer[]) {
  const key = (o: Offer) => {
    const seg = o.itineraries?.[0]?.segments?.[0];
    const opCarrier = seg?.operating?.carrierCode ?? seg?.carrierCode ?? o.operating?.carrierCode ?? '';
    const opNum = seg?.number ?? o.operating?.number ?? '';
    const dep = seg?.departure?.iataCode ?? '';
    const arr = seg?.arrival?.iataCode ?? '';
    return `${opCarrier}|${opNum}|${dep}|${arr}`;
  };
  const m = new Map<string, Offer>();
  for (const o of offers) {
    const k = key(o);
    if (!m.has(k)) m.set(k, o);
  }
  return [...m.values()];
}

// Helper function to process and filter flight offers
export function processFlightOffers(fetchedOffers: FlightOffer[], departureDate: string): FlightOffer[] {
  const reqDate = new Date(departureDate);
  let offers = fetchedOffers as Offer[];

  offers = offers.filter(o => isNonStop(o) && isWithinSeason(reqDate, o.seasonal));
  offers = dedupeOperating(offers);
  offers = collapseCodeshares(offers);
  
  return offers;
}