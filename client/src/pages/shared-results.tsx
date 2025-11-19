import { useState, useEffect } from 'react';
import { useParams } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { MapPin, Clock, Plane, ThumbsUp, ThumbsDown, MessageSquare, Users, Calendar, Info, Heart, Meh, Star } from "lucide-react";
import { format } from "date-fns";
import EnhancedDestinationResults from "@/components/enhanced-destination-results";
import { useAuth } from "@/hooks/useAuth";
import AIRecommendations from "@/components/ai-recommendations";

export default function SharedResults() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, isAuthenticated } = useAuth();
  
  const [voterName, setVoterName] = useState("");
  const [voterEmail, setVoterEmail] = useState("");
  const [selectedDestination, setSelectedDestination] = useState<any>(null);
  const [voteType, setVoteType] = useState<"love" | "like" | "maybe" | "dislike">("love");
  const [priority, setPriority] = useState(7);
  const [comment, setComment] = useState("");
  const [showVoting, setShowVoting] = useState(false);

  // Pre-fill user data if authenticated
  useEffect(() => {
    if (isAuthenticated && user) {
      setVoterName(`${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || '');
      setVoterEmail(user.email || '');
    }
  }, [isAuthenticated, user]);

  // Fetch shared plan with cached results from collaborative trips API
  const { data: sharedData, isLoading, error } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}`],
    enabled: !!shareCode,
    retry: false,
  });

  // Fetch existing votes from collaborative trips API
  const { data: votes = [] } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}/votes`],
    enabled: !!shareCode,
    retry: false,
  });

  // Submit vote mutation using collaborative trips API
  const submitVoteMutation = useMutation({
    mutationFn: async (voteData: any) => {
      return await apiRequest("POST", `/api/collaborative-trips/${shareCode}/votes`, voteData);
    },
    onSuccess: () => {
      toast({
        title: "Vote submitted!",
        description: "Your vote has been recorded successfully.",
      });
      
      // Reset form
      setSelectedDestination(null);
      setComment("");
      setShowVoting(false);
      
      // Invalidate votes to refresh
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/votes`] });
    },
    onError: (error) => {
      toast({
        title: "Error submitting vote",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmitVote = () => {
    if (!voterName || !voterEmail || !selectedDestination) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    submitVoteMutation.mutate({
      shareCode,
      voterName,
      voterEmail,
      destinationData: {
        cityId: selectedDestination.city.id,
        cityName: selectedDestination.city.name,
        country: selectedDestination.city.country,
        flights: selectedDestination.flights || [],
        hotels: selectedDestination.hotels || [],
      },
      voteType,
      priority,
      comment,
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading shared results...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !sharedData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center py-12">
            <div className="text-red-500 mb-4">
              <Info className="h-12 w-12 mx-auto mb-2" />
              <h2 className="text-xl font-bold">Share Link Not Found</h2>
              <p className="text-gray-600 mt-2">
                This shared link may have expired or been removed.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Handle different response formats from collaborative trips API
  const sharedPlan = sharedData?.sharedPlan || sharedData;
  const members = sharedData?.members || [];
  const destinations = sharedPlan?.searchResults?.destinations || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="container mx-auto max-w-6xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            {sharedPlan.title}
          </h1>
          <p className="text-gray-600 text-lg mb-4">
            {sharedPlan.description}
          </p>
          
          {/* Authentication handled by floating bubble */}
          
          {/* Cached Results Indicator */}
          {isCached && (
            <div className="inline-flex items-center gap-2 bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-medium mb-4">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              Results served from cache for optimal performance
            </div>
          )}
          
          {/* Trip Info */}
          <div className="flex flex-wrap justify-center gap-4 text-sm text-gray-600">
            <div className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              <span>Organized by {sharedPlan.initiatorName} ({sharedPlan.initiatorEmail})</span>
            </div>
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              <span>Voting until {format(new Date(sharedPlan.votingDeadline), 'MMM d, yyyy')}</span>
            </div>
            <div className="flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              <span>{destinations.length} destinations found</span>
            </div>
          </div>
        </div>

        {/* Search Summary */}
        <Card className="mb-8 bg-white/80 backdrop-blur-sm border-2 border-blue-200 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plane className="h-5 w-5 text-blue-600" />
              Trip Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="font-medium text-gray-700">Departure Cities:</span>
                <div className="mt-1">
                  {sharedPlan.searchData?.departureCities?.map((city: any, index: number) => (
                    <Badge key={index} variant="secondary" className="mr-1 mb-1">
                      {city.city}
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <span className="font-medium text-gray-700">Travel Dates:</span>
                <div className="mt-1">
                  <Badge variant="outline">
                    {format(new Date(sharedPlan.searchData?.departureDate || ''), 'MMM d, yyyy')}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="font-medium text-gray-700">Participants:</span>
                <div className="mt-1">
                  <Badge variant="outline">
                    {members.length} invited
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Voting Section */}
        {!showVoting && (
          <div className="text-center mb-8">
            <Button 
              onClick={() => setShowVoting(true)}
              size="lg"
              className="bg-blue-600 hover:bg-blue-700"
            >
              Vote on Destinations
            </Button>
          </div>
        )}

        {showVoting && (
          <Card className="mb-8 bg-white/90 backdrop-blur-sm border-2 border-blue-300 shadow-lg">
            <CardHeader>
              <CardTitle>Submit Your Vote</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Your Name *
                  </label>
                  <Input
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    placeholder="Enter your name"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Your Email *
                  </label>
                  <Input
                    type="email"
                    value={voterEmail}
                    onChange={(e) => setVoterEmail(e.target.value)}
                    placeholder="Enter your email"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Choose Destination *
                </label>
                <Select onValueChange={(value) => {
                  const dest = destinations.find((d: any) => d.city.id.toString() === value);
                  setSelectedDestination(dest);
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a destination to vote on" />
                  </SelectTrigger>
                  <SelectContent>
                    {destinations.map((dest: any) => (
                      <SelectItem key={dest.city.id} value={dest.city.id.toString()}>
                        {dest.city.name}, {dest.city.country}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Your Vote
                </label>
                <Select value={voteType} onValueChange={(value: "love" | "like" | "maybe" | "dislike") => setVoteType(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="love">
                      <div className="flex items-center gap-2">
                        <Heart className="h-4 w-4 text-red-600" />
                        Love it - this is my top choice!
                      </div>
                    </SelectItem>
                    <SelectItem value="like">
                      <div className="flex items-center gap-2">
                        <ThumbsUp className="h-4 w-4 text-green-600" />
                        Like it - I'd be happy to go here
                      </div>
                    </SelectItem>
                    <SelectItem value="maybe">
                      <div className="flex items-center gap-2">
                        <Meh className="h-4 w-4 text-yellow-600" />
                        Maybe - it's okay
                      </div>
                    </SelectItem>
                    <SelectItem value="dislike">
                      <div className="flex items-center gap-2">
                        <ThumbsDown className="h-4 w-4 text-red-600" />
                        Not interested
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Priority (1-10) - How much do you want to visit?
                </label>
                <Select value={priority.toString()} onValueChange={(value) => setPriority(parseInt(value))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[...Array(10)].map((_, i) => (
                      <SelectItem key={i + 1} value={(i + 1).toString()}>
                        <div className="flex items-center gap-2">
                          <Star className="h-4 w-4 text-yellow-500" />
                          {i + 1} - {i + 1 <= 3 ? 'Low' : i + 1 <= 6 ? 'Medium' : i + 1 <= 8 ? 'High' : 'Very High'}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Comment (optional)
                </label>
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your thoughts about this destination..."
                  rows={3}
                />
              </div>

              <div className="flex gap-2">
                <Button 
                  onClick={handleSubmitVote}
                  disabled={submitVoteMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {submitVoteMutation.isPending ? "Submitting..." : "Submit Vote"}
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setShowVoting(false)}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Destination Results - Using cached data */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Available Destinations</h2>
          {destinations.length > 0 ? (
            <EnhancedDestinationResults 
              destinations={destinations}
              searchData={sharedPlan.searchData}
              isSharedView={true}
            />
          ) : (
            <Card className="bg-white/80 backdrop-blur-sm">
              <CardContent className="text-center py-8">
                <p className="text-gray-600">No destinations found in this shared plan.</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* AI Recommendations */}
        <div className="mb-8">
          <AIRecommendations 
            shareCode={shareCode!}
            userPreferences={[]}
          />
        </div>

        {/* Existing Votes */}
        {votes.length > 0 && (
          <Card className="mb-8 bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-blue-600" />
                Group Votes ({votes.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {votes.map((vote: any, index: number) => (
                  <div key={index} className="border-l-4 border-blue-200 pl-4 py-2">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-gray-900">{vote.voterName}</span>
                      {vote.voteType === 'thumbs_up' ? (
                        <ThumbsUp className="h-4 w-4 text-green-600" />
                      ) : (
                        <ThumbsDown className="h-4 w-4 text-red-600" />
                      )}
                      <span className="text-sm text-gray-600">
                        voted on {vote.destinationData?.cityName || 'Unknown Destination'}
                      </span>
                    </div>
                    {vote.comment && (
                      <p className="text-sm text-gray-600 italic">"{vote.comment}"</p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}