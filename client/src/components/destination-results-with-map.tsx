import { useState, Suspense, lazy } from 'react';
import { MapDestinationAdapter } from './map-destination-adapter';
import { DestinationCard } from './destination-card';
import { Button } from '@/components/ui/button';
import { Map, List, Globe, Filter } from 'lucide-react';
import { MapLoadingSkeleton } from './map-loading-skeleton';
import { NoOverlapHandler } from './NoOverlapHandler';

// Lazy load map components
const InteractiveMercatorMap = lazy(() => 
  import('./interactive-mercator-map').then(module => ({ default: module.InteractiveMercatorMap }))
);
const MercatorMapVisual = lazy(() => 
  import('./mercator-map-visual').then(module => ({ default: module.MercatorMapVisual }))
);

interface DestinationResultsWithMapProps {
  destinations: any[];
  departureCities: any[];
  searchSummary?: {
    totalResults: number;
    departureDate: string;
    returnDate?: string;
    travelers: number;
  };
  onDestinationSelect?: (destination: any) => void;
  onRetrySearch?: (newDepartureCities: any[], departureDate: string, returnDate?: string) => void;
  className?: string;
}

export function DestinationResultsWithMap({
  destinations,
  departureCities,
  searchSummary,
  onDestinationSelect,
  onRetrySearch,
  className = ""
}: DestinationResultsWithMapProps) {
  const [viewMode, setViewMode] = useState<'list' | 'map' | 'split'>('split');
  const [selectedDestination, setSelectedDestination] = useState<any>(null);
  const [hoveredDestination, setHoveredDestination] = useState<any>(null);

  const handleDestinationClick = (destination: any) => {
    setSelectedDestination(destination);
    onDestinationSelect?.(destination);
  };

  const handleDestinationHover = (destination: any) => {
    setHoveredDestination(destination);
  };

  return (
    <div className={`w-full ${className}`}>
      {/* Search Summary */}
      {searchSummary && (
        <div className="mb-6 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg p-6 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold mb-2">Search Results</h2>
              <div className="flex flex-wrap gap-4 text-sm opacity-90">
                <span className="flex items-center gap-1">
                  <Globe className="w-4 h-4" />
                  {searchSummary.totalResults} destinations found
                </span>
                <span>From {departureCities.length} cities</span>
                <span>{searchSummary.departureDate}</span>
                {searchSummary.returnDate && <span>to {searchSummary.returnDate}</span>}
                <span>{searchSummary.travelers} traveler{searchSummary.travelers !== 1 ? 's' : ''}</span>
              </div>
            </div>

            {/* View Mode Toggle */}
            <div className="flex bg-white/20 rounded-lg p-1">
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('list')}
                className={`${viewMode === 'list' ? 'bg-white text-blue-600' : 'text-white hover:bg-white/20'}`}
              >
                <List className="w-4 h-4 mr-1" />
                List
              </Button>
              <Button
                variant={viewMode === 'split' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('split')}
                className={`${viewMode === 'split' ? 'bg-white text-blue-600' : 'text-white hover:bg-white/20'}`}
              >
                <Filter className="w-4 h-4 mr-1" />
                Split
              </Button>
              <Button
                variant={viewMode === 'map' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('map')}
                className={`${viewMode === 'map' ? 'bg-white text-blue-600' : 'text-white hover:bg-white/20'}`}
              >
                <Map className="w-4 h-4 mr-1" />
                Map
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* No Overlap Handler - shown when no destinations found */}
      {destinations.length === 0 && onRetrySearch && searchSummary && (
        <NoOverlapHandler
          departureCities={departureCities}
          departureDate={searchSummary.departureDate}
          returnDate={searchSummary.returnDate}
          onRetrySearch={onRetrySearch}
        />
      )}

      {/* Content based on view mode */}
      {destinations.length > 0 && viewMode === 'list' && (
        <div className="space-y-4">
          <h3 className="text-xl font-semibold mb-4">Available Destinations</h3>
          {destinations.map((destination, index) => (
            <DestinationCard
              key={index}
              destination={destination}
              onSelect={() => handleDestinationClick(destination)}
              isHighlighted={hoveredDestination?.city?.name === destination.city?.name}
              className="cursor-pointer hover:shadow-lg transition-shadow"
            />
          ))}
        </div>
      )}

      {destinations.length > 0 && viewMode === 'map' && (
        <div className="space-y-4">
          <h3 className="text-xl font-semibold mb-4">Interactive Destination Map</h3>
          <Suspense fallback={<MapLoadingSkeleton className="w-full h-[700px]" />}>
            <MapDestinationAdapter
              departureCities={departureCities}
              destinations={destinations}
              onDestinationClick={handleDestinationClick}
              onDestinationHover={handleDestinationHover}
              className="w-full h-[700px]"
            />
          </Suspense>
        </div>
      )}

      {destinations.length > 0 && viewMode === 'split' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Map Column */}
          <div className="space-y-4">
            <h3 className="text-xl font-semibold">Interactive Map</h3>
            <MapDestinationAdapter
              departureCities={departureCities}
              destinations={destinations}
              onDestinationClick={handleDestinationClick}
              onDestinationHover={handleDestinationHover}
              className="w-full h-[600px]"
            />
          </div>

          {/* List Column */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-semibold">Destinations</h3>
              <span className="text-sm text-gray-500">{destinations.length} results</span>
            </div>

            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2">
              {destinations.map((destination, index) => (
                <DestinationCard
                  key={index}
                  destination={destination}
                  onSelect={() => handleDestinationClick(destination)}
                  isHighlighted={hoveredDestination?.city?.name === destination.city?.name}
                  className="cursor-pointer hover:shadow-md transition-all duration-200 scale-95"
                  compact={true}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Selected Destination Detail Modal */}
      {selectedDestination && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-2xl font-bold">{selectedDestination.city?.name}</h2>
                  <p className="text-gray-600">{selectedDestination.city?.country}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedDestination(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ×
                </Button>
              </div>

              {/* Detailed destination information */}
              <div className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-3">Flight Options</h3>
                  <div className="space-y-3">
                    {selectedDestination.flights?.map((flight: any, index: number) => (
                      <div key={index} className="p-4 border rounded-lg">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">From {flight.from}</p>
                            <p className="text-sm text-gray-600">{flight.duration}</p>
                            {flight.airline && (
                              <p className="text-sm text-gray-500">{flight.airline}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-lg font-bold text-blue-600">
                              {flight.currency || '$'}{flight.price}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4 border-t">
                  <Button 
                    className="flex-1"
                    onClick={() => {
                      // Handle booking action
                      onDestinationSelect?.(selectedDestination);
                    }}
                  >
                    View Details
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => setSelectedDestination(null)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}