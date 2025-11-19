
import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SimpleDestinationVoting } from "@/components/simple-destination-voting";
import { VotingSummary } from "@/components/voting-summary";
import { FlightBookingAnalytics } from "@/components/flight-booking-analytics";
import { DestinationCard } from "@/components/destination-card";
import { BackgroundSlideshow } from "@/components/background-slideshow";
import { ExpandableTripDetails } from "@/components/expandable-trip-details";
import { ExpandableFlightOptions } from "@/components/expandable-flight-options";
import { SharedTripErrorBoundary } from "@/components/shared-trip-error-boundary";
import { Users, ArrowLeft, Vote, BarChart3, Plane, MapPin } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function SharedTrip() {
  const [, navigate] = useLocation();
  const params = useParams();
  const [shareCode, setShareCode] = useState("");
  const [voterName, setVoterName] = useState("");
  const [voterEmail, setVoterEmail] = useState("");
  const [isJoined, setIsJoined] = useState(false);
  const [userStartingPoint, setUserStartingPoint] = useState("");
  const [activeTab, setActiveTab] = useState<"destinations" | "voting" | "analytics">("destinations");
  const { toast } = useToast();

  // Extract share code from URL path
  useEffect(() => {
    const currentPath = window.location.pathname;
    console.log("Current path:", currentPath);
    console.log("URL params:", params);

    // Extract share code from various URL formats
    let extractedCode = "";

    // Try different URL patterns
    if (currentPath.includes("/shared/trip-")) {
      // Extract the full share code including "trip-" prefix
      const parts = currentPath.split("/shared/");
      if (parts.length > 1) {
        extractedCode = parts[1].split('?')[0].split('/')[0];
      }
    } else if (currentPath.includes("/shared-trip/")) {
      extractedCode = currentPath.split("/shared-trip/")[1];
    } else if (params.shareCode) {
      extractedCode = params.shareCode;
    }

    // Remove any trailing slashes or query parameters
    extractedCode = extractedCode.split('?')[0].split('/')[0];

    console.log("Extracted share code:", extractedCode);

    if (extractedCode && extractedCode !== shareCode) {
      setShareCode(extractedCode);
    }
  }, [params, shareCode]);

  // Fetch user authentication data
  const { data: currentUser } = useQuery({
    queryKey: ['/api/auth/user'],
    retry: false,
  });

  // Auto-populate OAuth user details and handle authentication
  useEffect(() => {
    if (currentUser && !isJoined) {
      setVoterName(currentUser.name || "");
      setVoterEmail(currentUser.email || "");
      setUserStartingPoint(currentUser.preferredStartingPoint || "");
      // Auto-join if user is authenticated
      setIsJoined(true);
      localStorage.setItem('collaborativeTripVoter', JSON.stringify({
        name: currentUser.name || "",
        email: currentUser.email || "",
        startingPoint: currentUser.preferredStartingPoint || "",
        joinedAt: new Date().toISOString(),
      }));
    }
  }, [currentUser, isJoined]);

  // Fetch collaborative travel plan data
  const { data: collaborativePlan, isLoading: planLoading, error } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}`],
    enabled: !!shareCode,
    retry: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
    refetchOnWindowFocus: false,
    onError: (error) => {
      console.error('Failed to fetch collaborative plan:', error);
    },
    onSuccess: (data) => {
      console.log('Collaborative plan fetched successfully:', data);
    }
  });

  // Show loading state if we're still fetching the plan
  if (planLoading && shareCode) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading collaborative trip...</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  console.log("Collaborative plan data:", collaborativePlan);
  console.log("Loading:", planLoading);
  console.log("Error:", error);
  console.log("Share code:", shareCode);

  // Get destinations from localStorage if available or from plan data
  const [destinations, setDestinations] = useState<any[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    // First try to get from collaborativePlan
    if (collaborativePlan?.searchResults) {
      try {
        let searchResults = collaborativePlan.searchResults;
        
        // If searchResults is a string, try to parse it
        if (typeof searchResults === 'string') {
          searchResults = JSON.parse(searchResults);
        }
        
        if (searchResults?.destinations && Array.isArray(searchResults.destinations)) {
          setDestinations(searchResults.destinations);
        } else if (searchResults?.selectedDestination) {
          // If only selectedDestination is available, use it
          setDestinations([searchResults.selectedDestination]);
        } else {
          console.warn('No destinations found in search results:', searchResults);
          setDestinations([]);
        }
      } catch (e) {
        console.error('Error parsing search results:', e);
        setDestinations([]);
      }
    } else {
      // Fallback to localStorage
      const storedResults = localStorage.getItem('searchResults');
      if (storedResults) {
        try {
          const parsed = JSON.parse(storedResults);
          setDestinations(parsed.destinations || []);
        } catch (e) {
          console.error('Error parsing stored results:', e);
        }
      }
    }
  }, [collaborativePlan]);

  // Auto-search for destinations if they're missing but we have search data
  useEffect(() => {
    if (collaborativePlan && 
        collaborativePlan.searchData &&
        !searchLoading &&
        destinations.length === 0) {

      // Parse searchData if it's a string
      let searchData = collaborativePlan.searchData;
      if (typeof searchData === 'string') {
        try {
          searchData = JSON.parse(searchData);
        } catch (e) {
          console.error('Error parsing search data:', e);
          return;
        }
      }

      const searchForDestinations = async () => {
        setSearchLoading(true);
        try {
          const searchParams = new URLSearchParams({
            departureCities: JSON.stringify(searchData?.departureCities || []),
            departureDate: searchData?.departureDate || '',
            returnDate: searchData?.returnDate || '',
            hotelBrands: JSON.stringify(searchData?.hotelBrands || []),
            adults: '1',
            children: '0'
          });

          const response = await fetch(`/api/destinations?${searchParams}`);
          if (response.ok) {
            const searchResults = await response.json();
            setDestinations(searchResults.destinations || []);

            // Update the collaborative plan with search results
            try {
              await apiRequest('PUT', `/api/collaborative-trips/${shareCode}/search-results`, {
                searchResults
              });
            } catch (updateError) {
              console.log('Could not update search results:', updateError);
            }
          }
        } catch (error) {
          console.error('Failed to search for destinations:', error);
        } finally {
          setSearchLoading(false);
        }
      };

      searchForDestinations();
    }
  }, [collaborativePlan, destinations.length, searchLoading, shareCode]);

  const handleJoinTrip = async () => {
    if (!voterName.trim() || !voterEmail.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter your name and email to join the trip",
        variant: "destructive",
      });
      return;
    }

    // Save starting point to user profile if authenticated
    if (currentUser && userStartingPoint.trim()) {
      try {
        await apiRequest('PUT', `/api/user-preferences/${currentUser.id}`, {
          preferredStartingPoint: userStartingPoint.trim()
        });
      } catch (error) {
        console.error('Failed to save starting point to user profile:', error);
      }
    }

    setIsJoined(true);
    localStorage.setItem('collaborativeTripVoter', JSON.stringify({
      name: voterName,
      email: voterEmail,
      startingPoint: userStartingPoint,
      joinedAt: new Date().toISOString(),
    }));

    toast({
      title: "Joined Trip!",
      description: "You can now vote on destinations and track bookings",
    });
  };

  // Remove duplicate loading state since we handle it above

  // Error state - only show if we have a legitimate error
  if (error && shareCode) {
    console.error('Shared trip error:', error);
    console.log('Share code:', shareCode);
    console.log('Plan loading:', planLoading);
    console.log('Collaborative plan:', collaborativePlan);
    
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="text-red-600">Trip Not Found</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-gray-600">
                No collaborative trip found with code: <code className="bg-gray-100 px-2 py-1 rounded">{shareCode}</code>
              </p>
              <div className="bg-blue-50 p-3 rounded-lg text-sm text-blue-800">
                <p className="font-medium">Common reasons:</p>
                <ul className="mt-1 space-y-1 text-left">
                  <li>• Share code may have expired</li>
                  <li>• Check the URL for typos</li>
                  <li>• Trip may have been deleted</li>
                </ul>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => navigate('/')} variant="outline" className="flex-1">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Home
                </Button>
                <Button onClick={() => window.location.reload()} variant="default" className="flex-1">
                  Try Again
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Join trip form (only for unauthenticated users who have a valid plan)
  if (!isJoined && !currentUser && collaborativePlan) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl font-bold text-blue-900">
                Join Trip
              </CardTitle>
              <p className="text-gray-600 mt-2">
                {collaborativePlan?.title || "Collaborative Trip"}
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="voterName">Your Name</Label>
                <Input
                  id="voterName"
                  value={voterName}
                  onChange={(e) => setVoterName(e.target.value)}
                  placeholder="Enter your name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="voterEmail">Your Email</Label>
                <Input
                  id="voterEmail"
                  type="email"
                  value={voterEmail}
                  onChange={(e) => setVoterEmail(e.target.value)}
                  placeholder="Enter your email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="userStartingPoint">Your Preferred Departure City (Optional)</Label>
                <Input
                  id="userStartingPoint"
                  value={userStartingPoint}
                  onChange={(e) => setUserStartingPoint(e.target.value)}
                  placeholder="e.g., London, New York, Paris"
                />
              </div>
              <Button onClick={handleJoinTrip} className="w-full">
                <Users className="h-4 w-4 mr-2" />
                Join Trip
              </Button>
              <Button onClick={() => navigate('/')} variant="outline" className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Main trip interface - only show if we have a valid plan or are still loading
  if (!collaborativePlan && shareCode && !planLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="text-red-600">Trip Not Found</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-gray-600">
                No collaborative trip found with code: <code className="bg-gray-100 px-2 py-1 rounded">{shareCode}</code>
              </p>
              <div className="bg-blue-50 p-3 rounded-lg text-sm text-blue-800">
                <p className="font-medium">Common reasons:</p>
                <ul className="mt-1 space-y-1 text-left">
                  <li>• Share code may have expired</li>
                  <li>• Check the URL for typos</li>
                  <li>• Trip may have been deleted</li>
                </ul>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => navigate('/')} variant="outline" className="flex-1">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Home
                </Button>
                <Button onClick={() => window.location.reload()} variant="default" className="flex-1">
                  Try Again
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Don't render anything if no plan and no shareCode
  if (!collaborativePlan && !shareCode) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <p className="text-gray-600">No trip information available</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <SharedTripErrorBoundary>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen py-8">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              {collaborativePlan?.title || "Collaborative Trip Planning"}
            </h1>
            <p className="text-gray-600 text-lg mb-4">
              {collaborativePlan?.description || "Vote on destinations and plan your trip together"}
            </p>

            {/* Travel Information */}
            {collaborativePlan?.searchData && (
              <Card className="bg-white/95 backdrop-blur-sm border-2 border-blue-200 shadow-lg max-w-4xl mx-auto">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 justify-center text-blue-800">
                    <Plane className="h-5 w-5" />
                    Trip Details
                  </CardTitle>
                  <p className="text-center text-blue-700 font-medium">
                    Organized by {collaborativePlan.initiatorName} ({collaborativePlan.initiatorEmail})
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Departure Cities */}
                    <div className="text-center">
                      <h4 className="font-semibold text-gray-700 mb-3 flex items-center justify-center gap-2">
                        <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                        Starting Points
                      </h4>
                      <div className="space-y-2">
                        {(() => {
                          try {
                            let searchData = collaborativePlan?.searchData;
                            if (typeof searchData === 'string') {
                              searchData = JSON.parse(searchData);
                            }
                            return searchData?.departureCities?.map((city: any, index: number) => (
                              <div key={index} className="bg-blue-50 px-4 py-2 rounded-lg border border-blue-200">
                                <div className="font-medium text-blue-900">
                                  {typeof city.city === 'string' ? city.city : city.city?.name || city.name}
                                </div>
                                <div className="text-sm text-blue-700">
                                  {city.country || city.city?.country || 'International'}
                                </div>
                              </div>
                            )) || [];
                          } catch (e) {
                            console.error('Error parsing departure cities:', e);
                            return [];
                          }
                        })()}
                      </div>
                    </div>

                    {/* Travel Dates */}
                    <div className="text-center">
                      <h4 className="font-semibold text-gray-700 mb-3 flex items-center justify-center gap-2">
                        <div className="w-3 h-3 bg-green-600 rounded-full"></div>
                        Travel Dates
                      </h4>
                      <div className="bg-green-50 px-4 py-3 rounded-lg border border-green-200">
                        <div className="font-medium text-green-900 text-lg">
                          {(() => {
                            try {
                              let searchData = collaborativePlan?.searchData;
                              if (typeof searchData === 'string') {
                                searchData = JSON.parse(searchData);
                              }
                              return searchData?.departureDate ? 
                                new Date(searchData.departureDate).toLocaleDateString('en-US', {
                                  weekday: 'long',
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric'
                                }) : 
                                'Date to be confirmed';
                            } catch (e) {
                              console.error('Error parsing departure date:', e);
                              return 'Date to be confirmed';
                            }
                          })()}
                        </div>
                        {(() => {
                          try {
                            let searchData = collaborativePlan?.searchData;
                            if (typeof searchData === 'string') {
                              searchData = JSON.parse(searchData);
                            }
                            return searchData?.returnDate && (
                              <div className="text-sm text-green-700 mt-1">
                                Return: {new Date(searchData.returnDate).toLocaleDateString('en-US', {
                                  weekday: 'long',
                                  year: 'numeric',
                                  month: 'long',
                                  day: 'numeric'
                                })}
                              </div>
                            );
                          } catch (e) {
                            console.error('Error parsing return date:', e);
                            return null;
                          }
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Additional Trip Info */}
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div className="flex items-center justify-center gap-2 text-purple-700">
                        <Users className="h-4 w-4" />
                        <span>{destinations.length} destination options</span>
                      </div>
                      <div className="flex items-center justify-center gap-2 text-orange-700">
                        <Vote className="h-4 w-4" />
                        <span>Voting in progress</span>
                      </div>
                      <div className="flex items-center justify-center gap-2 text-gray-700">
                        <span>Share code: {shareCode}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Tab Navigation */}
            <div className="flex space-x-1 mb-6 mt-6">
              <Button
                variant={activeTab === "destinations" ? "default" : "outline"}
                onClick={() => setActiveTab("destinations")}
                className="flex-1"
              >
                <Vote className="h-4 w-4 mr-2" />
                Destinations & Voting
              </Button>
              <Button
                variant={activeTab === "analytics" ? "default" : "outline"}
                onClick={() => setActiveTab("analytics")}
                className="flex-1"
              >
                <BarChart3 className="h-4 w-4 mr-2" />
                Analytics
              </Button>
            </div>

            {/* Content */}
            {activeTab === "destinations" && (
              <div className="space-y-6">
                {destinations.map((destination, index) => (
                  <Card key={destination.city?.id || index} className="bg-white/95 backdrop-blur-sm shadow-lg border-2 border-gray-200">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-2xl">
                        <MapPin className="h-6 w-6 text-blue-600" />
                        {destination.city?.name || destination.name}
                        <Badge variant="secondary" className="ml-2">
                          {destination.city?.country || destination.country}
                        </Badge>
                      </CardTitle>
                      <p className="text-gray-600">
                        Vote on this destination and view flight options
                      </p>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Expandable Flight Options */}
                      <ExpandableFlightOptions 
                        destination={destination}
                        searchData={(() => {
                          try {
                            let searchData = collaborativePlan?.searchData;
                            if (typeof searchData === 'string') {
                              searchData = JSON.parse(searchData);
                            }
                            return searchData || {};
                          } catch (e) {
                            console.error('Error parsing search data for flight options:', e);
                            return {};
                          }
                        })()}
                        className="mb-6"
                      />
                      
                      {/* Voting Component */}
                      <div className="border-t pt-6">
                        <h4 className="text-lg font-semibold mb-4 flex items-center gap-2">
                          <Vote className="h-5 w-5 text-purple-600" />
                          Cast Your Vote
                        </h4>
                        <SimpleDestinationVoting
                          shareCode={shareCode}
                          destinations={[destination]}
                          voterName={voterName}
                          voterEmail={voterEmail}
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {activeTab === "analytics" && (
              <FlightBookingAnalytics shareCode={shareCode} />
            )}
          </div>
          </div>
        </div>
      </div>
    </SharedTripErrorBoundary>
  );
}
