import { useEffect, useRef, useState, useCallback } from 'react';
import { MapPin, Plane, X, ZoomIn, ZoomOut, RotateCcw, Globe, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GeocodingService, type GeocodingResult, type Connection } from '../services/geocoding-service';

interface InteractiveMercatorMapProps {
  destinations: any[];
  departureCities: any[];
  className?: string;
  showAnimations?: boolean;
  onDestinationSelect?: (destinationName: string) => void;
}

interface MapState {
  zoom: number;
  centerLat: number;
  centerLng: number;
  isDragging: boolean;
  lastMousePos: { x: number; y: number } | null;
}

interface TileInfo {
  x: number;
  y: number;
  z: number;
  url: string;
}

export function InteractiveMercatorMap({
  destinations,
  departureCities,
  className = "w-full h-[500px]",
  showAnimations = true,
  onDestinationSelect
}: InteractiveMercatorMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  
  const [mapState, setMapState] = useState<MapState>({
    zoom: 4,
    centerLat: 50,
    centerLng: 10,
    isDragging: false,
    lastMousePos: null
  });
  
  const [geocodedStartPoints, setGeocodedStartPoints] = useState<GeocodingResult[]>([]);
  const [geocodedDestinations, setGeocodedDestinations] = useState<GeocodingResult[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState<GeocodingResult | null>(null);
  const [tileLayer, setTileLayer] = useState<'osm' | 'satellite' | 'terrain'>('osm');
  const [animatedArcs, setAnimatedArcs] = useState<Connection[]>([]);
  const [animationKey, setAnimationKey] = useState(0);
  const [loadedTiles, setLoadedTiles] = useState<Map<string, HTMLImageElement>>(new Map());

  // OpenStreetMap tile servers
  const tileServers = {
    osm: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    terrain: 'https://stamen-tiles-a.a.ssl.fastly.net/terrain/{z}/{x}/{y}.png'
  };

  // Initialize geocoding and map data
  useEffect(() => {
    const initializeMap = async () => {
      setIsLoading(true);
      
      try {
        // Extract city names with improved parsing for complex formats
        const startCityNames = departureCities.map((city: any) => {
          let cityName = 'Unknown';
          if (typeof city === 'string') {
            cityName = city;
          } else if (city.city) {
            cityName = city.city;
          } else if (city.name) {
            cityName = city.name;
          }
          
          // Handle complex formats like "London, United Kingdom (LHR, LGW, YXU, LTN, LCY, STN)" -> "London"
          return cityName.split(',')[0].split('(')[0].trim();
        });
        const destCityNames = destinations.map((dest: any) => {
          // Handle various destination data structures with improved parsing
          let cityName = 'Unknown';
          if (dest.city?.name) cityName = dest.city.name;
          else if (dest.name) cityName = dest.name;
          else if (dest.destination?.name) cityName = dest.destination.name;
          else if (typeof dest === 'string') cityName = dest;
          
          // Clean up city names like "London, UK" -> "London"
          return cityName.split(',')[0].trim();
        });

        console.log(`🗺️ Map Debug: Departure cities:`, startCityNames);
        console.log(`🗺️ Map Debug: Destination cities:`, destCityNames);
        console.log(`🗺️ Map Debug: Raw destinations:`, destinations);
        console.log(`🗺️ Map Debug: Raw departureCities:`, departureCities);

        // Geocode departure cities first (usually fewer)
        const startResults = await GeocodingService.geocodeCities(startCityNames);
        const startPoints = startResults.map(result => ({ ...result, type: 'start' as const }));
        console.log(`🗺️ Map Debug: Geocoded ${startPoints.length} departure cities:`, startPoints);
        setGeocodedStartPoints(startPoints);

        // Then geocode destinations progressively
        const destResults = await GeocodingService.geocodeCities(destCityNames.slice(0, 10)); // Load first 10
        const destPoints = destResults.map(result => ({ ...result, type: 'destination' as const }));
        console.log(`🗺️ Map Debug: Geocoded ${destPoints.length} destination cities:`, destPoints);
        setGeocodedDestinations(destPoints);

        // Load remaining destinations in background and update connections
        if (destCityNames.length > 10) {
          setTimeout(async () => {
            const remainingResults = await GeocodingService.geocodeCities(destCityNames.slice(10));
            const remainingPoints = remainingResults.map(result => ({ ...result, type: 'destination' as const }));
            setGeocodedDestinations(prev => {
              const allDestPoints = [...prev, ...remainingPoints];
              // Update connections with all destination points
              if (startPoints.length > 0) {
                const updatedConnections = GeocodingService.createConnections(startPoints, allDestPoints);
                setConnections(updatedConnections);
              }
              return allDestPoints;
            });
          }, 2000);
        }

        // Create connections only if we have both start and destination points
        if (startPoints.length > 0 && destPoints.length > 0) {
          const newConnections = GeocodingService.createConnections(startPoints, destPoints);
          console.log(`🗺️ Map: Created ${newConnections.length} flight connections from ${startPoints.length} departure cities to ${destPoints.length} destinations`);
          console.log(`🗺️ Map: First connection sample:`, newConnections[0]);
          setConnections(newConnections);
        } else {
          console.log(`🗺️ Map: No connections created - startPoints: ${startPoints.length}, destPoints: ${destPoints.length}`);
          
          // Create test connections if we have any cities to debug the rendering
          if (startCityNames.length > 0 && destCityNames.length > 0) {
            console.log(`🗺️ Map: Creating test connections for debugging...`);
            const testConnections = [{
              from: startCityNames[0],
              to: destCityNames[0],
              distance_km: 1000,
              coordinates: {
                start: { lat: 51.5074, lng: -0.1278 }, // London
                end: { lat: 48.8566, lng: 2.3522 }     // Paris
              }
            }];
            setConnections(testConnections);
          }
        }

        // Calculate initial map bounds
        const allPoints = [...startPoints, ...destPoints];
        if (allPoints.length > 0) {
          const lats = allPoints.map(p => p.lat);
          const lngs = allPoints.map(p => p.lng);
          
          const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
          const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
          
          // Calculate appropriate zoom level
          const latSpan = Math.max(...lats) - Math.min(...lats);
          const lngSpan = Math.max(...lngs) - Math.min(...lngs);
          const maxSpan = Math.max(latSpan, lngSpan);
          
          let zoom = 4;
          if (maxSpan < 5) zoom = 6;
          else if (maxSpan < 15) zoom = 5;
          else if (maxSpan < 30) zoom = 4;
          else zoom = 3;
          
          setMapState(prev => ({
            ...prev,
            centerLat,
            centerLng,
            zoom
          }));
        }

      } catch (error) {
        console.error('Failed to initialize map:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initializeMap();
  }, [departureCities, destinations]);

  // Convert lat/lng to pixel coordinates
  const lngLatToPixel = useCallback((lng: number, lat: number, mapWidth: number, mapHeight: number) => {
    const { zoom, centerLat, centerLng } = mapState;
    
    // Web Mercator projection
    const scale = Math.pow(2, zoom);
    const worldWidth = 256 * scale;
    const worldHeight = 256 * scale;
    
    // Convert to world coordinates
    const worldX = (lng + 180) / 360 * worldWidth;
    const latRad = lat * Math.PI / 180;
    const mercatorY = Math.log(Math.tan(Math.PI / 4 + latRad / 2));
    const worldY = (1 - mercatorY / Math.PI) / 2 * worldHeight;
    
    // Convert center to world coordinates
    const centerWorldX = (centerLng + 180) / 360 * worldWidth;
    const centerLatRad = centerLat * Math.PI / 180;
    const centerMercatorY = Math.log(Math.tan(Math.PI / 4 + centerLatRad / 2));
    const centerWorldY = (1 - centerMercatorY / Math.PI) / 2 * worldHeight;
    
    // Calculate pixel position relative to center
    const pixelX = mapWidth / 2 + (worldX - centerWorldX);
    const pixelY = mapHeight / 2 + (worldY - centerWorldY);
    
    return { x: pixelX, y: pixelY };
  }, [mapState]);

  // Get tile coordinates for current view
  const getTilesInView = useCallback((mapWidth: number, mapHeight: number): TileInfo[] => {
    const { zoom, centerLat, centerLng } = mapState;
    const tileSize = 256;
    
    // Calculate tile coordinates for center
    const scale = Math.pow(2, zoom);
    const centerTileX = Math.floor((centerLng + 180) / 360 * scale);
    const centerTileY = Math.floor((1 - Math.log(Math.tan(centerLat * Math.PI / 180) + 1 / Math.cos(centerLat * Math.PI / 180)) / Math.PI) / 2 * scale);
    
    // Calculate how many tiles we need
    const tilesX = Math.ceil(mapWidth / tileSize) + 1;
    const tilesY = Math.ceil(mapHeight / tileSize) + 1;
    
    const tiles: TileInfo[] = [];
    const maxTile = scale - 1;
    
    for (let dx = -Math.floor(tilesX / 2); dx <= Math.floor(tilesX / 2); dx++) {
      for (let dy = -Math.floor(tilesY / 2); dy <= Math.floor(tilesY / 2); dy++) {
        let tileX = centerTileX + dx;
        let tileY = centerTileY + dy;
        
        // Wrap around for X (longitude)
        tileX = ((tileX % scale) + scale) % scale;
        
        // Clamp Y (latitude)
        if (tileY >= 0 && tileY <= maxTile) {
          const url = tileServers[tileLayer]
            .replace('{z}', zoom.toString())
            .replace('{x}', tileX.toString())
            .replace('{y}', tileY.toString());
          
          tiles.push({
            x: tileX,
            y: tileY,
            z: zoom,
            url
          });
        }
      }
    }
    
    return tiles;
  }, [mapState, tileLayer]);

  // Load tile images with timeout and retry logic
  const loadTileImage = useCallback((tile: TileInfo): Promise<HTMLImageElement> => {
    const key = `${tile.z}-${tile.x}-${tile.y}-${tileLayer}`;
    
    if (loadedTiles.has(key)) {
      return Promise.resolve(loadedTiles.get(key)!);
    }
    
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      // Set timeout for tile loading
      const timeout = setTimeout(() => {
        img.src = ''; // Cancel loading
        reject(new Error('Tile load timeout'));
      }, 8000); // 8 second timeout
      
      img.onload = () => {
        clearTimeout(timeout);
        setLoadedTiles(prev => new Map(prev.set(key, img)));
        resolve(img);
      };
      
      img.onerror = () => {
        clearTimeout(timeout);
        // Try fallback tile servers
        if (tile.url.includes('tile.openstreetmap.org')) {
          const fallbackUrl = tile.url.replace('tile.openstreetmap.org', 'a.tile.openstreetmap.org');
          img.src = fallbackUrl;
        } else if (tile.url.includes('a.tile.openstreetmap.org')) {
          const fallbackUrl = tile.url.replace('a.tile.openstreetmap.org', 'b.tile.openstreetmap.org');
          img.src = fallbackUrl;
        } else {
          reject(new Error('Tile load failed'));
        }
      };
      
      img.src = tile.url;
    });
  }, [loadedTiles, tileLayer]);

  // Render map tiles to canvas with lazy loading
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const rect = canvas.getBoundingClientRect();
    const mapWidth = rect.width;
    const mapHeight = rect.height;
    
    // Set canvas size with device pixel ratio
    const dpr = window.devicePixelRatio || 1;
    canvas.width = mapWidth * dpr;
    canvas.height = mapHeight * dpr;
    canvas.style.width = mapWidth + 'px';
    canvas.style.height = mapHeight + 'px';
    ctx.scale(dpr, dpr);
    
    // Clear canvas with ocean color
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(0, 0, mapWidth, mapHeight);
    
    // Get tiles to render
    const tiles = getTilesInView(mapWidth, mapHeight);
    
    // Load and render tiles
    const loadTiles = async (tilesToLoad: TileInfo[]) => {
      const promises = tilesToLoad.map(async (tile) => {
        try {
          const img = await loadTileImage(tile);
          
          // Calculate tile position on canvas
          const { zoom, centerLat, centerLng } = mapState;
          const scale = Math.pow(2, zoom);
          const tileSize = 256;
          
          // Convert tile coordinates to lat/lng
          const tileLng = (tile.x / scale) * 360 - 180;
          const n = Math.PI - 2 * Math.PI * tile.y / scale;
          const tileLat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
          
          // Convert to pixel position
          const pixel = lngLatToPixel(tileLng, tileLat, mapWidth, mapHeight);
          
          // Draw tile
          ctx.drawImage(img, pixel.x, pixel.y, tileSize, tileSize);
          
          return { tile, success: true };
        } catch (error) {
          console.warn('Failed to load tile:', tile.url, error);
          
          // Draw placeholder for failed tiles
          const { zoom, centerLat, centerLng } = mapState;
          const scale = Math.pow(2, zoom);
          const tileSize = 256;
          
          const tileLng = (tile.x / scale) * 360 - 180;
          const n = Math.PI - 2 * Math.PI * tile.y / scale;
          const tileLat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
          
          const pixel = lngLatToPixel(tileLng, tileLat, mapWidth, mapHeight);
          
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(pixel.x, pixel.y, tileSize, tileSize);
          
          return { tile, success: false };
        }
      });
      
      await Promise.allSettled(promises);
    };
    
    // Load all tiles
    loadTiles(tiles);
  }, [mapState, tileLayer, getTilesInView, loadTileImage, lngLatToPixel]);

  // Handle mouse and touch interactions
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    console.log('🗺️ Mouse down at:', e.clientX, e.clientY);
    setMapState(prev => ({
      ...prev,
      isDragging: true,
      lastMousePos: { x: e.clientX, y: e.clientY }
    }));
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!mapState.isDragging || !mapState.lastMousePos) return;
    
    const dx = e.clientX - mapState.lastMousePos.x;
    const dy = e.clientY - mapState.lastMousePos.y;
    
    console.log('🗺️ Mouse move delta:', dx, dy, 'isDragging:', mapState.isDragging);
    
    // Convert pixel movement to lat/lng
    const scale = Math.pow(2, mapState.zoom);
    const dLng = -dx / scale * 360 / 256;
    const dLat = dy / scale * 360 / 256; // Simplified for small movements
    
    setMapState(prev => ({
      ...prev,
      centerLng: Math.max(-180, Math.min(180, prev.centerLng + dLng)),
      centerLat: Math.max(-85, Math.min(85, prev.centerLat + dLat)),
      lastMousePos: { x: e.clientX, y: e.clientY }
    }));
  }, [mapState.isDragging, mapState.lastMousePos, mapState.zoom]);

  const handleMouseUp = useCallback(() => {
    console.log('🗺️ Mouse up - ending drag');
    setMapState(prev => ({
      ...prev,
      isDragging: false,
      lastMousePos: null
    }));
  }, []);

  // Touch event handlers for mobile support
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      setMapState(prev => ({
        ...prev,
        isDragging: true,
        lastMousePos: { x: touch.clientX, y: touch.clientY }
      }));
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!mapState.isDragging || !mapState.lastMousePos || e.touches.length !== 1) return;
    
    e.preventDefault();
    const touch = e.touches[0];
    const dx = touch.clientX - mapState.lastMousePos.x;
    const dy = touch.clientY - mapState.lastMousePos.y;
    
    // Convert pixel movement to lat/lng
    const scale = Math.pow(2, mapState.zoom);
    const dLng = -dx / scale * 360 / 256;
    const dLat = dy / scale * 360 / 256;
    
    setMapState(prev => ({
      ...prev,
      centerLng: Math.max(-180, Math.min(180, prev.centerLng + dLng)),
      centerLat: Math.max(-85, Math.min(85, prev.centerLat + dLat)),
      lastMousePos: { x: touch.clientX, y: touch.clientY }
    }));
  }, [mapState.isDragging, mapState.lastMousePos, mapState.zoom]);

  const handleTouchEnd = useCallback(() => {
    setMapState(prev => ({
      ...prev,
      isDragging: false,
      lastMousePos: null
    }));
  }, []);

  // Zoom controls
  const handleZoom = useCallback((direction: 'in' | 'out') => {
    setMapState(prev => ({
      ...prev,
      zoom: Math.max(1, Math.min(18, prev.zoom + (direction === 'in' ? 1 : -1)))
    }));
  }, []);

  const handleReset = useCallback(() => {
    setMapState(prev => ({
      ...prev,
      zoom: 4,
      centerLat: 50,
      centerLng: 10
    }));
  }, []);

  if (isLoading) {
    return (
      <div className={`${className} flex items-center justify-center bg-gradient-to-br from-blue-100 to-indigo-100 rounded-lg`}>
        <div className="text-center">
          <Globe className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-2" />
          <p className="text-blue-700 font-medium">Loading interactive map...</p>
          <p className="text-blue-600 text-sm">Preparing landscape tiles</p>
          <div className="mt-2 text-xs text-gray-600">
            <div>Departure cities: {departureCities.length}</div>
            <div>Destinations: {destinations.length}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${className} relative bg-blue-100 rounded-lg overflow-hidden border border-blue-200 shadow-lg`}>
      {/* Map Canvas for Tiles */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full cursor-move touch-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onClick={(e) => {
          // Clear animated arcs when clicking on empty map space
          if (e.target === canvasRef.current && animatedArcs.length > 0) {
            setSelectedPoint(null);
            setAnimatedArcs([]);
            console.log('🗺️ Cleared journey animations - clicked on map');
          }
        }}
        onWheel={(e) => {
          e.preventDefault();
          const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;
          
          const delta = e.deltaY > 0 ? -1 : 1;
          const newZoom = Math.max(1, Math.min(10, mapState.zoom + delta));
          
          console.log('🗺️ Zoom:', mapState.zoom, '->', newZoom);
          
          setMapState(prev => ({
            ...prev,
            zoom: newZoom
          }));
        }}
        style={{ 
          cursor: mapState.isDragging ? 'grabbing' : 'grab',
          touchAction: 'none', // Prevent default touch behaviors like scrolling
          zIndex: 1,
          pointerEvents: 'auto'
        }}
      />

      {/* SVG Overlay for Markers and Connections */}
      <svg
        ref={svgRef}
        className="absolute inset-0 w-full h-full"
        style={{ zIndex: 10, pointerEvents: 'none' }}
        onMouseDown={(e) => e.stopPropagation()}
        onMouseMove={(e) => e.stopPropagation()}
        onMouseUp={(e) => e.stopPropagation()}
      >
        <defs>
          <linearGradient id="flightGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8"/>
            <stop offset="50%" stopColor="#8b5cf6" stopOpacity="0.9"/>
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.8"/>
          </linearGradient>
          
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>

        {/* Flight connections */}
        {connections.map((conn, index) => {
          const container = containerRef.current;
          if (!container) return null;
          
          const rect = container.getBoundingClientRect();
          const startPixel = lngLatToPixel(conn.coordinates.start.lng, conn.coordinates.start.lat, rect.width, rect.height);
          const endPixel = lngLatToPixel(conn.coordinates.end.lng, conn.coordinates.end.lat, rect.width, rect.height);
          
          // Create curved path
          const midX = (startPixel.x + endPixel.x) / 2;
          const midY = Math.min(startPixel.y, endPixel.y) - 30;
          const path = `M ${startPixel.x} ${startPixel.y} Q ${midX} ${midY} ${endPixel.x} ${endPixel.y}`;
          
          // Reduce prominence when a destination is selected
          const isDestinationSelected = selectedPoint !== null;
          
          return (
            <g key={`connection-${index}`} style={{ pointerEvents: 'none' }}>
              <path
                d={path}
                fill="none"
                stroke={isDestinationSelected ? "#94a3b8" : "url(#flightGradient)"}
                strokeWidth={isDestinationSelected ? "1" : "3"}
                opacity={isDestinationSelected ? "0.2" : "0.8"}
                filter={isDestinationSelected ? "" : "url(#glow)"}
              />
              {/* Add animated plane icon moving along path if animations enabled and no destination selected */}
              {showAnimations && !isDestinationSelected && (
                <circle
                  r="3"
                  fill="#ffffff"
                  stroke="#3b82f6"
                  strokeWidth="2"
                >
                  <animateMotion
                    dur="4s"
                    repeatCount="indefinite"
                    path={path}
                  />
                </circle>
              )}
            </g>
          );
        })}

        {/* Animated journey arcs when destination is selected */}
        {animatedArcs.map((arc, index) => {
          const container = containerRef.current;
          if (!container) return null;
          
          const rect = container.getBoundingClientRect();
          const startPixel = lngLatToPixel(
            arc.coordinates.start.lng,
            arc.coordinates.start.lat,
            rect.width,
            rect.height
          );
          const endPixel = lngLatToPixel(
            arc.coordinates.end.lng,
            arc.coordinates.end.lat,
            rect.width,
            rect.height
          );
          
          // Calculate curved path for dramatic arc
          const midX = (startPixel.x + endPixel.x) / 2;
          const midY = Math.min(startPixel.y, endPixel.y) - 60; // More dramatic curve
          const path = `M ${startPixel.x} ${startPixel.y} Q ${midX} ${midY} ${endPixel.x} ${endPixel.y}`;
          const pathId = `animated-path-${arc.from}-${arc.to}-${animationKey}`;
          
          return (
            <g key={`animated-arc-${index}-${animationKey}`}>
              {/* Glow effect trail */}
              <path
                d={path}
                fill="none"
                stroke="#ef4444"
                strokeWidth="8"
                opacity="0.2"
                filter="blur(4px)"
              >
                <animate
                  attributeName="opacity"
                  values="0.1;0.4;0.1"
                  dur="2s"
                  repeatCount="indefinite"
                />
              </path>
              
              {/* Main animated arc with pulsing dash effect */}
              <path
                d={path}
                fill="none"
                stroke="#ef4444"
                strokeWidth="4"
                opacity="0.9"
                filter="url(#glow)"
                strokeDasharray="15,10"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  values="0;-25;0"
                  dur="2s"
                  repeatCount="indefinite"
                />
              </path>
              
              {/* Animated airplane traveling along path */}
              <g filter="url(#glow)">
                <animateMotion 
                  dur="3s" 
                  repeatCount="indefinite" 
                  rotate="auto"
                  keyTimes="0;0.1;1"
                  keySplines="0.1 0 0.9 1;0.1 0 0.9 1"
                  calcMode="spline"
                  path={path}
                />
                {/* Airplane icon */}
                <polygon 
                  points="-8,-3 -3,-3 6,0 -3,3 -8,3 -5,0" 
                  fill="#fbbf24" 
                  stroke="#ffffff" 
                  strokeWidth="1"
                />
                <circle cx="0" cy="0" r="6" fill="#fbbf24" opacity="0.3" />
              </g>
            </g>
          );
        })}

        {/* Starting point markers */}
        {geocodedStartPoints.map((point, index) => {
          const container = containerRef.current;
          if (!container) return null;
          
          const rect = container.getBoundingClientRect();
          const pixel = lngLatToPixel(point.lng, point.lat, rect.width, rect.height);
          
          return (
            <g
              key={`start-${index}`}
              className="pointer-events-auto cursor-pointer"
              onClick={() => {
                console.log(`🗺️ Map: Clicked on ${point.name} (${point.type})`);
                setSelectedPoint(point);
                
                if (point.type === 'destination') {
                  // Create journey arcs from all departure cities to this destination
                  const journeyArcs = geocodedStartPoints.map(start => {
                    const arc = {
                      from: start.name,
                      to: point.name,
                      distance_km: GeocodingService.calculateDistance(start.lat, start.lng, point.lat, point.lng),
                      coordinates: {
                        start: { lat: start.lat, lng: start.lng },
                        end: { lat: point.lat, lng: point.lng }
                      }
                    };
                    console.log(`🗺️ Creating arc: ${start.name} -> ${point.name}`);
                    return arc;
                  });
                  
                  setAnimatedArcs(journeyArcs);
                  setAnimationKey(prev => prev + 1); // Force re-animation
                  console.log(`🗺️ Map: Created ${journeyArcs.length} journey arcs to ${point.name}`, journeyArcs);
                }
              }}
            >
              <circle
                cx={pixel.x}
                cy={pixel.y}
                r="8"
                fill="#10b981"
                stroke="#ffffff"
                strokeWidth="2"
                filter="url(#glow)"
              />
              <circle
                cx={pixel.x}
                cy={pixel.y}
                r="4"
                fill="#065f46"
              />
              <text
                x={pixel.x}
                y={pixel.y - 15}
                textAnchor="middle"
                className="text-xs font-semibold fill-green-800 pointer-events-none"
                style={{ filter: 'drop-shadow(1px 1px 1px rgba(255,255,255,0.8))' }}
              >
                {point.name}
              </text>
            </g>
          );
        })}

        {/* Destination markers */}
        {geocodedDestinations.map((point, index) => {
          const container = containerRef.current;
          if (!container) return null;
          
          const rect = container.getBoundingClientRect();
          const pixel = lngLatToPixel(point.lng, point.lat, rect.width, rect.height);
          const isSelected = selectedPoint?.name === point.name;
          
          return (
            <g
              key={`dest-${index}`}
              className="pointer-events-auto cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                console.log(`🗺️ Destination clicked: ${point.name}`);
                setSelectedPoint(point);
                
                // Notify parent component about destination selection
                if (onDestinationSelect) {
                  onDestinationSelect(point.name);
                  console.log(`🗺️ Calling onDestinationSelect with: ${point.name}`);
                } else {
                  console.warn('🗺️ onDestinationSelect prop not provided');
                }
                
                // Create animated arcs from all departure cities to this destination
                const arcsToDestination = geocodedStartPoints.map(startPoint => ({
                  from: startPoint.name,
                  to: point.name,
                  distance_km: GeocodingService.calculateDistance(
                    startPoint.lat, startPoint.lng,
                    point.lat, point.lng
                  ),
                  coordinates: {
                    start: { lat: startPoint.lat, lng: startPoint.lng },
                    end: { lat: point.lat, lng: point.lng }
                  }
                }));
                
                setAnimatedArcs(arcsToDestination);
                setAnimationKey(prev => prev + 1); // Trigger re-animation
                console.log(`🗺️ Created ${arcsToDestination.length} animated arcs to ${point.name}`);
              }}
            >
              <circle
                cx={pixel.x}
                cy={pixel.y}
                r={isSelected ? "8" : "6"}
                fill={isSelected ? "#ef4444" : "#3b82f6"}
                stroke="#ffffff"
                strokeWidth="2"
                filter="url(#glow)"
                className={isSelected ? "animate-pulse" : ""}
                style={{ pointerEvents: 'auto', cursor: 'pointer' }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  console.log(`🎯 Clicked on ${point.name} marker`);
                  if (onDestinationSelect) {
                    onDestinationSelect(point.name);
                  }
                  const arcsToDestination = geocodedStartPoints.map(startPoint => ({
                    from: startPoint.name,
                    to: point.name,
                    distance_km: GeocodingService.calculateDistance(
                      startPoint.lat, startPoint.lng,
                      point.lat, point.lng
                    ),
                    coordinates: {
                      start: { lat: startPoint.lat, lng: startPoint.lng },
                      end: { lat: point.lat, lng: point.lng }
                    }
                  }));
                  setAnimatedArcs(arcsToDestination);
                  setSelectedPoint(point);
                  setAnimationKey(prev => prev + 1); // Trigger re-animation
                  console.log(`🗺️ Created ${arcsToDestination.length} animated arcs to ${point.name}`);
                }}
              />
              <text
                x={pixel.x}
                y={pixel.y - 12}
                textAnchor="middle"
                className={`text-xs font-medium pointer-events-none ${
                  isSelected ? "fill-red-800 font-bold" : "fill-blue-800"
                }`}
                style={{ filter: 'drop-shadow(1px 1px 1px rgba(255,255,255,0.8))' }}
              >
                {point.name}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Map Controls */}
      <div className="absolute top-4 right-4 z-20 space-y-2">
        <div className="bg-white/90 backdrop-blur-sm rounded-lg p-2 shadow-sm">
          <div className="flex flex-col space-y-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleZoom('in')}
              className="w-8 h-8 p-0"
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleZoom('out')}
              className="w-8 h-8 p-0"
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleReset}
              className="w-8 h-8 p-0"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            {/* Debug: Force create test data and connections */}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                console.log('🗺️ Debug: Force creating test data with cities and connections');
                
                // Create test departure cities
                const testDepartures = [
                  { name: 'London', lat: 51.5074, lng: -0.1278, display_name: 'London, UK', type: 'start' as const },
                  { name: 'Edinburgh', lat: 55.9533, lng: -3.1883, display_name: 'Edinburgh, Scotland', type: 'start' as const }
                ];
                
                // Create test destinations
                const testDestinations = [
                  { name: 'Paris', lat: 48.8566, lng: 2.3522, display_name: 'Paris, France', type: 'destination' as const },
                  { name: 'Amsterdam', lat: 52.3676, lng: 4.9041, display_name: 'Amsterdam, Netherlands', type: 'destination' as const },
                  { name: 'Rome', lat: 41.9028, lng: 12.4964, display_name: 'Rome, Italy', type: 'destination' as const }
                ];
                
                setGeocodedStartPoints(testDepartures);
                setGeocodedDestinations(testDestinations);
                
                // Create connections from all departures to all destinations
                const testConnections = [];
                for (const start of testDepartures) {
                  for (const dest of testDestinations) {
                    testConnections.push({
                      from: start.name,
                      to: dest.name,
                      distance_km: GeocodingService.calculateDistance(start.lat, start.lng, dest.lat, dest.lng),
                      coordinates: {
                        start: { lat: start.lat, lng: start.lng },
                        end: { lat: dest.lat, lng: dest.lng }
                      }
                    });
                  }
                }
                
                setConnections(testConnections);
                setIsLoading(false);
                console.log(`🗺️ Debug: Created ${testDepartures.length} departures, ${testDestinations.length} destinations, ${testConnections.length} connections`);
              }}
              className="w-8 h-8 p-0 bg-orange-100 hover:bg-orange-200"
              title="Force test data"
            >
              <Plane className="w-3 h-3" />
            </Button>
          </div>
        </div>
        
        {/* Layer Selection */}
        <div className="bg-white/90 backdrop-blur-sm rounded-lg p-2 shadow-sm">
          <div className="flex flex-col space-y-1">
            <Button
              size="sm"
              variant={tileLayer === 'osm' ? 'default' : 'outline'}
              onClick={() => setTileLayer('osm')}
              className="text-xs px-2 py-1 h-auto"
            >
              Street
            </Button>
            <Button
              size="sm"
              variant={tileLayer === 'satellite' ? 'default' : 'outline'}
              onClick={() => setTileLayer('satellite')}
              className="text-xs px-2 py-1 h-auto"
            >
              Satellite
            </Button>
            <Button
              size="sm"
              variant={tileLayer === 'terrain' ? 'default' : 'outline'}
              onClick={() => setTileLayer('terrain')}
              className="text-xs px-2 py-1 h-auto"
            >
              Terrain
            </Button>
          </div>
        </div>
      </div>

      {/* Selected Point Info */}
      {selectedPoint && (
        <div className="absolute top-4 left-4 z-20 bg-white/95 backdrop-blur-sm rounded-lg p-4 shadow-lg max-w-xs">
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

      {/* Map Info */}
      <div className="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-lg px-3 py-2 shadow-sm">
        <div className="flex flex-col gap-1 text-xs">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Layers className="w-3 h-3" />
              <span className="capitalize">{tileLayer}</span>
            </div>
            <div>Zoom: {mapState.zoom}</div>
          </div>
          <div className="flex items-center gap-4">
            <div>{geocodedStartPoints.length} departures</div>
            <div>{geocodedDestinations.length} destinations</div>
            <div className={connections.length > 0 ? "text-green-600 font-semibold" : "text-red-600 font-semibold"}>
              {connections.length} connections
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Legend */}
      <div className="absolute bottom-4 right-4 bg-white/95 backdrop-blur-md rounded-xl p-4 shadow-lg border border-white/20">
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">Map Key</h4>
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <div className="w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-white shadow-sm"></div>
              <span className="text-sm font-medium text-gray-700">Departure Cities</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-3.5 h-3.5 bg-blue-500 rounded-full border-2 border-white shadow-sm"></div>
              <span className="text-sm font-medium text-gray-700">Available Destinations</span>
            </div>
            {selectedPoint && animatedArcs.length > 0 && (
              <div className="flex items-center gap-3 pt-1 border-t border-gray-200">
                <div className="w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white shadow-sm animate-pulse"></div>
                <span className="text-sm font-medium text-red-600">Active Flight Paths</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Enhanced Journey Controls */}
      {selectedPoint && animatedArcs.length > 0 && (
        <div className="absolute top-4 left-4 z-20 bg-white/95 backdrop-blur-md rounded-xl p-5 shadow-xl border border-white/20 max-w-sm">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <h4 className="font-bold text-gray-800 text-lg">Journey to {selectedPoint.name}</h4>
              </div>
              <p className="text-sm text-gray-600 mb-3 font-medium">{animatedArcs.length} departure cities</p>
              
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-4 h-4 flex items-center justify-center bg-blue-100 rounded-full">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                  </div>
                  <span>Animated flight paths shown</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <div className="w-4 h-4 flex items-center justify-center bg-green-100 rounded-full">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  </div>
                  <span>Click another city to change routes</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedPoint(null);
                setAnimatedArcs([]);
                console.log('🗺️ Cleared journey animations');
              }}
              className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full p-1 transition-colors ml-2"
              title="Close journey view"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div ref={containerRef} className="absolute inset-0" />
    </div>
  );
}