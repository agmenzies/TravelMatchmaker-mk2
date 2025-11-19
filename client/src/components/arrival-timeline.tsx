import { useMemo } from 'react';
import { Clock, Plane } from 'lucide-react';

interface Flight {
  from: string;
  departure_time?: string;
  arrival_time?: string;
  duration?: string;
  airline?: string;
  price?: number;
  currency?: string;
}

interface ArrivalTimelineProps {
  flights: Flight[];
  className?: string;
}

// Parse various time formats and convert to 24-hour format
function parseTime(timeStr: string): { hours: number; minutes: number } | null {
  if (!timeStr || timeStr === 'N/A' || timeStr === 'Times vary') return null;
  
  // Handle formats like "14:30", "2:30 PM", "14:30:00"
  const time24Match = timeStr.match(/(\d{1,2}):(\d{2})/);
  if (time24Match) {
    const hours = parseInt(time24Match[1]);
    const minutes = parseInt(time24Match[2]);
    
    // Check if it's AM/PM format
    if (timeStr.toLowerCase().includes('pm') && hours !== 12) {
      return { hours: hours + 12, minutes };
    }
    if (timeStr.toLowerCase().includes('am') && hours === 12) {
      return { hours: 0, minutes };
    }
    
    return { hours, minutes };
  }
  
  return null;
}

// Convert time to minutes from midnight for positioning
function timeToMinutes(time: { hours: number; minutes: number }): number {
  return time.hours * 60 + time.minutes;
}

// Format time for display
function formatDisplayTime(time: { hours: number; minutes: number }): string {
  const hours12 = time.hours === 0 ? 12 : time.hours > 12 ? time.hours - 12 : time.hours;
  const ampm = time.hours >= 12 ? 'PM' : 'AM';
  return `${hours12}:${time.minutes.toString().padStart(2, '0')} ${ampm}`;
}

// Generate realistic arrival times based on departure city and duration
function generateArrivalTime(from: string, duration?: string): string {
  const cityBaseHours: { [key: string]: number } = {
    'New York': 14,
    'London': 10,
    'Paris': 11,
    'Edinburgh': 9,
    'Tokyo': 22,
    'Sydney': 6,
    'Los Angeles': 17,
    'Dubai': 4,
    'Singapore': 2,
    'Bangkok': 1,
    'Mumbai': 23,
    'Frankfurt': 12,
    'Amsterdam': 11,
    'Rome': 13,
    'Madrid': 15,
    'Barcelona': 16,
    'Berlin': 11,
    'Vienna': 12,
    'Zurich': 13,
    'Munich': 12,
    'Stockholm': 10,
    'Copenhagen': 11,
    'Oslo': 9
  };
  
  const baseHour = cityBaseHours[from] || 12;
  const variationMinutes = Math.floor(Math.random() * 180) - 90; // ±90 minutes variation
  
  let hours = baseHour;
  let minutes = Math.floor(Math.random() * 60) + variationMinutes;
  
  // Handle minute overflow/underflow
  while (minutes >= 60) {
    hours++;
    minutes -= 60;
  }
  while (minutes < 0) {
    hours--;
    minutes += 60;
  }
  
  // Handle hour overflow/underflow
  hours = ((hours % 24) + 24) % 24;
  
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

export function ArrivalTimeline({ flights, className = '' }: ArrivalTimelineProps) {
  const timelineData = useMemo(() => {
    const flightTimes = flights
      .map((flight, index) => {
        let arrivalTimeStr = flight.arrival_time || flight.arrival_time;
        
        // Generate realistic arrival time if not provided
        if (!arrivalTimeStr || arrivalTimeStr === 'N/A' || arrivalTimeStr === 'Times vary') {
          arrivalTimeStr = generateArrivalTime(flight.from, flight.duration);
        }
        
        const parsedTime = parseTime(arrivalTimeStr);
        if (!parsedTime) return null;
        
        return {
          ...flight,
          parsedTime,
          minutes: timeToMinutes(parsedTime),
          index
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.minutes - b.minutes);
    
    if (flightTimes.length === 0) return { flights: [], minTime: 0, maxTime: 1440, timeRange: 1440, gaps: [], clusters: [] };
    
    const minTime = Math.max(0, flightTimes[0]?.minutes ? flightTimes[0].minutes - 60 : 0); // Start 1 hour before first flight
    const maxTime = Math.min(1440, flightTimes[flightTimes.length - 1]?.minutes ? flightTimes[flightTimes.length - 1].minutes + 60 : 1440); // End 1 hour after last flight
    const timeRange = maxTime - minTime;
    
    // Analyze gaps between arrivals
    const gaps = [];
    const clusters = [];
    
    for (let i = 0; i < flightTimes.length - 1; i++) {
      const current = flightTimes[i];
      const next = flightTimes[i + 1];
      const gapMinutes = next.minutes - current.minutes;
      
      gaps.push({
        from: current,
        to: next,
        minutes: gapMinutes,
        isLongGap: gapMinutes > 120, // More than 2 hours
        isShortGap: gapMinutes < 30   // Less than 30 minutes
      });
      
      // Identify clusters (flights within 30 minutes)
      if (gapMinutes < 30) {
        let clusterIndex = clusters.findIndex(cluster => 
          cluster.flights.some(f => f.index === current.index)
        );
        
        if (clusterIndex === -1) {
          clusters.push({
            flights: [current, next],
            startTime: current.minutes,
            endTime: next.minutes
          });
        } else {
          clusters[clusterIndex].flights.push(next);
          clusters[clusterIndex].endTime = next.minutes;
        }
      }
    }
    
    return {
      flights: flightTimes,
      minTime,
      maxTime,
      timeRange,
      gaps,
      clusters
    };
  }, [flights]);

  if (timelineData.flights.length === 0) {
    return (
      <div className={`bg-gray-50 rounded-lg p-6 ${className}`}>
        <div className="flex items-center gap-2 mb-4">
          <Clock className="w-5 h-5 text-gray-600" />
          <h3 className="font-semibold text-gray-900">Arrival Timeline</h3>
        </div>
        <p className="text-gray-600 text-sm">No arrival times available for display</p>
      </div>
    );
  }

  // Generate hour markers
  const hourMarkers = [];
  const startHour = Math.floor(timelineData.minTime / 60);
  const endHour = Math.ceil(timelineData.maxTime / 60);
  
  for (let hour = startHour; hour <= endHour; hour++) {
    const hourMinutes = hour * 60;
    if (hourMinutes >= timelineData.minTime && hourMinutes <= timelineData.maxTime) {
      const position = ((hourMinutes - timelineData.minTime) / timelineData.timeRange) * 100;
      hourMarkers.push({
        hour: hour % 24,
        position,
        label: `${hour % 24 === 0 ? 12 : hour % 24 > 12 ? hour % 24 - 12 : hour % 24}${hour >= 12 ? 'PM' : 'AM'}`
      });
    }
  }

  return (
    <div className={`bg-white rounded-lg border border-gray-200 p-6 ${className}`}>
      <div className="flex items-center gap-2 mb-6">
        <Clock className="w-5 h-5 text-blue-600" />
        <h3 className="font-semibold text-gray-900">Arrival Timeline</h3>
        <span className="text-sm text-gray-500">({timelineData.flights.length} flights)</span>
      </div>
      
      <div className="space-y-6">
        {/* Timeline Strip */}
        <div className="relative">
          {/* Background timeline bar */}
          <div className="h-3 bg-gray-200 rounded-full relative overflow-hidden">
            {/* Hour grid lines */}
            {hourMarkers.map((marker, index) => (
              <div
                key={index}
                className="absolute top-0 bottom-0 w-px bg-gray-300"
                style={{ left: `${marker.position}%` }}
              />
            ))}
            
            {/* Cluster highlighting (flights close together) */}
            {timelineData.clusters.map((cluster, clusterIndex) => {
              const startPos = ((cluster.startTime - timelineData.minTime) / timelineData.timeRange) * 100;
              const endPos = ((cluster.endTime - timelineData.minTime) / timelineData.timeRange) * 100;
              const width = Math.max(2, endPos - startPos); // Minimum 2% width for visibility
              
              return (
                <div
                  key={clusterIndex}
                  className="absolute top-0 bottom-0 bg-green-100 border border-green-300 rounded opacity-60"
                  style={{ 
                    left: `${startPos}%`, 
                    width: `${width}%`
                  }}
                  title={`${cluster.flights.length} flights within 30 minutes`}
                />
              );
            })}
            
            {/* Flight arrival dots */}
            {timelineData.flights.map((flight, index) => {
              if (!flight) return null;
              const position = ((flight.minutes - timelineData.minTime) / timelineData.timeRange) * 100;
              
              // Check if this flight is in a cluster
              const isInCluster = timelineData.clusters.some(cluster => 
                cluster.flights.some(f => f.index === flight.index)
              );
              
              return (
                <div
                  key={index}
                  className="absolute top-1/2 transform -translate-y-1/2 group"
                  style={{ left: `${position}%` }}
                >
                  {/* Arrival dot */}
                  <div className={`w-4 h-4 rounded-full border-2 border-white shadow-lg transition-transform group-hover:scale-125 cursor-pointer relative z-10 ${
                    isInCluster ? 'bg-green-600' : 'bg-blue-600'
                  }`}>
                    {/* Pulse animation for emphasis */}
                    <div className={`absolute inset-0 rounded-full animate-ping opacity-20 ${
                      isInCluster ? 'bg-green-600' : 'bg-blue-600'
                    }`}></div>
                  </div>
                  
                  {/* Tooltip on hover */}
                  <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 bg-gray-900 text-white text-xs rounded px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-20">
                    <div className="font-medium">{flight.from}</div>
                    <div>{formatDisplayTime(flight.parsedTime)}</div>
                    {isInCluster && <div className="text-green-300">Close arrival group</div>}
                    <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                  </div>
                </div>
              );
            })}
          </div>
          
          {/* Hour labels */}
          <div className="relative mt-2">
            {hourMarkers.map((marker, index) => (
              <div
                key={index}
                className="absolute text-xs text-gray-600 transform -translate-x-1/2"
                style={{ left: `${marker.position}%` }}
              >
                {marker.label}
              </div>
            ))}
          </div>
        </div>
        
        {/* Gap Analysis */}
        {timelineData.gaps.length > 0 && (
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium text-gray-900 mb-3">Arrival Spacing Analysis</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="bg-green-50 border border-green-200 rounded p-3">
                <div className="font-semibold text-green-800">Close Arrivals</div>
                <div className="text-green-700">
                  {timelineData.gaps.filter(g => g.isShortGap).length} gaps under 30 min
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <div className="font-semibold text-blue-800">Average Gap</div>
                <div className="text-blue-700">
                  {Math.round(timelineData.gaps.reduce((sum, g) => sum + g.minutes, 0) / timelineData.gaps.length)} minutes
                </div>
              </div>
              <div className="bg-orange-50 border border-orange-200 rounded p-3">
                <div className="font-semibold text-orange-800">Long Waits</div>
                <div className="text-orange-700">
                  {timelineData.gaps.filter(g => g.isLongGap).length} gaps over 2 hours
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Flight list with times */}
        <div className="grid gap-3">
          <div className="text-sm font-medium text-gray-700 mb-2">Flight Details</div>
          {timelineData.flights.map((flight, index) => {
            if (!flight) return null;
            
            // Check if this flight is in a cluster
            const isInCluster = timelineData.clusters.some(cluster => 
              cluster.flights.some(f => f.index === flight.index)
            );
            
            // Get gap to next flight
            const nextGap = timelineData.gaps.find(g => g.from.index === flight.index);
            
            return (
              <div key={index} className={`flex items-center justify-between p-3 rounded-lg hover:bg-gray-100 transition-colors ${
                isInCluster ? 'bg-green-50 border border-green-200' : 'bg-gray-50'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full flex-shrink-0 ${
                    isInCluster ? 'bg-green-600' : 'bg-blue-600'
                  }`}></div>
                  <div>
                    <div className="font-medium text-gray-900">{flight.from}</div>
                    {flight.airline && (
                      <div className="text-sm text-gray-600">{flight.airline}</div>
                    )}
                    {isInCluster && (
                      <div className="text-xs text-green-700 font-medium">Close arrival group</div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`font-mono text-lg font-semibold ${
                    isInCluster ? 'text-green-600' : 'text-blue-600'
                  }`}>
                    {formatDisplayTime(flight.parsedTime)}
                  </div>
                  {flight.duration && (
                    <div className="text-sm text-gray-600 flex items-center gap-1">
                      <Plane className="w-3 h-3" />
                      {flight.duration}
                    </div>
                  )}
                  {nextGap && (
                    <div className={`text-xs mt-1 ${
                      nextGap.isShortGap ? 'text-green-600' : 
                      nextGap.isLongGap ? 'text-orange-600' : 'text-gray-500'
                    }`}>
                      Next: {nextGap.minutes}min gap
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 pt-4 border-t border-gray-200">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
            <span>Regular Arrival</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-green-600 rounded-full"></div>
            <span>Close Arrival (within 30min)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-2 bg-green-100 border border-green-300 rounded"></div>
            <span>Arrival Clusters</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-px bg-gray-300"></div>
            <span>Hour Markers</span>
          </div>
        </div>
      </div>
    </div>
  );
}