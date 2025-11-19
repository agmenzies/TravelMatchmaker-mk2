/**
 * Flight data validation utilities to ensure accuracy
 */

import { formatFlightDuration, parseDurationToMinutes } from './flight-utils';

export interface FlightDataIssue {
  type: 'error' | 'warning' | 'info';
  field: string;
  message: string;
  suggestion?: string;
}

export interface FlightValidationResult {
  isValid: boolean;
  issues: FlightDataIssue[];
  correctedData?: any;
}

/**
 * Validate flight data for accuracy and completeness
 */
export function validateFlightData(flight: any): FlightValidationResult {
  const issues: FlightDataIssue[] = [];
  let correctedData = { ...flight };

  // Check required fields
  if (!flight.from) {
    issues.push({
      type: 'error',
      field: 'from',
      message: 'Missing departure city',
      suggestion: 'Ensure departure city is properly set'
    });
  }

  if (!flight.to && !flight.destination) {
    issues.push({
      type: 'error',
      field: 'to',
      message: 'Missing destination city',
      suggestion: 'Ensure destination city is properly set'
    });
  }

  // Validate route feasibility for known problematic cities
  if (flight.from && (flight.to || flight.destination)) {
    const fromCity = flight.from.toLowerCase();
    const toCity = (flight.to || flight.destination || '').toLowerCase();
    
    // Check for impossible routes from small cities
    const smallCityRoutes: { [key: string]: string[] } = {
      'san sebastián': ['bilbao', 'madrid', 'barcelona', 'paris', 'london'],
      'donostia': ['bilbao', 'madrid', 'barcelona', 'paris', 'london'],
      'halifax': ['toronto', 'montreal', 'new york', 'london', 'boston']
    };
    
    if (smallCityRoutes[fromCity]) {
      const validDestinations = smallCityRoutes[fromCity];
      const isValidRoute = validDestinations.some(dest => 
        toCity.includes(dest) || dest.includes(toCity)
      );
      
      if (!isValidRoute && flight.price && flight.price > 0) {
        issues.push({
          type: 'error',
          field: 'route',
          message: `Unlikely direct route from ${flight.from} to ${flight.to || flight.destination}`,
          suggestion: 'Verify this route actually exists with direct flights'
        });
      }
    }
  }

  // Validate price format
  if (flight.price) {
    const priceStr = flight.price.toString();
    if (!priceStr.match(/^[£$€¥₹]\d+(?:\.\d{2})?$|^\d+(?:\.\d{2})?$/)) {
      issues.push({
        type: 'warning',
        field: 'price',
        message: 'Price format may be inconsistent',
        suggestion: 'Format should be like £120.00 or $150.50'
      });
    }
  } else {
    issues.push({
      type: 'warning',
      field: 'price',
      message: 'Missing price information',
      suggestion: 'Add price data for better user experience'
    });
  }

  // Validate duration format and reasonableness
  if (flight.duration) {
    const durationMinutes = parseDurationToMinutes(flight.duration);
    
    if (durationMinutes === 0) {
      issues.push({
        type: 'error',
        field: 'duration',
        message: 'Invalid duration format',
        suggestion: 'Use format like "1h 30m" or "PT1H30M"'
      });
    } else if (durationMinutes < 30) {
      issues.push({
        type: 'warning',
        field: 'duration',
        message: 'Duration seems too short for a flight',
        suggestion: 'Verify duration is accurate'
      });
    } else if (durationMinutes > 1440) { // 24 hours
      issues.push({
        type: 'warning',
        field: 'duration',
        message: 'Duration seems too long for a direct flight',
        suggestion: 'Check if this includes layovers'
      });
    }

    // Standardize duration format
    correctedData.duration = formatFlightDuration(flight.duration);
  } else {
    issues.push({
      type: 'warning',
      field: 'duration',
      message: 'Missing flight duration',
      suggestion: 'Add duration for better user experience'
    });
  }

  // Validate airline information
  if (!flight.airline) {
    issues.push({
      type: 'info',
      field: 'airline',
      message: 'Missing airline information',
      suggestion: 'Add airline name for better user experience'
    });
  }

  // Validate departure and arrival times
  if (flight.departureTime && flight.arrivalTime) {
    const depTime = parseTime(flight.departureTime);
    const arrTime = parseTime(flight.arrivalTime);
    
    if (depTime && arrTime) {
      const timeDiff = calculateTimeDiff(depTime, arrTime);
      const durationMinutes = parseDurationToMinutes(flight.duration || '0');
      
      if (Math.abs(timeDiff - durationMinutes) > 60) { // Allow 1 hour tolerance
        issues.push({
          type: 'warning',
          field: 'duration',
          message: 'Duration does not match departure/arrival times',
          suggestion: 'Verify flight times are accurate'
        });
      }
    }
  }

  // Check for geographic accuracy
  if (flight.from && flight.to) {
    const fromCity = flight.from.toLowerCase();
    const toCity = (flight.to || flight.destination || '').toLowerCase();
    
    // Basic geographic validation
    if (fromCity === toCity) {
      issues.push({
        type: 'error',
        field: 'route',
        message: 'Departure and arrival cities are the same',
        suggestion: 'Verify route is correct'
      });
    }
  }

  // Validate non-stop flight claims
  if (flight.stops !== undefined || flight.numberOfStops !== undefined) {
    const stops = flight.stops || flight.numberOfStops || 0;
    
    if (flight.nonStop && stops > 0) {
      issues.push({
        type: 'error',
        field: 'stops',
        message: 'Flight marked as non-stop but has stops',
        suggestion: 'Verify stop count or non-stop status'
      });
    }
    
    if (!flight.nonStop && stops === 0) {
      issues.push({
        type: 'info',
        field: 'stops',
        message: 'Flight has no stops but not marked as non-stop',
        suggestion: 'Consider marking as non-stop'
      });
    }
  }

  // Validate currency matches departure country
  if (flight.price && flight.from) {
    const expectedCurrency = getCurrencyForCountry(flight.from);
    const actualCurrency = extractCurrencyFromPrice(flight.price);
    
    if (expectedCurrency && actualCurrency && expectedCurrency !== actualCurrency) {
      issues.push({
        type: 'info',
        field: 'currency',
        message: `Currency ${actualCurrency} may not match departure country`,
        suggestion: `Expected ${expectedCurrency} for ${flight.from}`
      });
    }
  }

  return {
    isValid: issues.filter(i => i.type === 'error').length === 0,
    issues,
    correctedData: issues.length > 0 ? correctedData : undefined
  };
}

/**
 * Parse time string to minutes since midnight
 */
function parseTime(timeStr: string): number | null {
  const match = timeStr.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  
  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  
  return hours * 60 + minutes;
}

/**
 * Calculate time difference in minutes
 */
function calculateTimeDiff(startMinutes: number, endMinutes: number): number {
  let diff = endMinutes - startMinutes;
  
  // Handle overnight flights
  if (diff < 0) {
    diff += 24 * 60;
  }
  
  return diff;
}

/**
 * Extract currency symbol from price string
 */
function extractCurrencyFromPrice(price: string): string | null {
  const match = price.match(/^([£$€¥₹])/);
  return match ? match[1] : null;
}

/**
 * Get expected currency for a country/city
 */
function getCurrencyForCountry(location: string): string | null {
  const countryMap: { [key: string]: string } = {
    'uk': '£',
    'united kingdom': '£',
    'england': '£',
    'scotland': '£',
    'wales': '£',
    'ireland': '€',
    'usa': '$',
    'united states': '$',
    'canada': '$',
    'france': '€',
    'germany': '€',
    'italy': '€',
    'spain': '€',
    'netherlands': '€',
    'belgium': '€',
    'portugal': '€',
    'greece': '€',
    'japan': '¥',
    'china': '¥',
    'india': '₹',
    'switzerland': 'CHF',
    'norway': 'NOK',
    'sweden': 'SEK',
    'denmark': 'DKK'
  };

  const locationLower = location.toLowerCase();
  
  // Check for direct country matches
  for (const [country, currency] of Object.entries(countryMap)) {
    if (locationLower.includes(country)) {
      return currency;
    }
  }

  // Check for city-specific mappings
  const cityMap: { [key: string]: string } = {
    'london': '£',
    'manchester': '£',
    'edinburgh': '£',
    'glasgow': '£',
    'birmingham': '£',
    'paris': '€',
    'madrid': '€',
    'barcelona': '€',
    'rome': '€',
    'milan': '€',
    'berlin': '€',
    'munich': '€',
    'amsterdam': '€',
    'brussels': '€',
    'zurich': 'CHF',
    'geneva': 'CHF',
    'stockholm': 'SEK',
    'oslo': 'NOK',
    'copenhagen': 'DKK',
    'new york': '$',
    'los angeles': '$',
    'chicago': '$',
    'toronto': '$',
    'vancouver': '$',
    'tokyo': '¥',
    'osaka': '¥',
    'beijing': '¥',
    'shanghai': '¥',
    'mumbai': '₹',
    'delhi': '₹',
    'bangalore': '₹'
  };

  for (const [city, currency] of Object.entries(cityMap)) {
    if (locationLower.includes(city)) {
      return currency;
    }
  }

  return null;
}

/**
 * Validate multiple flights and return a comprehensive report
 */
export function validateFlightList(flights: any[]): {
  overallValid: boolean;
  flightResults: FlightValidationResult[];
  summary: {
    total: number;
    valid: number;
    warnings: number;
    errors: number;
  };
} {
  const flightResults = flights.map(flight => validateFlightData(flight));
  
  const summary = {
    total: flights.length,
    valid: flightResults.filter(r => r.isValid).length,
    warnings: flightResults.reduce((sum, r) => sum + r.issues.filter(i => i.type === 'warning').length, 0),
    errors: flightResults.reduce((sum, r) => sum + r.issues.filter(i => i.type === 'error').length, 0)
  };

  return {
    overallValid: summary.errors === 0,
    flightResults,
    summary
  };
}

/**
 * Auto-correct common flight data issues
 */
export function autoCorrectFlightData(flight: any): any {
  const validation = validateFlightData(flight);
  
  if (validation.correctedData) {
    return validation.correctedData;
  }
  
  return flight;
}