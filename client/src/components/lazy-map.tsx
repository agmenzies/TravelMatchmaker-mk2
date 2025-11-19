import { Suspense, lazy } from "react";
import { Skeleton } from "@/components/ui/skeleton";

// Lazy load the map component to improve initial page load
const InteractiveMercatorMapComponent = lazy(() => 
  import("./interactive-mercator-map").then(module => ({ default: module.InteractiveMercatorMap }))
);

interface LazyMapProps {
  destinations: any[];
  departureCities: any[];
  className?: string;
  showAnimations?: boolean;
  onDestinationSelect?: (destinationName: string) => void;
}

export function LazyMap({ 
  destinations, 
  departureCities, 
  className, 
  showAnimations = true, 
  onDestinationSelect 
}: LazyMapProps) {
  return (
    <Suspense 
      fallback={
        <div className={`bg-gray-100 dark:bg-gray-800 rounded-lg ${className || 'h-64'}`}>
          <div className="flex flex-col items-center justify-center h-full space-y-4 p-6">
            <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
            <div className="space-y-2 text-center">
              <Skeleton className="h-4 w-32 mx-auto" />
              <Skeleton className="h-3 w-48 mx-auto" />
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Loading interactive map...
            </p>
          </div>
        </div>
      }
    >
      <InteractiveMercatorMapComponent 
        destinations={destinations}
        departureCities={departureCities}
        className={className}
        showAnimations={showAnimations}
        onDestinationSelect={onDestinationSelect}
      />
    </Suspense>
  );
}