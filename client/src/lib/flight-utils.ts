/**
 * Utility functions for flight data processing and formatting
 */

/**
 * Format flight duration from various formats to "1h 30m" format
 * Supports: "PT1H30M" (ISO 8601), "1h 30m", "90" (minutes), "1.5" (hours)
 */
export function formatFlightDuration(duration: string | number): string {
  if (!duration) return "N/A";
  
  // If it's a number, treat as minutes
  if (typeof duration === 'number') {
    const hours = Math.floor(duration / 60);
    const minutes = duration % 60;
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  }
  
  // If it's already in "1h 30m" format, return as-is
  if (typeof duration === 'string' && /^\d+h\s?\d*m?$/.test(duration.trim())) {
    return duration.trim();
  }
  
  // Handle ISO 8601 format (PT1H30M)
  if (typeof duration === 'string' && duration.startsWith('PT')) {
    const matches = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
    if (matches) {
      const hours = parseInt(matches[1] || '0', 10);
      const minutes = parseInt(matches[2] || '0', 10);
      if (hours > 0 && minutes > 0) {
        return `${hours}h ${minutes}m`;
      } else if (hours > 0) {
        return `${hours}h`;
      } else if (minutes > 0) {
        return `${minutes}m`;
      }
    }
  }
  
  // Handle decimal hours (1.5 -> 1h 30m)
  if (typeof duration === 'string' && /^\d+\.?\d*$/.test(duration)) {
    const totalMinutes = Math.round(parseFloat(duration) * 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  }
  
  // Handle "1 hour 30 minutes" format
  if (typeof duration === 'string') {
    const hourMatch = duration.match(/(\d+)\s*h(?:our)?s?/i);
    const minuteMatch = duration.match(/(\d+)\s*m(?:in(?:ute)?s?)?/i);
    
    const hours = hourMatch ? parseInt(hourMatch[1], 10) : 0;
    const minutes = minuteMatch ? parseInt(minuteMatch[1], 10) : 0;
    
    if (hours > 0 && minutes > 0) {
      return `${hours}h ${minutes}m`;
    } else if (hours > 0) {
      return `${hours}h`;
    } else if (minutes > 0) {
      return `${minutes}m`;
    }
  }
  
  // Fallback: return original if we can't parse it
  return duration.toString();
}

/**
 * Parse flight duration to total minutes
 */
export function parseDurationToMinutes(duration: string | number): number {
  if (typeof duration === 'number') {
    return duration;
  }
  
  if (!duration || typeof duration !== 'string') {
    return 0;
  }
  
  // Handle ISO 8601 format (PT1H30M)
  if (duration.startsWith('PT')) {
    const matches = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?/);
    if (matches) {
      const hours = parseInt(matches[1] || '0', 10);
      const minutes = parseInt(matches[2] || '0', 10);
      return hours * 60 + minutes;
    }
  }
  
  // Handle "1h 30m" format
  const hourMatch = duration.match(/(\d+)h/i);
  const minuteMatch = duration.match(/(\d+)m/i);
  
  const hours = hourMatch ? parseInt(hourMatch[1], 10) : 0;
  const minutes = minuteMatch ? parseInt(minuteMatch[1], 10) : 0;
  
  return hours * 60 + minutes;
}

/**
 * Compare two flight durations
 */
export function compareDurations(a: string | number, b: string | number): number {
  return parseDurationToMinutes(a) - parseDurationToMinutes(b);
}

/**
 * Format flight time (e.g., "14:30" to "2:30 PM")
 */
export function formatFlightTime(time: string): string {
  if (!time) return "N/A";
  
  // Handle 24-hour format
  if (time.match(/^\d{1,2}:\d{2}$/)) {
    const [hours, minutes] = time.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
  }
  
  return time;
}

/**
 * Calculate time difference between two times
 */
export function calculateTimeDifference(startTime: string, endTime: string): string {
  if (!startTime || !endTime) return "N/A";
  
  try {
    const start = new Date(`2000-01-01T${startTime}`);
    const end = new Date(`2000-01-01T${endTime}`);
    
    // Handle overnight flights
    if (end < start) {
      end.setDate(end.getDate() + 1);
    }
    
    const diffMs = end.getTime() - start.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    
    return formatFlightDuration(diffMinutes);
  } catch (error) {
    return "N/A";
  }
}

/**
 * Get flight status color based on duration
 */
export function getFlightStatusColor(duration: string | number): string {
  const minutes = parseDurationToMinutes(duration);
  
  if (minutes <= 120) return "text-green-600"; // Short flights
  if (minutes <= 360) return "text-yellow-600"; // Medium flights
  return "text-red-600"; // Long flights
}

/**
 * Format airline code to full name (basic mapping)
 */
export function formatAirlineCode(code: string): string {
  const airlines: { [key: string]: string } = {
    'BA': 'British Airways',
    'EZY': 'easyJet',
    'RYR': 'Ryanair',
    'LH': 'Lufthansa',
    'AF': 'Air France',
    'KL': 'KLM',
    'VS': 'Virgin Atlantic',
    'EK': 'Emirates',
    'QR': 'Qatar Airways',
    'TK': 'Turkish Airlines',
    'IB': 'Iberia',
    'AZ': 'Alitalia',
    'LX': 'Swiss International',
    'OS': 'Austrian Airlines',
    'SK': 'SAS',
    'AY': 'Finnair',
    'TP': 'TAP Air Portugal',
    'UX': 'Air Europa',
    'VY': 'Vueling',
    'W6': 'Wizz Air',
    'FR': 'Ryanair',
    'U2': 'easyJet Europe'
  };
  
  return airlines[code] || code;
}

/**
 * Get airport code from city string
 */
export function extractAirportCode(cityString: string): string {
  const match = cityString.match(/\(([A-Z]{3})/);
  return match ? match[1] : cityString.split(',')[0].trim();
}

/**
 * Format flight route display
 */
export function formatFlightRoute(from: string, to: string): string {
  const fromCode = extractAirportCode(from);
  const toCode = extractAirportCode(to);
  return `${fromCode} → ${toCode}`;
}