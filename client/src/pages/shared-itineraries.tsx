import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TravelHeader } from "@/components/travel-header";
import { LoadingState } from "@/components/loading-state";
import { Users, Calendar, Share2, Eye, MapPin, History, ChevronDown, X, Archive } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function SharedItineraries() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'active' | 'past'>('active');

  // Fetch user's collaborative trips
  const { data: userTrips, isLoading, error } = useQuery({
    queryKey: ['/api/user/collaborative-trips'],
    retry: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (renamed from cacheTime in v5)
    meta: {
      onError: (error: any) => {
        console.error('Failed to fetch user trips:', error);
      }
    }
  });

  // Cancel trip mutation
  const cancelTripMutation = useMutation({
    mutationFn: async (tripId: number) => {
      return apiRequest(`/api/collaborative-trips/${tripId}/cancel`, {
        method: 'PATCH'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/collaborative-trips'] });
      toast({
        title: "Trip Canceled",
        description: "The shared trip has been successfully canceled",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Cancel Failed",
        description: error.message || "Unable to cancel the trip",
        variant: "destructive",
      });
    }
  });

  const handleCopyShareLink = (shareCode: string) => {
    const shareUrl = `${window.location.origin}/shared-trip/${shareCode}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      toast({
        title: "Link Copied!",
        description: "Share link has been copied to clipboard",
      });
    }).catch(() => {
      toast({
        title: "Copy Failed",
        description: "Unable to copy link to clipboard",
        variant: "destructive",
      });
    });
  };

  const handleCancelTrip = (trip: any) => {
    if (window.confirm('Are you sure you want to cancel this shared trip? This action cannot be undone.')) {
      cancelTripMutation.mutate(trip.id);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <TravelHeader />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Loading your shared trips...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <TravelHeader />

      {/* Shared Trips Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Travel Management</h1>
          <p className="text-gray-600">
            Manage your collaborative trips and travel history
          </p>
        </div>

        {/* Navigation with Submenu */}
        <div className="mb-6">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <div className="flex items-center gap-4">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Shared Trips
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuItem>
                    <Users className="h-4 w-4 mr-2" />
                    <span className="font-medium">Shared Trips</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/search-history')}>
                    <History className="h-4 w-4 mr-2" />
                    <span>Search History</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              
              <div className="text-sm text-gray-600">
                Your collaborative travel plans and shared itineraries
              </div>
            </div>
          </div>
        </div>

        {/* Tabs for Active/Past Trips */}
        <div className="mb-6">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setActiveTab('active')}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'active'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Active Trips
            </button>
            <button
              onClick={() => setActiveTab('past')}
              className={`ml-6 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                activeTab === 'past'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Past Trips
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-6">
          {error && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="p-6">
                <div className="text-red-800">
                  <h3 className="font-semibold mb-2">Unable to load shared trips</h3>
                  <p className="text-sm">
                    {error instanceof Error ? error.message : 'An error occurred while loading your trips'}
                  </p>
                  <Button 
                    variant="outline" 
                    className="mt-4" 
                    onClick={() => window.location.reload()}
                  >
                    Try Again
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {!userTrips || (Array.isArray(userTrips) && userTrips.length === 0) ? (
            <Card className="text-center py-12">
              <CardContent>
                <div className="max-w-md mx-auto">
                  <MapPin className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    No Shared Itineraries Yet
                  </h3>
                  <p className="text-gray-600 mb-6">
                    You haven't created or joined any collaborative trips yet. Start planning your next adventure!
                  </p>
                  <Button onClick={() => navigate('/')} className="bg-blue-600 hover:bg-blue-700">
                    Start Planning
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {Array.isArray(userTrips) && userTrips
                .filter((trip: any) => {
                  // Filter trips based on active tab and departure date
                  const searchData = typeof trip.searchData === 'string' ? 
                    JSON.parse(trip.searchData) : trip.searchData;
                  const departureDate = searchData?.departureDate;
                  const isPastTrip = departureDate && new Date(departureDate) < new Date();
                  const isCancelled = trip.status === 'cancelled';
                  
                  if (activeTab === 'past') {
                    return isPastTrip || isCancelled;
                  } else {
                    return !isPastTrip && !isCancelled;
                  }
                })
                .map((trip: any) => {
                // Parse destinations from search results
                let searchResults = null;
                let departureCities = [];
                let destinationCount = 0;

                try {
                  // Try to parse searchResults first
                  if (trip.searchResults) {
                    if (typeof trip.searchResults === 'string') {
                      searchResults = JSON.parse(trip.searchResults);
                    } else {
                      searchResults = trip.searchResults;
                    }
                    departureCities = searchResults?.departureCities || [];
                    destinationCount = searchResults?.destinations?.length || 0;
                  }

                  // If no departure cities in searchResults, try searchData
                  if (departureCities.length === 0 && trip.searchData) {
                    let searchData = null;
                    if (typeof trip.searchData === 'string') {
                      searchData = JSON.parse(trip.searchData);
                    } else {
                      searchData = trip.searchData;
                    }
                    if (searchData?.departureCities) {
                      departureCities = searchData.departureCities.map((cityData: any) => 
                        typeof cityData === 'string' ? cityData : cityData.city
                      );
                    }
                  }
                } catch (e) {
                  console.error('Error parsing trip data:', e);
                }
                
                // Create display-friendly departure cities list
                const departureCitiesDisplay = departureCities.map((city: any) => {
                  try {
                    // Ensure city is a string before splitting
                    const cityString = typeof city === 'string' ? city : (city?.city || city?.name || String(city));
                    if (!cityString || cityString === 'null' || cityString === 'undefined') {
                      return null;
                    }
                    // Extract city name from formats like "London, UK (LHR, LGW)"
                    const cityName = cityString.split(',')[0].trim();
                    return cityName;
                  } catch (e) {
                    console.error('Error processing city:', city, e);
                    return null;
                  }
                }).filter(Boolean).join(', ');
                
                return (
                  <Card key={trip.id} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg font-semibold text-gray-900 mb-1">
                            Trip from {departureCitiesDisplay || 'Multiple Cities'}
                          </CardTitle>
                          <p className="text-sm text-gray-600 line-clamp-2">
                            {departureCitiesDisplay ? `From: ${departureCitiesDisplay}` : 'Starting cities not specified'} • {destinationCount} destinations • {trip.memberCount || 0} participants
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            Created {new Date(trip.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge 
                          variant={trip.status === 'cancelled' ? 'destructive' :
                                 trip.status === 'voting_closed' ? 'secondary' : 
                                 trip.status === 'destination_selected' ? 'default' : 'outline'}
                          className="ml-2"
                        >
                          {trip.status === 'cancelled' ? 'Cancelled' :
                           trip.status === 'voting_closed' ? 'Voting Closed' :
                           trip.status === 'destination_selected' ? 'Selected' :
                           trip.status === 'active' ? 'Active' : trip.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {/* Trip Stats */}
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            {trip.memberCount || 0} members
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            {trip.voteCount || 0} votes
                          </span>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 flex-wrap">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => handleCopyShareLink(trip.shareCode)}
                          >
                            <Share2 className="h-4 w-4 mr-1" />
                            Copy Link
                          </Button>
                          <Button
                            onClick={() => {
                              // Store referrer for smart routing
                              localStorage.setItem('highflyve_referrer', '/shared-itineraries');
                              navigate(`/shared-trip/${trip.shareCode}`);
                            }}
                            variant="outline"
                            size="sm"
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                          {/* Cancel button for active trips only */}
                          {activeTab === 'active' && trip.status !== 'cancelled' && (
                            <Button
                              onClick={() => handleCancelTrip(trip)}
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-700 hover:border-red-300"
                              disabled={cancelTripMutation.isPending}
                            >
                              <X className="h-4 w-4 mr-1" />
                              {cancelTripMutation.isPending ? 'Canceling...' : 'Cancel'}
                            </Button>
                          )}
                          {/* Archive icon for past trips */}
                          {activeTab === 'past' && (
                            <div className="flex items-center text-gray-400">
                              <Archive className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}