import { useEffect, useRef, useState } from 'react';
import { MapPin, Plane, X, Zap, Globe } from 'lucide-react';
import { GeocodingService, type GeocodingResult, type Connection } from '../services/geocoding-service';

interface MercatorMapVisualProps {
  destinations: any[];
  departureCities: any[];
  className?: string;
  showAnimations?: boolean;
}

interface AnimatedConnection {
  connection: Connection;
  progress: number;
  animationId?: number;
}

export function MercatorMapVisual({
  destinations,
  departureCities,
  className = "w-full h-[500px]",
  showAnimations = true
}: MercatorMapVisualProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [geocodedStartPoints, setGeocodedStartPoints] = useState<GeocodingResult[]>([]);
  const [geocodedDestinations, setGeocodedDestinations] = useState<GeocodingResult[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [animatedConnections, setAnimatedConnections] = useState<AnimatedConnection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState<GeocodingResult | null>(null);
  const [mapBounds, setMapBounds] = useState({
    minLat: -85, maxLat: 85, minLng: -180, maxLng: 180
  });

  // Initialize map and geocode cities
  useEffect(() => {
    const initializeMap = async () => {
      setIsLoading(true);
      
      try {
        // Extract city names
        const startCityNames = departureCities.map((city: any) => 
          typeof city === 'string' ? city : city.city
        );
        const destCityNames = destinations.map((dest: any) => 
          dest.city?.name || dest.name
        );

        // Geocode all cities
        const [startResults, destResults] = await Promise.all([
          GeocodingService.geocodeCities(startCityNames),
          GeocodingService.geocodeCities(destCityNames)
        ]);

        // Mark starting points
        const startPoints = startResults.map(result => ({ ...result, type: 'start' as const }));
        const destPoints = destResults.map(result => ({ ...result, type: 'destination' as const }));

        setGeocodedStartPoints(startPoints);
        setGeocodedDestinations(destPoints);

        // Create connections
        const newConnections = GeocodingService.createConnections(startPoints, destPoints);
        setConnections(newConnections);

        // Calculate map bounds
        const allPoints = [...startPoints, ...destPoints];
        if (allPoints.length > 0) {
          const lats = allPoints.map(p => p.lat);
          const lngs = allPoints.map(p => p.lng);
          
          const minLat = Math.min(...lats) - 2;
          const maxLat = Math.max(...lats) + 2;
          const minLng = Math.min(...lngs) - 2;
          const maxLng = Math.max(...lngs) + 2;
          
          setMapBounds({ minLat, maxLat, minLng, maxLng });
        }

        // Initialize animations
        if (showAnimations) {
          const animatedConns = newConnections.map(conn => ({
            connection: conn,
            progress: 0
          }));
          setAnimatedConnections(animatedConns);
        }

      } catch (error) {
        console.error('Failed to initialize map:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeMap();
  }, [departureCities, destinations, showAnimations]);

  // Animation loop for connection lines
  useEffect(() => {
    if (!showAnimations || animatedConnections.length === 0) return;

    const animate = () => {
      setAnimatedConnections(prev => 
        prev.map((conn, index) => ({
          ...conn,
          progress: Math.min(conn.progress + 0.005 + (index * 0.001), 1)
        }))
      );
    };

    const intervalId = setInterval(animate, 16); // ~60fps
    return () => clearInterval(intervalId);
  }, [showAnimations, animatedConnections.length]);

  // Convert lat/lng to SVG coordinates using Web Mercator projection
  const toSVGCoords = (lat: number, lng: number) => {
    const mapWidth = 1000;
    const mapHeight = 500;
    
    // Web Mercator projection
    const x = ((lng - mapBounds.minLng) / (mapBounds.maxLng - mapBounds.minLng)) * mapWidth;
    
    // Mercator projection for latitude (non-linear)
    const latRad = lat * Math.PI / 180;
    const mercatorY = Math.log(Math.tan(Math.PI / 4 + latRad / 2));
    const minLatRad = mapBounds.minLat * Math.PI / 180;
    const maxLatRad = mapBounds.maxLat * Math.PI / 180;
    const minMercatorY = Math.log(Math.tan(Math.PI / 4 + minLatRad / 2));
    const maxMercatorY = Math.log(Math.tan(Math.PI / 4 + maxLatRad / 2));
    
    const y = mapHeight - ((mercatorY - minMercatorY) / (maxMercatorY - minMercatorY)) * mapHeight;
    
    return { 
      x: Math.max(0, Math.min(mapWidth, x)), 
      y: Math.max(0, Math.min(mapHeight, y)) 
    };
  };

  // Generate curved path for flight connections
  const generateFlightPath = (start: { lat: number; lng: number }, end: { lat: number; lng: number }) => {
    const startSVG = toSVGCoords(start.lat, start.lng);
    const endSVG = toSVGCoords(end.lat, end.lng);
    
    // Create a curved path that arcs upward (flight path effect)
    const midX = (startSVG.x + endSVG.x) / 2;
    const midY = Math.min(startSVG.y, endSVG.y) - 30; // Arc upward
    
    return `M ${startSVG.x} ${startSVG.y} Q ${midX} ${midY} ${endSVG.x} ${endSVG.y}`;
  };

  // Render world map outline using accurate Mercator projection
  const renderWorldOutline = () => {
    // Simplified world coastlines for Web Mercator projection
    const coastlines = [
      // Europe outline
      `M ${toSVGCoords(71, -10).x} ${toSVGCoords(71, -10).y} 
       L ${toSVGCoords(71, 40).x} ${toSVGCoords(71, 40).y}
       L ${toSVGCoords(35, 40).x} ${toSVGCoords(35, 40).y}
       L ${toSVGCoords(35, -10).x} ${toSVGCoords(35, -10).y} Z`,
      
      // North America outline  
      `M ${toSVGCoords(70, -170).x} ${toSVGCoords(70, -170).y}
       L ${toSVGCoords(70, -50).x} ${toSVGCoords(70, -50).y}
       L ${toSVGCoords(25, -50).x} ${toSVGCoords(25, -50).y}
       L ${toSVGCoords(25, -170).x} ${toSVGCoords(25, -170).y} Z`,
       
      // Asia outline
      `M ${toSVGCoords(70, 40).x} ${toSVGCoords(70, 40).y}
       L ${toSVGCoords(70, 180).x} ${toSVGCoords(70, 180).y}
       L ${toSVGCoords(10, 180).x} ${toSVGCoords(10, 180).y}
       L ${toSVGCoords(10, 40).x} ${toSVGCoords(10, 40).y} Z`
    ];

    return coastlines;
  };

  if (isLoading) {
    return (
      <div className={`${className} flex items-center justify-center bg-gradient-to-br from-blue-100 to-indigo-100 rounded-lg`}>
        <div className="text-center">
          <Globe className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
          <p className="text-blue-700 font-medium">Loading interactive map...</p>
          <p className="text-blue-600 text-sm">Geocoding cities using OpenStreetMap</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${className} relative bg-gradient-to-br from-blue-100 via-blue-50 to-indigo-100 rounded-lg overflow-hidden border border-blue-200 shadow-lg`}>
      {/* Map Title */}
      <div className="absolute top-4 left-4 z-10 bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 shadow-sm">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-medium text-gray-800">Interactive Flight Map</span>
          <span className="text-xs text-gray-600 bg-blue-100 px-2 py-1 rounded">
            Web Mercator Projection
          </span>
        </div>
      </div>

      {/* Selected Point Info */}
      {selectedPoint && (
        <div className="absolute top-4 right-4 z-10 bg-white/95 backdrop-blur-sm rounded-lg p-4 shadow-lg max-w-xs">
          <div className="flex items-start justify-between">
            <div>
              <h4 className="font-semibold text-gray-800">{selectedPoint.name}</h4>
              <p className="text-sm text-gray-600 mb-2">{selectedPoint.display_name}</p>
              <div className="space-y-1 text-xs text-gray-500">
                <p>Lat: {selectedPoint.lat.toFixed(4)}°</p>
                <p>Lng: {selectedPoint.lng.toFixed(4)}°</p>
                <p>Type: {selectedPoint.type === 'start' ? 'Departure City' : 'Destination'}</p>
              </div>
            </div>
            <button
              onClick={() => setSelectedPoint(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* SVG Map */}
      <svg
        ref={svgRef}
        viewBox="0 0 1000 500"
        className="w-full h-full"
        style={{ background: 'linear-gradient(to bottom, #bfdbfe 0%, #dbeafe 100%)' }}
      >
        <defs>
          {/* Ocean pattern */}
          <pattern id="ocean" width="20" height="20" patternUnits="userSpaceOnUse">
            <rect width="20" height="20" fill="#bfdbfe"/>
            <circle cx="5" cy="5" r="0.5" fill="#93c5fd" opacity="0.3"/>
            <circle cx="15" cy="15" r="0.5" fill="#93c5fd" opacity="0.3"/>
          </pattern>

          {/* Land pattern */}
          <pattern id="land" width="15" height="15" patternUnits="userSpaceOnUse">
            <rect width="15" height="15" fill="#d4d4aa"/>
            <circle cx="3" cy="3" r="0.5" fill="#e5e7b3" opacity="0.5"/>
            <circle cx="12" cy="12" r="0.5" fill="#e5e7b3" opacity="0.5"/>
          </pattern>

          {/* Gradient for flight paths */}
          <linearGradient id="flightGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8"/>
            <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.9"/>
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.8"/>
          </linearGradient>

          {/* Glow effect */}
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Ocean background */}
        <rect width="1000" height="500" fill="url(#ocean)" />

        {/* World coastlines */}
        {renderWorldOutline().map((path, index) => (
          <path
            key={`coastline-${index}`}
            d={path}
            fill="url(#land)"
            stroke="#94a3b8"
            strokeWidth="0.5"
            opacity="0.7"
          />
        ))}

        {/* Latitude lines (Mercator grid) */}
        {[-60, -30, 0, 30, 60].map(lat => {
          const y = toSVGCoords(lat, 0).y;
          return (
            <line
              key={`lat-${lat}`}
              x1="0"
              y1={y}
              x2="1000"
              y2={y}
              stroke="#94a3b8"
              strokeWidth="0.5"
              opacity="0.3"
              strokeDasharray="2,4"
            />
          );
        })}

        {/* Longitude lines */}
        {[-120, -60, 0, 60, 120].map(lng => {
          const x = toSVGCoords(0, lng).x;
          return (
            <line
              key={`lng-${lng}`}
              x1={x}
              y1="0"
              x2={x}
              y2="500"
              stroke="#94a3b8"
              strokeWidth="0.5"
              opacity="0.3"
              strokeDasharray="2,4"
            />
          );
        })}

        {/* Animated flight connections */}
        {showAnimations && animatedConnections.map((animConn, index) => {
          const path = generateFlightPath(
            animConn.connection.coordinates.start,
            animConn.connection.coordinates.end
          );
          
          return (
            <g key={`connection-${index}`}>
              {/* Full path (faded) */}
              <path
                d={path}
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1"
                opacity="0.3"
                strokeDasharray="2,4"
              />
              
              {/* Animated progress path */}
              <path
                d={path}
                fill="none"
                stroke="url(#flightGradient)"
                strokeWidth="2"
                opacity="0.8"
                filter="url(#glow)"
                strokeDasharray={`${animConn.progress * 100} ${100 - animConn.progress * 100}`}
                className="drop-shadow-sm"
              />
              
              {/* Flying dot */}
              {animConn.progress > 0 && animConn.progress < 1 && (
                <circle
                  cx={0}
                  cy={0}
                  r="3"
                  fill="#3b82f6"
                  filter="url(#glow)"
                >
                  <animateMotion dur="3s" repeatCount="indefinite">
                    <mpath href={`#flight-path-${index}`} />
                  </animateMotion>
                </circle>
              )}
              
              {/* Hidden path for animation */}
              <path
                id={`flight-path-${index}`}
                d={path}
                fill="none"
                stroke="none"
              />
            </g>
          );
        })}

        {/* Static connections for non-animated mode */}
        {!showAnimations && connections.map((conn, index) => (
          <path
            key={`static-conn-${index}`}
            d={generateFlightPath(conn.coordinates.start, conn.coordinates.end)}
            fill="none"
            stroke="url(#flightGradient)"
            strokeWidth="2"
            opacity="0.7"
          />
        ))}

        {/* Starting point markers */}
        {geocodedStartPoints.map((point, index) => {
          const coords = toSVGCoords(point.lat, point.lng);
          return (
            <g
              key={`start-${index}`}
              onClick={() => setSelectedPoint(point)}
              className="cursor-pointer"
            >
              <circle
                cx={coords.x}
                cy={coords.y}
                r="8"
                fill="#10b981"
                stroke="#ffffff"
                strokeWidth="2"
                filter="url(#glow)"
                className="drop-shadow-md"
              />
              <circle
                cx={coords.x}
                cy={coords.y}
                r="4"
                fill="#065f46"
              />
              <text
                x={coords.x}
                y={coords.y - 15}
                textAnchor="middle"
                className="text-xs font-semibold fill-green-800"
                style={{ filter: 'drop-shadow(1px 1px 1px rgba(255,255,255,0.8))' }}
              >
                {point.name}
              </text>
            </g>
          );
        })}

        {/* Destination markers */}
        {geocodedDestinations.map((point, index) => {
          const coords = toSVGCoords(point.lat, point.lng);
          return (
            <g
              key={`dest-${index}`}
              onClick={() => setSelectedPoint(point)}
              className="cursor-pointer"
            >
              <circle
                cx={coords.x}
                cy={coords.y}
                r="6"
                fill="#3b82f6"
                stroke="#ffffff"
                strokeWidth="2"
                filter="url(#glow)"
                className="drop-shadow-md"
              />
              <text
                x={coords.x}
                y={coords.y - 12}
                textAnchor="middle"
                className="text-xs font-medium fill-blue-800"
                style={{ filter: 'drop-shadow(1px 1px 1px rgba(255,255,255,0.8))' }}
              >
                {point.name}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 shadow-sm">
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-500 rounded-full border border-white"></div>
            <span>Departure Cities</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-500 rounded-full border border-white"></div>
            <span>Destinations</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-4 h-0.5 bg-gradient-to-r from-blue-500 to-purple-500"></div>
            <span>Flight Routes</span>
          </div>
        </div>
      </div>

      {/* Connection count */}
      <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 shadow-sm">
        <div className="text-xs text-gray-600">
          <span className="font-medium">{connections.length}</span> flight connections
        </div>
      </div>
    </div>
  );
}