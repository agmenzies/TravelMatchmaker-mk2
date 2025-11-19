
import React from 'react';
import { Globe } from 'lucide-react';

interface MapLoadingSkeletonProps {
  className?: string;
}

export function MapLoadingSkeleton({ className = "w-full h-[500px]" }: MapLoadingSkeletonProps) {
  return (
    <div className={`${className} flex items-center justify-center bg-gradient-to-br from-blue-100 to-indigo-100 rounded-lg animate-pulse`}>
      <div className="text-center">
        <Globe className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
        <div className="space-y-2">
          <div className="h-4 bg-blue-200 rounded w-48 mx-auto"></div>
          <div className="h-3 bg-blue-150 rounded w-32 mx-auto"></div>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-2 max-w-xs mx-auto">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="h-16 bg-blue-200 rounded animate-pulse" style={{ animationDelay: `${i * 100}ms` }}></div>
          ))}
        </div>
      </div>
    </div>
  );
}
