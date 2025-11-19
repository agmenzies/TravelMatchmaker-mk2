import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { ThumbsUp, ThumbsDown, MessageSquare, User, Trophy, Users } from "lucide-react";

interface DestinationVotingProps {
  shareCode: string;
  destination?: any;
  destinations?: any[];
  voterName?: string;
  voterEmail?: string;
  isCreator?: boolean;
  onDestinationSelect?: (destination: any) => void;
}

interface VoteData {
  id: number;
  voterName: string;
  voteType: 'thumbs_up' | 'thumbs_down';
  comment?: string;
  createdAt: string;
}

export function DestinationVoting({ 
  shareCode, 
  destination,
  destinations = [],
  voterName: initialVoterName = "",
  voterEmail: initialVoterEmail = "",
  isCreator = false, 
  onDestinationSelect 
}: DestinationVotingProps) {
  const [isVoting, setIsVoting] = useState(false);
  const [voterName, setVoterName] = useState(initialVoterName);
  const [voterEmail, setVoterEmail] = useState(initialVoterEmail);
  const [selectedDestination, setSelectedDestination] = useState<any>(destination);
  const [comment, setComment] = useState("");
  const [selectedVote, setSelectedVote] = useState<'thumbs_up' | 'thumbs_down' | null>(null);
  const [maxVotesPerUser, setMaxVotesPerUser] = useState<number>(3); // Set the maximum votes per user

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch existing votes for this destination or all destinations
  const { data: votes = [] } = useQuery({
    queryKey: [`/api/destinations/votes/${shareCode}`],
    enabled: !!shareCode,
  });

  // Calculate user's vote statistics
  const getUserVoteStats = () => {
    const currentUserEmail = user?.email || voterEmail;
    if (!currentUserEmail) return { hasVoted: false, voteCount: 0, remainingVotes: maxVotesPerUser };

    const userVotes = votes.filter(vote => vote.voterEmail === currentUserEmail);
    const voteCount = userVotes.length;

    return {
      hasVoted: voteCount > 0,
      voteCount,
      remainingVotes: Math.max(0, maxVotesPerUser - voteCount),
      userVotes
    };
  };

  const voteStats = getUserVoteStats();
  const { hasVoted, voteCount, remainingVotes, userVotes } = voteStats;

  const voteMutation = useMutation({
    mutationFn: async (voteData: any) => {
      return await apiRequest('POST', '/api/destinations/vote', voteData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/destinations/votes/${shareCode}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });
      setIsVoting(false);
      setComment("");
      setSelectedVote(null);
      setSelectedDestination(null);
      toast({
        title: "Vote submitted!",
        description: "Your vote has been recorded successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error submitting vote",
        description: "Failed to submit vote. Please try again.",
        variant: "destructive",
      });
    },
  });

  const selectDestinationMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest(`/api/shared-results/${shareCode}/select`, {
        method: 'POST',
        body: JSON.stringify({ selectedDestination: destination }),
      });
    },
    onSuccess: () => {
      toast({
        title: "Destination selected!",
        description: "This destination has been selected for your trip.",
      });
      if (onDestinationSelect) {
        onDestinationSelect(destination);
      }
    },
    onError: (error) => {
      toast({
        title: "Error selecting destination",
        description: "Failed to select destination. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleVote = () => {
    if (!voterName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter your name to vote.",
        variant: "destructive",
      });
      return;
    }

    if (!voterEmail.trim()) {
      toast({
        title: "Email required",
        description: "Please enter your email to vote.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedDestination) {
      toast({
        title: "Destination required",
        description: "Please select a destination to vote on.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedVote) {
      toast({
        title: "Vote required",
        description: "Please select thumbs up or thumbs down.",
        variant: "destructive",
      });
      return;
    }

    if (remainingVotes <= 0) {
      toast({
        title: "No votes remaining",
        description: "You have used all your votes.",
        variant: "destructive",
      });
      return;
    }

    voteMutation.mutate({
      shareCode,
      voterName: voterName.trim(),
      voterEmail: voterEmail.trim(),
      destinationData: {
        cityId: selectedDestination.city.id,
        cityName: selectedDestination.city.name,
        country: selectedDestination.city.country,
        flights: selectedDestination.flights || [],
        hotels: selectedDestination.hotels || []
      },
      voteType: selectedVote,
      priority: 7,
      comment: comment.trim() || undefined,
    });
  };

  // Filter votes for current destination if we have one, otherwise show all
  const currentDestinationVotes = destination 
    ? votes.filter((vote: any) => vote.destinationData?.cityId === destination.city.id)
    : votes;

  const upVotes = currentDestinationVotes.filter((vote: any) => vote.voteType === 'thumbs_up' || vote.voteType === 'love' || vote.voteType === 'like');
  const downVotes = currentDestinationVotes.filter((vote: any) => vote.voteType === 'thumbs_down' || vote.voteType === 'dislike');
  const totalVotes = currentDestinationVotes.length;
  const voteScore = upVotes.length - downVotes.length;

  // Generate initials for voters
  const getInitials = (name: string) => {
    return name.split(' ').map(part => part[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <div className="space-y-4">
      {/* Voting Summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <ThumbsUp className="h-4 w-4 text-green-600" />
            <span className="font-medium text-green-600">{upVotes.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <ThumbsDown className="h-4 w-4 text-red-600" />
            <span className="font-medium text-red-600">{downVotes.length}</span>
          </div>
          {voteScore > 0 && (
            <Badge variant="secondary" className="bg-green-100 text-green-800">
              <Trophy className="h-3 w-3 mr-1" />
              +{voteScore}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Voter initials bubbles */}
          {upVotes.slice(0, 3).map((vote: VoteData, index: number) => (
            <div
              key={index}
              className="w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center text-xs font-medium"
              title={`${vote.voterName} voted thumbs up`}
            >
              {getInitials(vote.voterName)}
            </div>
          ))}
          {upVotes.length > 3 && (
            <div className="w-8 h-8 bg-green-300 text-green-800 rounded-full flex items-center justify-center text-xs font-medium">
              +{upVotes.length - 3}
            </div>
          )}

          {isCreator && voteScore > 0 && (
            <Button
              size="sm"
              onClick={() => selectDestinationMutation.mutate()}
              disabled={selectDestinationMutation.isPending}
              className="ml-2 bg-blue-600 hover:bg-blue-700"
            >
              {selectDestinationMutation.isPending ? "Selecting..." : "Select This"}
            </Button>
          )}
        </div>
      </div>

      {/* Voting Interface */}
      {!isVoting ? (
        <Button
          variant="outline"
          onClick={() => setIsVoting(true)}
          className="w-full"
          disabled={remainingVotes <= 0}
        >
          <Users className="h-4 w-4 mr-2" />
          Vote on this destination ({remainingVotes} votes remaining)
        </Button>
      ) : (
        <Card className="bg-gray-50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="h-5 w-5" />
              Cast Your Vote
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="voter-name">Your Name *</Label>
                <Input
                  id="voter-name"
                  value={voterName}
                  onChange={(e) => setVoterName(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="voter-email">Your Email *</Label>
                <Input
                  id="voter-email"
                  type="email"
                  value={voterEmail}
                  onChange={(e) => setVoterEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="mt-1"
                />
              </div>
            </div>

            {/* Destination Selection */}
            {!destination && destinations.length > 0 && (
              <div>
                <Label>Choose Destination *</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2">
                  {destinations.map((dest: any, index: number) => (
                    <Button
                      key={index}
                      variant={selectedDestination?.city.id === dest.city.id ? 'default' : 'outline'}
                      onClick={() => setSelectedDestination(dest)}
                      className="justify-start"
                    >
                      {dest.city.name}, {dest.city.country}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Label>Your Vote *</Label>
              <div className="flex gap-2 mt-2">
                <Button
                  variant={selectedVote === 'thumbs_up' ? 'default' : 'outline'}
                  onClick={() => setSelectedVote('thumbs_up')}
                  className={selectedVote === 'thumbs_up' ? 'bg-green-600 hover:bg-green-700' : ''}
                >
                  <ThumbsUp className="h-4 w-4 mr-2" />
                  Thumbs Up
                </Button>
                <Button
                  variant={selectedVote === 'thumbs_down' ? 'default' : 'outline'}
                  onClick={() => setSelectedVote('thumbs_down')}
                  className={selectedVote === 'thumbs_down' ? 'bg-red-600 hover:bg-red-700' : ''}
                >
                  <ThumbsDown className="h-4 w-4 mr-2" />
                  Thumbs Down
                </Button>
              </div>
            </div>

            <div>
              <Label htmlFor="vote-comment">Comment (optional)</Label>
              <Textarea
                id="vote-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add your thoughts about this destination..."
                className="mt-1"
                rows={3}
              />
            </div>

            <div className="flex gap-2">
              <Button
                onClick={handleVote}
                disabled={voteMutation.isPending}
                className="flex-1 bg-blue-600 hover:bg-blue-700"
              >
                {voteMutation.isPending ? "Submitting..." : "Submit Vote"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setIsVoting(false);
                  setComment("");
                  setSelectedVote(null);
                  setSelectedDestination(destination);
                }}
                disabled={voteMutation.isPending}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Comments Section */}
      {currentDestinationVotes.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium text-gray-700 flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Comments ({currentDestinationVotes.filter((v: any) => v.comment).length})
          </h4>
          {currentDestinationVotes
            .filter((vote: any) => v.comment)
            .map((vote: any, index: number) => (
              <div key={vote.id || index} className="bg-gray-50 p-3 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 bg-gray-400 text-white rounded-full flex items-center justify-center text-xs font-medium">
                    {getInitials(vote.voterName)}
                  </div>
                  <span className="font-medium text-sm">{vote.voterName}</span>
                  {(vote.voteType === 'thumbs_up' || vote.voteType === 'love' || vote.voteType === 'like') ? (
                    <ThumbsUp className="h-3 w-3 text-green-600" />
                  ) : (
                    <ThumbsDown className="h-3 w-3 text-red-600" />
                  )}
                </div>
                <p className="text-sm text-gray-700">{vote.comment}</p>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}