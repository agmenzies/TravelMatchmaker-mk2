// Replace the Trip builder with this hardened version
import { resolveAirportOrCityCode } from './airport-service';

const IATA3 = /^[A-Z]{3}$/;

function parseYmd(dateStr: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr?.trim() || "");
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // guard invalid dates like 2025-02-31
  return (d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3])) ? d : null;
}

function clampToTripWindow(d: Date): string {
  // Trip.com generally supports ~330 days out, and no past dates.
  const today = new Date(); today.setHours(0,0,0,0);
  const min = new Date(today); min.setDate(min.getDate() + 1);
  const max = new Date(today); max.setDate(max.getDate() + 330);
  if (d < min) d = min;
  if (d > max) d = max;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export interface TripUrlParams {
  fromCity: string; toCity: string;
  fromCode?: string; toCode?: string;
  departureDate: string; // YYYY-MM-DD
  returnDate?: string;
  adults?: number;
  childrenCount?: number;
  cabinClass?: "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";
  currency?: string; locale?: string; nonStop?: boolean;
}

export async function buildTripComFlightUrl(params: TripUrlParams): Promise<string | null> {
  const fromCode = (params.fromCode || await resolveAirportOrCityCode(params.fromCity))?.toUpperCase();
  const toCode   = (params.toCode   || await resolveAirportOrCityCode(params.toCity))?.toUpperCase();

  if (!fromCode || !toCode || !IATA3.test(fromCode) || !IATA3.test(toCode)) return null;

  const depD = parseYmd(params.departureDate); if (!depD) return null;
  const retD = params.returnDate ? parseYmd(params.returnDate) : null;

  const departure = clampToTripWindow(depD);
  const ret = retD ? clampToTripWindow(retD) : undefined;

  const base = `https://www.trip.com/flights/${fromCode}-to-${toCode}/tickets-${fromCode}-${toCode}/`;
  const url = new URL(base);

  url.searchParams.set('departure', departure);
  if (ret) url.searchParams.set('return', ret);
  url.searchParams.set('adult', String(Math.max(1, params.adults ?? 1)));
  if ((params.childrenCount ?? 0) > 0) url.searchParams.set('child', String(params.childrenCount));

  const cabinMap: Record<NonNullable<TripUrlParams['cabinClass']>, string> = {
    ECONOMY: 'y', PREMIUM_ECONOMY: 'p', BUSINESS: 'c', FIRST: 'f'
  };
  if (params.cabinClass) url.searchParams.set('cabin', cabinMap[params.cabinClass] ?? 'y');

  // Always include nonstop preference
  url.searchParams.set('nonstoponly', 'on');
  if (params.locale) url.searchParams.set('locale', params.locale);
  if (params.currency) url.searchParams.set('curr', params.currency);

  url.searchParams.set("allianceid", process.env.TRIP_COM_ALLIANCE_ID || "6734379");
  url.searchParams.set("sid", process.env.TRIP_COM_SID || "235754828");
  url.searchParams.set("ouid", process.env.TRIP_COM_OUID || "D4460472");

  return url.toString();
}
