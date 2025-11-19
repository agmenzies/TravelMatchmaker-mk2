
/**
 * Utility functions for formatting flight times with day indicators
 */

/**
 * Format flight time to HH:MM with day indicator
 */
export function formatFlightTimeWithDay(time: string, dayOffset: number = 0): string {
  if (!time || time === 'N/A') return 'N/A';
  
  // Handle various time formats
  let formattedTime = time;
  
  // If it's already in HH:MM format, use it
  if (time.match(/^\d{1,2}:\d{2}$/)) {
    formattedTime = time;
  }
  // Handle 24-hour format with seconds (HH:MM:SS)
  else if (time.match(/^\d{1,2}:\d{2}:\d{2}$/)) {
    formattedTime = time.substring(0, 5); // Take only HH:MM part
  }
  // Handle 12-hour format (convert to 24-hour)
  else if (time.match(/^\d{1,2}:\d{2}\s?(AM|PM)$/i)) {
    const [timePart, period] = time.split(/\s/);
    const [hours, minutes] = timePart.split(':').map(Number);
    let hour24 = hours;
    
    if (period.toUpperCase() === 'PM' && hours !== 12) {
      hour24 += 12;
    } else if (period.toUpperCase() === 'AM' && hours === 12) {
      hour24 = 0;
    }
    
    formattedTime = `${hour24.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }
  
  // Ensure HH:MM format
  if (formattedTime.match(/^\d{1,2}:\d{2}$/)) {
    const [hours, minutes] = formattedTime.split(':');
    formattedTime = `${hours.padStart(2, '0')}:${minutes}`;
  }
  
  // Add day indicator
  const dayIndicator = dayOffset === 0 ? 'Same Day' : `Day + ${dayOffset}`;
  
  return `${formattedTime} ${dayIndicator}`;
}

/**
 * Calculate day offset based on departure and arrival times
 */
export function calculateDayOffset(departureTime: string, arrivalTime: string, duration?: string): number {
  if (!departureTime || !arrivalTime) return 0;
  
  try {
    // Parse times to 24-hour format
    const parseTime = (timeStr: string): number => {
      let cleanTime = timeStr;
      if (timeStr.match(/^\d{1,2}:\d{2}\s?(AM|PM)$/i)) {
        const [timePart, period] = timeStr.split(/\s/);
        const [hours, minutes] = timePart.split(':').map(Number);
        let hour24 = hours;
        
        if (period.toUpperCase() === 'PM' && hours !== 12) {
          hour24 += 12;
        } else if (period.toUpperCase() === 'AM' && hours === 12) {
          hour24 = 0;
        }
        
        return hour24 * 60 + minutes;
      } else if (timeStr.match(/^\d{1,2}:\d{2}/)) {
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + minutes;
      }
      return 0;
    };
    
    const depMinutes = parseTime(departureTime);
    const arrMinutes = parseTime(arrivalTime);
    
    // If arrival time is less than departure time, it's next day
    if (arrMinutes < depMinutes) {
      return 1;
    }
    
    // If we have duration, use it to validate
    if (duration) {
      const durationMatch = duration.match(/(\d+)h?\s*(\d+)?m?/);
      if (durationMatch) {
        const durationHours = parseInt(durationMatch[1]) || 0;
        const durationMinutes = parseInt(durationMatch[2]) || 0;
        const totalDurationMinutes = durationHours * 60 + durationMinutes;
        
        const calculatedArrival = depMinutes + totalDurationMinutes;
        if (calculatedArrival >= 24 * 60) {
          return Math.floor(calculatedArrival / (24 * 60));
        }
      }
    }
    
    return 0;
  } catch (error) {
    console.warn('Error calculating day offset:', error);
    return 0;
  }
}

/**
 * Format both departure and arrival times with day indicators
 */
export function formatFlightTimes(departureTime: string, arrivalTime: string, duration?: string): {
  departure: string;
  arrival: string;
} {
  const arrivalDayOffset = calculateDayOffset(departureTime, arrivalTime, duration);
  
  return {
    departure: formatFlightTimeWithDay(departureTime, 0),
    arrival: formatFlightTimeWithDay(arrivalTime, arrivalDayOffset)
  };
}
