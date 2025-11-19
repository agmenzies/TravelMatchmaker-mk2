import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Zap, Database, Clock } from "lucide-react";

interface EnhancedSearchLoadingProps {
  isLoading: boolean;
  cacheStats?: {
    flights: { count: number; size: number };
    hotels: { count: number; size: number };
    locations: { count: number; size: number };
  };
}

export function EnhancedSearchLoading({ isLoading, cacheStats }: EnhancedSearchLoadingProps) {
  if (!isLoading && !cacheStats) return null;

  return (
    <Card className="w-full max-w-2xl mx-auto mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-yellow-500" />
          Enhanced Amadeus Search
        </CardTitle>
        <CardDescription>
          Real-time flight and hotel data with intelligent caching
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500 mr-3" />
            <div className="text-center">
              <p className="text-lg font-medium">Searching destinations...</p>
              <p className="text-sm text-gray-600 mt-1">
                Using live Amadeus API data for the most accurate results
              </p>
            </div>
          </div>
        ) : (
          cacheStats && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-3">
                <Database className="w-4 h-4 text-green-500" />
                <span className="font-medium">Cache Statistics</span>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-blue-800">Flights</span>
                    <Badge variant="outline" className="text-blue-600">
                      {cacheStats.flights.count}
                    </Badge>
                  </div>
                  <p className="text-xs text-blue-600 mt-1">
                    {(cacheStats.flights.size / 1024).toFixed(1)} KB cached
                  </p>
                </div>
                
                <div className="bg-green-50 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-green-800">Hotels</span>
                    <Badge variant="outline" className="text-green-600">
                      {cacheStats.hotels.count}
                    </Badge>
                  </div>
                  <p className="text-xs text-green-600 mt-1">
                    {(cacheStats.hotels.size / 1024).toFixed(1)} KB cached
                  </p>
                </div>
                
                <div className="bg-purple-50 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-purple-800">Locations</span>
                    <Badge variant="outline" className="text-purple-600">
                      {cacheStats.locations.count}
                    </Badge>
                  </div>
                  <p className="text-xs text-purple-600 mt-1">
                    {(cacheStats.locations.size / 1024).toFixed(1)} KB cached
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 text-sm text-gray-600 mt-4">
                <Clock className="w-4 h-4" />
                <span>Cache reduces API calls and improves response times</span>
              </div>
            </div>
          )
        )}
      </CardContent>
    </Card>
  );
}

export default EnhancedSearchLoading;