import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { ThumbsUp, Trophy, Users } from "lucide-react";

interface SimpleDestinationVotingProps {
  shareCode: string;
  destinations: any[];
  voterName: string;
  voterEmail: string;
}

export function SimpleDestinationVoting({ 
  shareCode, 
  destinations,
  voterName,
  voterEmail
}: SimpleDestinationVotingProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch existing votes
  const { data: votes = [] } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}/votes`],
    enabled: !!shareCode,
  });

  // Fetch voting summary
  const { data: votingSummary } = useQuery({
    queryKey: [`/api/destinations/voting-summary/${shareCode}`],
    enabled: !!shareCode,
  });

  const voteMutation = useMutation({
    mutationFn: async (voteData: any) => {
      return await apiRequest('POST', `/api/collaborative-trips/${shareCode}/votes`, voteData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/votes`] });
      queryClient.invalidateQueries({ queryKey: [`/api/destinations/voting-summary/${shareCode}`] });
      toast({
        title: "Vote submitted!",
        description: "Your vote has been recorded.",
      });
    },
    onError: (error) => {
      console.error("Vote submission error:", error);
      toast({
        title: "Error submitting vote",
        description: "Failed to submit vote. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleVote = async (destinationId: string, voteType: string, priority: number, comment?: string) => {
    if (!voterName.trim() || !voterEmail.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter your name and email to vote",
        variant: "destructive",
      });
      return;
    }

    // Check vote limits
    const userVotes = votes.filter((vote: any) => vote.voterEmail === voterEmail.trim());
    const maxVotesPerUser = 3; // Default limit

    if (userVotes.length >= maxVotesPerUser) {
      toast({
        title: "Vote Limit Reached",
        description: `You can only cast ${maxVotesPerUser} votes. You have already voted ${userVotes.length} times.`,
        variant: "destructive",
      });
      return;
    }

    // Check if already voted on this destination
    const hasVotedOnDestination = userVotes.some((vote: any) => 
      vote.destinationData?.cityId === destinationId
    );

    if (hasVotedOnDestination) {
      toast({
        title: "Already Voted",
        description: "You have already voted on this destination",
        variant: "destructive",
      });
      return;
    }

    try {
      const voteData = {
        voterName,
        voterEmail,
        destinationData: {
          cityId: destination.city?.id || destination.id,
          cityName: destination.city.name,
          country: destination.city.country,
          flights: destination.flights || [],
          hotels: destination.hotels || [],
        },
        voteType: 'like',
        priority: 5,
        comment: undefined,
      };

      voteMutation.mutate(voteData);
    } catch (error) {
      console.error("Vote submission error:", error);
      toast({
        title: "Error submitting vote",
        description: "Failed to submit vote. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Get vote counts for each destination
  const getVoteCount = (destination: any) => {
    return votes.filter((vote: any) => 
      vote.destinationData?.cityId === destination.city.id
    ).length;
  };

  // Check if user has already voted for this destination
  const hasUserVoted = (destination: any) => {
    return votes.some((vote: any) => 
      vote.destinationData?.cityId === destination.city.id && 
      vote.voterEmail === voterEmail
    );
  };

  // Get top destinations by vote count
  const topDestinations = destinations
    .map(dest => ({
      ...dest,
      voteCount: getVoteCount(dest)
    }))
    .sort((a, b) => b.voteCount - a.voteCount)
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Vote Tracker at Top */}
      <Card className="bg-gradient-to-r from-blue-50 to-purple-50 border-2 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-800">
            <Trophy className="h-5 w-5" />
            Top Destinations by Votes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {topDestinations.map((destination, index) => (
              <div key={destination.city.id} className="flex items-center gap-3 p-3 bg-white rounded-lg border">
                <div className="flex items-center gap-2">
                  <Badge variant={index === 0 ? "default" : "secondary"} className="text-xs">
                    #{index + 1}
                  </Badge>
                  <Trophy className={`h-4 w-4 ${index === 0 ? 'text-yellow-500' : 'text-gray-400'}`} />
                </div>
                <div className="flex-1">
                  <div className="font-medium text-sm">{destination.city.name}</div>
                  <div className="text-xs text-gray-500">{destination.city.country}</div>
                </div>
                <div className="flex items-center gap-1">
                  <ThumbsUp className="h-4 w-4 text-blue-600" />
                  <span className="font-bold text-blue-600">{destination.voteCount}</span>
                </div>
              </div>
            ))}
          </div>

          {votingSummary && (
            <div className="mt-4 pt-4 border-t border-blue-200">
              <div className="flex justify-center gap-8 text-sm">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-gray-600" />
                  <span>{votingSummary.participantCount} participants</span>
                </div>
                <div className="flex items-center gap-2">
                  <ThumbsUp className="h-4 w-4 text-blue-600" />
                  <span>{votingSummary.totalVotes} total votes</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Destination Voting Cards */}
      <div className="grid gap-4">
        {destinations.map((destination) => {
          const voteCount = getVoteCount(destination);
          const userHasVoted = hasUserVoted(destination);

          return (
            <Card key={destination.city.id} className="bg-white shadow-md hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {destination.city.name}
                      </h3>
                      <span className="text-sm text-gray-500">
                        {destination.city.country}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <span>✈️ {destination.flights?.length || 0} flights available</span>
                      <span>🏨 {destination.hotels?.length || 0} hotels available</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <div className="flex items-center gap-1 text-blue-600">
                        <ThumbsUp className="h-5 w-5" />
                        <span className="font-bold text-lg">{voteCount}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        {voteCount === 1 ? 'vote' : 'votes'}
                      </div>
                    </div>

                    <Button
                      onClick={() => handleVote(destination.city.id, 'like', 5)}
                      disabled={userHasVoted || voteMutation.isPending}
                      variant={userHasVoted ? "outline" : "default"}
                      size="sm"
                      className={userHasVoted ? "bg-green-50 border-green-200 text-green-700" : ""}
                    >
                      {voteMutation.isPending ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                      ) : (
                        <>
                          <ThumbsUp className="h-4 w-4 mr-1" />
                          {userHasVoted ? "Voted" : "Vote"}
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}