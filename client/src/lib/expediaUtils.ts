/**
 * Utility functions for generating Trip.com affiliate URLs
 * Used for flight and hotel booking integration
 */

// Trip.com affiliate parameters
export const TRIP_COM_ALLIANCE_ID = '6734379';
export const TRIP_COM_SID = '235754828';
export const TRIP_COM_SUB1 = '';
export const TRIP_COM_SUB3 = 'D4460472';

export interface FlightSearchParams {
  fromCity: string;
  toCity: string;
  fromCode?: string;
  toCode?: string;
  departureDate?: string;
  returnDate?: string;
  adults?: number;
  children?: number;
  cabinClass?: 'economy' | 'business' | 'first';
}

export interface HotelSearchParams {
  destination: string;
  checkIn: string;
  checkOut: string;
  rooms?: number;
  adults?: number;
  children?: number;
}





/**
 * Generate Trip.com flight search URL with affiliate tracking
 * Format: https://www.trip.com/flights/London-to-Rome/tickets-LON-ROM?flighttype=S&dcity=LON&acity=ROM&ddate=2025-07-31&Allianceid=6734379&SID=235754828&trip_sub1=&trip_sub3=D4460472
 */


export function generateTripFlightUrl(params: FlightSearchParams): string {
  console.log('🛫 generateTripFlightUrl called with params:', params);

  // Clean city names to remove any extra characters like "(LHR, LGW)"
  const cleanFromCity = params.fromCity.split(',')[0].trim();
  const cleanToCity = params.toCity.split(',')[0].trim();

  // Get proper city codes, ensuring they're valid
  const fromCode = params.fromCode || getCityCode(cleanFromCity);
  const toCode = params.toCode || getCityCode(cleanToCity);

  // Validate that we have valid city codes
  if (!fromCode || !toCode) {
    console.error('Invalid city codes for Trip.com URL:', { fromCode, toCode, cleanFromCity, cleanToCity });
    return '';
  }

  // Build the URL path with clean city names and airport codes
  const baseUrl = `https://www.trip.com/flights/${cleanFromCity}-to-${cleanToCity}/tickets-${fromCode}-${toCode}`;

  const urlParams = new URLSearchParams();

  // Flight type: S = one-way, rt = roundtrip  
  urlParams.append('flighttype', params.returnDate ? 'rt' : 'S');

  // Required city codes
  urlParams.append('dcity', fromCode);
  urlParams.append('acity', toCode);

  // Departure date (required)
  if (params.departureDate) {
    urlParams.append('ddate', formatTripDate(params.departureDate));
  } else {
    // Default to 14 days from now if no date provided
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 14);
    urlParams.append('ddate', defaultDate.toISOString().split('T')[0]);
  }

  // Return date for roundtrip
  if (params.returnDate) {
    urlParams.append('rdate', formatTripDate(params.returnDate));
  }

  // Always include nonstop preference
  urlParams.append('nonstoponly', 'on');
  
  // Affiliate parameters for commission tracking
  urlParams.append('Allianceid', TRIP_COM_ALLIANCE_ID);
  urlParams.append('SID', TRIP_COM_SID);
  urlParams.append('trip_sub1', TRIP_COM_SUB1);
  urlParams.append('trip_sub3', TRIP_COM_SUB3);
  urlParams.append('quantity', (params.adults || 1).toString());
  urlParams.append('searchboxarg', 't');
  urlParams.append('locale', 'en-XX');

  // Currency based on departure city/country
  const currency = getCurrencyForCity(params.fromCity);
  if (currency) {
    urlParams.append('curr', currency);
  } else {
    urlParams.append('curr', 'USD'); // Default currency
  }

  return `${baseUrl}?${urlParams.toString()}`;
}

/**
 * Generate Trip.com hotel search URL with affiliate tracking
 */
export function generateTripHotelUrl(params: HotelSearchParams): string {
  const baseUrl = 'https://www.trip.com/hotels';
  const urlParams = new URLSearchParams();

  // Affiliate parameters
  urlParams.append('Allianceid', TRIP_COM_ALLIANCE_ID);
  urlParams.append('SID', TRIP_COM_SID);
  urlParams.append('trip_sub1', TRIP_COM_SUB1);
  urlParams.append('trip_sub3', TRIP_COM_SUB3);

  // Hotel search parameters
  urlParams.append('destination', params.destination);
  urlParams.append('checkin', params.checkIn);
  urlParams.append('checkout', params.checkOut);
  urlParams.append('rooms', (params.rooms || 1).toString());
  urlParams.append('adults', (params.adults || 2).toString());
  if (params.children && params.children > 0) {
    urlParams.append('children', params.children.toString());
  }

  return `${baseUrl}?${urlParams.toString()}`;
}

/**
 * Get currency code for a city based on country
 */
function getCurrencyForCity(cityName: string): string {
  const currencyMap: { [key: string]: string } = {
    // UK Cities
    'London': 'GBP',
    'Edinburgh': 'GBP',
    'Manchester': 'GBP',
    'Birmingham': 'GBP',
    'Glasgow': 'GBP',
    'Bristol': 'GBP',
    'Newcastle': 'GBP',
    'Belfast': 'GBP',
    'Liverpool': 'GBP',
    'Cardiff': 'GBP',
    'Leeds': 'GBP',

    // EU Cities
    'Paris': 'EUR',
    'Berlin': 'EUR',
    'Munich': 'EUR',
    'Frankfurt': 'EUR',
    'Amsterdam': 'EUR',
    'Rome': 'EUR',
    'Milan': 'EUR',
    'Madrid': 'EUR',
    'Barcelona': 'EUR',
    'Vienna': 'EUR',
    'Zurich': 'CHF',

    // US Cities
    'New York': 'USD',
    'Los Angeles': 'USD',
    'Chicago': 'USD',
    'Miami': 'USD',
    'San Francisco': 'USD',
    'Seattle': 'USD',
    'Boston': 'USD',
    'Washington': 'USD',

    // Canadian Cities
    'Toronto': 'CAD',
    'Montreal': 'CAD',
    'Vancouver': 'CAD',

    // Asian Cities
    'Tokyo': 'JPY',
    'Osaka': 'JPY',
    'Hong Kong': 'HKD',
    'Singapore': 'SGD',
    'Seoul': 'KRW',
    'Beijing': 'CNY',
    'Shanghai': 'CNY',
    'Bangkok': 'THB',
    'Manila': 'PHP',
    'Dubai': 'AED',
    'Istanbul': 'TRY',
    'Delhi': 'INR',
    'Mumbai': 'INR',

    // Other
    'Sydney': 'AUD',
    'Moscow': 'RUB',
  };

  return currencyMap[cityName] || 'USD'; // Default to USD
}

/**
 * Get IATA city code for Trip.com URLs (3-letter city codes, not airport codes)
 */
function getCityCode(cityName: string): string {
  // Extract just the city name from "City, Country" format
  const cleanCityName = cityName.split(',')[0].trim();

  // Enhanced and corrected city code mapping for Trip.com accuracy
  const cityCodeMap: { [key: string]: string } = {
    // UK Cities - Corrected IATA codes
    'London': 'LON',         // Multiple airports: LHR, LGW, STN, LTN
    'Edinburgh': 'EDI', 
    'Manchester': 'MAN',
    'Birmingham': 'BHX',
    'Glasgow': 'GLA',
    'Bristol': 'BRS',
    'Newcastle': 'NCL',
    'Belfast': 'BFS',
    'Liverpool': 'LPL',
    'Cardiff': 'CWL',
    'Leeds': 'LBA',
    'Aberdeen': 'ABZ',
    'Inverness': 'INV',

    // European Cities - Verified codes
    'Paris': 'PAR',          // CDG, ORY
    'Rome': 'ROM',           // FCO, CIA
    'Madrid': 'MAD',
    'Barcelona': 'BCN',
    'Berlin': 'BER',         // New unified airport
    'Munich': 'MUC',
    'Frankfurt': 'FRA',
    'Amsterdam': 'AMS',
    'Vienna': 'VIE',
    'Zurich': 'ZUR',
    'Milan': 'MIL',          // MXP, LIN
    'Brussels': 'BRU',
    'Copenhagen': 'CPH',
    'Stockholm': 'STO',      // ARN, BMA
    'Oslo': 'OSL',
    'Helsinki': 'HEL',
    'Prague': 'PRG',
    'Budapest': 'BUD',
    'Warsaw': 'WAW',
    'Lisbon': 'LIS',
    'Athens': 'ATH',
    'Dublin': 'DUB',
    'Istanbul': 'IST',       // IST, SAW
    'Venice': 'VCE',
    'Florence': 'FLR',
    'Naples': 'NAP',
    'Geneva': 'GVA',
    'Lyon': 'LYS',
    'Marseille': 'MRS',
    'Nice': 'NCE',
    'Toulouse': 'TLS',

    // North American Cities - Corrected
    'New York': 'NYC',       // JFK, LGA, EWR
    'Los Angeles': 'LAX',
    'Chicago': 'CHI',        // ORD, MDW
    'Miami': 'MIA',
    'San Francisco': 'SFO',
    'Seattle': 'SEA',
    'Boston': 'BOS',
    'Washington': 'WAS',     // DCA, IAD, BWI
    'Las Vegas': 'LAS',
    'Orlando': 'MCO',
    'Denver': 'DEN',
    'Phoenix': 'PHX',
    'Dallas': 'DFW',
    'Houston': 'HOU',        // IAH, HOU
    'Atlanta': 'ATL',
    'Detroit': 'DTT',
    'Minneapolis': 'MSP',
    'Philadelphia': 'PHL',
    'San Diego': 'SAN',
    'Portland': 'PDX',
    'Salt Lake City': 'SLC',
    'Nashville': 'BNA',
    'Austin': 'AUS',
    'Tampa': 'TPA',
    'Toronto': 'YTO',        // YYZ, YTZ
    'Montreal': 'YMQ',       // YUL, YMX
    'Vancouver': 'YVR',
    'Calgary': 'YYC',
    'Edmonton': 'YEG',
    'Ottawa': 'YOW',
    'Winnipeg': 'YWG',
    'Halifax': 'YHZ',

    // Asian Cities - Verified codes
    'Tokyo': 'TYO',          // NRT, HND
    'Osaka': 'OSA',          // KIX, ITM
    'Hong Kong': 'HKG',
    'Singapore': 'SIN',
    'Seoul': 'SEL',          // ICN, GMP
    'Beijing': 'BJS',        // PEK, PKX
    'Shanghai': 'SHA',       // PVG, SHA
    'Bangkok': 'BKK',        // BKK, DMK
    'Manila': 'MNL',
    'Dubai': 'DXB',          // DXB, DWC
    'Delhi': 'DEL',          // DEL, IGI
    'Mumbai': 'BOM',
    'Kuala Lumpur': 'KUL',
    'Jakarta': 'JKT',        // CGK, HLP
    'Taipei': 'TPE',         // TPE, TSA
    'Guangzhou': 'CAN',
    'Shenzhen': 'SZX',
    'Chengdu': 'CTU',
    'Xi\'an': 'XIY',
    'Hangzhou': 'HGH',
    'Nanjing': 'NKG',
    'Qingdao': 'TAO',
    'Tianjin': 'TSN',
    'Shenyang': 'SHE',
    'Dalian': 'DLC',
    'Xiamen': 'XMN',
    'Kunming': 'KMG',
    'Urumqi': 'URC',
    'Harbin': 'HRB',
    'Changchun': 'CGQ',

    // Middle East & Africa
    'Tel Aviv': 'TLV',
    'Riyadh': 'RUH',
    'Kuwait City': 'KWI',
    'Doha': 'DOH',
    'Abu Dhabi': 'AUH',
    'Muscat': 'MCT',
    'Amman': 'AMM',
    'Beirut': 'BEY',
    'Cairo': 'CAI',
    'Casablanca': 'CAS',
    'Marrakech': 'RAK',
    'Tunis': 'TUN',
    'Algiers': 'ALG',
    'Lagos': 'LOS',
    'Nairobi': 'NBO',
    'Addis Ababa': 'ADD',
    'Johannesburg': 'JNB',
    'Cape Town': 'CPT',
    'Durban': 'DUR',

    // Oceania
    'Sydney': 'SYD',
    'Melbourne': 'MEL',
    'Brisbane': 'BNE',
    'Perth': 'PER',
    'Adelaide': 'ADL',
    'Auckland': 'AKL',
    'Wellington': 'WLG',
    'Christchurch': 'CHC',

    // South America
    'São Paulo': 'SAO',      // GRU, CGH
    'Rio de Janeiro': 'RIO', // GIG, SDU
    'Buenos Aires': 'BUE',   // EZE, AEP
    'Santiago': 'SCL',
    'Lima': 'LIM',
    'Bogotá': 'BOG',
    'Caracas': 'CCS',
    'Quito': 'UIO',
    'La Paz': 'LPB',
    'Montevideo': 'MVD',
    'Asunción': 'ASU',

    // Central America & Caribbean
    'Mexico City': 'MEX',
    'Cancún': 'CUN',
    'Guadalajara': 'GDL',
    'Monterrey': 'MTY',
    'Guatemala City': 'GUA',
    'San José': 'SJO',
    'Panama City': 'PTY',
    'Havana': 'HAV',
    'Kingston': 'KIN',
    'Santo Domingo': 'SDQ',
    'San Juan': 'SJU',

    // Additional European destinations
    'Reykjavik': 'KEF',
    'Tallinn': 'TLL',
    'Riga': 'RIX',
    'Vilnius': 'VNO',
    'Kiev': 'KBP',
    'Minsk': 'MSQ',
    'Moscow': 'MOW',         // SVO, DME, VKO
    'St. Petersburg': 'LED',
    'Yekaterinburg': 'SVX',
    'Novosibirsk': 'OVB',
    'Vladivostok': 'VVO',

    // Additional Asian destinations
    'Colombo': 'CMB',
    'Male': 'MLE',
    'Dhaka': 'DAC',
    'Karachi': 'KHI',
    'Islamabad': 'ISB',
    'Lahore': 'LHE',
    'Kathmandu': 'KTM',
    'Almaty': 'ALA',
    'Tashkent': 'TAS',
    'Baku': 'GYD',
    'Tbilisi': 'TBS',
    'Yerevan': 'EVN'
  };

  const code = cityCodeMap[cleanCityName];
  if (code) {
    console.log(`✅ Found IATA code for ${cleanCityName}: ${code}`);
    return code;
  }

  console.warn(`⚠️ No IATA code found for ${cleanCityName}, using fallback`);
  return cleanCityName.substring(0, 3).toUpperCase();
}

/**
 * Format date for Trip.com API (YYYY-MM-DD)
 */
function formatTripDate(dateString: string): string {
  console.log('🔍 formatTripDate input:', dateString);
  
  if (!dateString || dateString.trim() === '') {
    console.warn('⚠️ Empty date string provided');
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 14);
    return defaultDate.toISOString().split('T')[0];
  }

  try {
    let date: Date;
    const trimmedDateString = dateString.trim();

    // Handle YYYY-MM-DD format (most common)
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmedDateString)) {
      date = new Date(trimmedDateString + 'T12:00:00Z');
    }
    // Handle MM/DD/YYYY format
    else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmedDateString)) {
      const [month, day, year] = trimmedDateString.split('/');
      date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day), 12, 0, 0);
    }
    // Handle DD/MM/YYYY format
    else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmedDateString)) {
      // Ambiguous - assume MM/DD/YYYY for consistency with US formats
      const [first, second, year] = trimmedDateString.split('/');
      date = new Date(parseInt(year), parseInt(first) - 1, parseInt(second), 12, 0, 0);
    }
    // Handle ISO format with time
    else if (/^\d{4}-\d{2}-\d{2}T/.test(trimmedDateString)) {
      date = new Date(trimmedDateString);
    }
    // Generic fallback
    else {
      date = new Date(trimmedDateString);
    }

    // Validate the date is reasonable (not in the past, not too far in future)
    const now = new Date();
    const oneDay = 24 * 60 * 60 * 1000;
    const yesterday = new Date(now.getTime() - oneDay);
    const twoYearsFromNow = new Date(now.getTime() + (2 * 365 * oneDay));

    if (isNaN(date.getTime())) {
      throw new Error('Invalid date object created');
    }

    if (date < yesterday) {
      console.warn('⚠️ Date is in the past, adjusting to tomorrow');
      const tomorrow = new Date(now.getTime() + oneDay);
      date = tomorrow;
    }

    if (date > twoYearsFromNow) {
      console.warn('⚠️ Date is more than 2 years in future, capping');
      date = twoYearsFromNow;
    }

    const formattedDate = date.toISOString().split('T')[0];
    console.log('✅ formatTripDate output:', formattedDate);
    return formattedDate;
  } catch (error) {
    console.error('❌ Error formatting date for Trip.com:', dateString, error);
    // Return a sensible default date 2 weeks from now if formatting fails
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 14);
    const fallbackDate = defaultDate.toISOString().split('T')[0];
    console.log('🔄 Using fallback date:', fallbackDate);
    return fallbackDate;
  }
}

/**
 * Get default departure date (2 weeks from now)
 */
export function getDefaultDepartureDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 14);
  return date.toISOString().split('T')[0];
}

/**
 * Get default return date (1 week after departure)
 */
export function getDefaultReturnDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 21);
  return date.toISOString().split('T')[0];
}

/**
 * Generate package deal URL (flight + hotel)
 */
export function generateTripPackageUrl(params: {
  fromCity: string;
  toCity: string;
  fromCode?: string;
  toCode?: string;
  departureDate?: string;
  returnDate?: string;
  adults?: number;
  children?: number;
}): string {
  const baseUrl = 'https://www.trip.com/packages';
  const urlParams = new URLSearchParams();

  // Affiliate parameters for commission tracking
  urlParams.append('Allianceid', TRIP_COM_ALLIANCE_ID);
  urlParams.append('SID', TRIP_COM_SID);
  urlParams.append('trip_sub1', TRIP_COM_SUB1);
  urlParams.append('trip_sub3', TRIP_COM_SUB3);

  // Package parameters
  urlParams.append('from', (params.fromCode || getCityCode(params.fromCity)).toLowerCase());
  urlParams.append('to', (params.toCode || getCityCode(params.toCity)).toLowerCase());
  urlParams.append('departure', params.departureDate || getDefaultDepartureDate());
  urlParams.append('return', params.returnDate || getDefaultReturnDate());
  urlParams.append('adults', (params.adults || 1).toString());
  urlParams.append('children', (params.children || 0).toString());
  urlParams.append('locale', 'en-XX');

  // Currency based on departure city/country
  const currency = getCurrencyForCity(params.fromCity);
  if (currency) {
    urlParams.append('curr', currency);
  } else {
    urlParams.append('curr', 'USD');
  }

  return `${baseUrl}?${urlParams.toString()}`;
}

// Legacy exports for backward compatibility
export const generateExpediaFlightUrl = generateTripFlightUrl;
export const generateExpediaHotelUrl = generateTripHotelUrl;
export const generateExpediaPackageUrl = generateTripPackageUrl;