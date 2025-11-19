/**
 * Major airport codes that are more likely to have flight destination data
 * in Amadeus API for development testing
 */

export const MAJOR_AIRPORTS: { [city: string]: string[] } = {
  'paris': ['CDG', 'ORY', 'PAR'],
  'london': ['LHR', 'LGW', 'STN', 'LTN', 'LON'],
  'halifax': ['YHZ'],
  'new york': ['JFK', 'LGA', 'EWR', 'NYC'],
  'los angeles': ['LAX'],
  'madrid': ['MAD'],
  'barcelona': ['BCN'],
  'amsterdam': ['AMS'],
  'frankfurt': ['FRA'],
  'zurich': ['ZUR'],
  'rome': ['FCO', 'CIA'],
  'milan': ['MXP', 'LIN'],
  'berlin': ['BER'],
  'vienna': ['VIE'],
  'munich': ['MUC'],
  'dublin': ['DUB'],
  'lisbon': ['LIS'],
  'stockholm': ['ARN'],
  'copenhagen': ['CPH'],
  'oslo': ['OSL'],
  'helsinki': ['HEL'],
  'warsaw': ['WAW'],
  'prague': ['PRG'],
  'budapest': ['BUD'],
  'istanbul': ['IST'],
  'athens': ['ATH'],
  'brussels': ['BRU'],
  'toronto': ['YYZ'],
  'montreal': ['YUL'],
  'vancouver': ['YVR'],
  'calgary': ['YYC'],
  'edmonton': ['YEG'],
  'ottawa': ['YOW'],
  'sydney': ['SYD'],
  'melbourne': ['MEL'],
  'brisbane': ['BNE'],
  'perth': ['PER'],
  'tokyo': ['NRT', 'HND'],
  'osaka': ['KIX', 'ITM'],
  'seoul': ['ICN', 'GMP'],
  'hong kong': ['HKG'],
  'singapore': ['SIN'],
  'bangkok': ['BKK'],
  'kuala lumpur': ['KUL'],
  'dubai': ['DXB'],
  'doha': ['DOH'],
  'abu dhabi': ['AUH'],
  'cairo': ['CAI'],
  'casablanca': ['CMN'],
  'johannesburg': ['JNB'],
  'cape town': ['CPT'],
  'nairobi': ['NBO'],
  'lagos': ['LOS'],
  'addis ababa': ['ADD'],
  'mumbai': ['BOM'],
  'delhi': ['DEL'],
  'bangalore': ['BLR'],
  'chennai': ['MAA'],
  'kolkata': ['CCU'],
  'hyderabad': ['HYD'],
  'beijing': ['PEK'],
  'shanghai': ['PVG', 'SHA'],
  'guangzhou': ['CAN'],
  'shenzhen': ['SZX'],
  'mexico city': ['MEX'],
  'cancun': ['CUN'],
  'sao paulo': ['GRU'],
  'rio de janeiro': ['GIG'],
  'brasilia': ['BSB'],
  'buenos aires': ['EZE', 'AEP'],
  'lima': ['LIM'],
  'bogota': ['BOG'],
  'santiago': ['SCL'],
  'caracas': ['CCS']
};

/**
 * Get alternative airport codes for a city name
 */
export function getMajorAirportCodes(cityName: string): string[] {
  const normalizedCity = cityName.toLowerCase().trim();
  return MAJOR_AIRPORTS[normalizedCity] || [];
}

/**
 * Get the primary airport code for a city (first in the list)
 */
export function getPrimaryAirportCode(cityName: string): string | null {
  const codes = getMajorAirportCodes(cityName);
  return codes.length > 0 ? codes[0] : null;
}