import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useLocation, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { BackgroundSlideshow } from "@/components/background-slideshow";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { 
  ArrowLeft, 
  Vote, 
  CheckCircle, 
  Clock, 
  Users, 
  MapPin, 
  Plane,
  X,
  AlertCircle,
  Calendar,
  ExternalLink,
  XCircle,
  Target
} from "lucide-react";

interface VotingSummary {
  cityId: string;
  cityName: string;
  totalVotes: number;
  averagePriority: number;
  voteBreakdown: {
    like: number;
    love: number;
    maybe: number;
    dislike: number;
  };
  votes: Array<{
    voterName: string;
    voteType: string;
    priority: number;
    comment?: string;
  }>;
}

interface CollaborativePlan {
  id: number;
  shareCode: string;
  title: string;
  description: string;
  status: string;
  votingDeadline: string;
  votingClosedAt: string;
  destinationSelectedAt: string;
  selectedDestination: any;
  searchResults: any;
  ownerUserId: string;
  createdAt: string;
  _count: {
    votes: number;
    members: number;
  };
}

export default function ManagePlan() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedDestination, setSelectedDestination] = useState<any>(null);

  // Get collaborative plan details
  const { data: plan, isLoading: planLoading } = useQuery<CollaborativePlan>({
    queryKey: [`/api/collaborative-trips/${shareCode}`],
    enabled: !!shareCode,
  });

  // Get voting summary
  const { data: votingSummary = [], isLoading: votingLoading } = useQuery<VotingSummary[]>({
    queryKey: [`/api/destinations/voting-summary/${shareCode}`],
    enabled: !!shareCode,
  });

  // Close voting mutation
  const closeVotingMutation = useMutation({
    mutationFn: () => apiRequest('POST', `/api/collaborative-trips/${shareCode}/close-voting`),
    onSuccess: () => {
      toast({
        title: "Voting Closed",
        description: "Voting has been closed. You can now select the final destination.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to close voting",
        variant: "destructive",
      });
    },
  });

  // Select destination mutation
  const selectDestinationMutation = useMutation({
    mutationFn: (destination: any) => 
      apiRequest('POST', `/api/collaborative-trips/${shareCode}/select-destination`, {
        destination
      }),
    onSuccess: () => {
      toast({
        title: "Destination Selected",
        description: "The destination has been set! Your trip is now ready for booking.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });
      setLocation('/plans-destinations');
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to select destination",
        variant: "destructive",
      });
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <AppHeader />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
              <p className="text-gray-600 mb-6">
                You need to be signed in to manage travel plans.
              </p>
              <Button 
                onClick={() => window.location.href = "/api/auth/google"}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                Sign In
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (planLoading || votingLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <AppHeader />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading plan details...</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <AppHeader />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Plan Not Found</h2>
              <p className="text-gray-600 mb-6">
                The travel plan you're looking for doesn't exist or has been removed.
              </p>
              <Link href="/plans-destinations">
                <Button className="w-full bg-blue-600 hover:bg-blue-700">
                  View All Plans
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Check if user is the owner
  if (plan.ownerUserId !== user?.id) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <AppHeader />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
              <p className="text-gray-600 mb-6">
                You can only manage travel plans that you created.
              </p>
              <Link href={`/shared-trip/${shareCode}`}>
                <Button className="w-full bg-blue-600 hover:bg-blue-700">
                  View Trip Instead
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <Badge className="bg-blue-100 text-blue-800">Active</Badge>;
      case 'voting_open':
        return <Badge className="bg-yellow-100 text-yellow-800">Voting Open</Badge>;
      case 'voting_closed':
        return <Badge className="bg-orange-100 text-orange-800">Voting Closed</Badge>;
      case 'destination_selected':
        return <Badge className="bg-green-100 text-green-800">Destination Selected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const canCloseVoting = plan.status === 'active' || plan.status === 'voting_open';
  const canSelectDestination = plan.status === 'voting_closed';
  const isCompleted = plan.status === 'destination_selected';

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      <BackgroundSlideshow />
      <AppHeader />
      
      <div className="relative min-h-screen">
        <div className="max-w-4xl mx-auto px-4 py-8">
          {/* Header */}
          <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-xl p-6 mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Link href="/plans-destinations">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  Back to Plans
                </Button>
              </Link>
              <Link href={`/shared-trip/${shareCode}`}>
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-4 w-4 mr-1" />
                  View Trip
                </Button>
              </Link>
            </div>
            
            <div className="flex items-center gap-3 mb-2">
              <div className="bg-blue-600 text-white p-3 rounded-lg">
                <Users className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{plan.title}</h1>
                <p className="text-gray-600">{plan.description}</p>
              </div>
            </div>
            
            {/* Plan status and actions */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusBadge(plan.status)}
                <span className="text-sm text-gray-600">
                  {plan._count.votes} votes • {plan._count.members} members
                </span>
              </div>
              
              <div className="flex items-center gap-2">
                {canCloseVoting && (
                  <Button
                    onClick={() => closeVotingMutation.mutate()}
                    disabled={closeVotingMutation.isPending}
                    className="bg-yellow-600 hover:bg-yellow-700"
                  >
                    <XCircle className="h-4 w-4 mr-1" />
                    Close Voting
                  </Button>
                )}
                
                {canSelectDestination && (
                  <div className="text-sm text-gray-600">
                    <Clock className="h-4 w-4 inline mr-1" />
                    Ready for destination selection
                  </div>
                )}
                
                {isCompleted && (
                  <div className="text-sm text-green-600">
                    <CheckCircle className="h-4 w-4 inline mr-1" />
                    Destination selected
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-4 text-sm text-gray-600 mb-4">
              {getStatusBadge(plan.status)}
              <span>Created {format(new Date(plan.createdAt), 'MMM d, yyyy')}</span>
              <span>{plan._count.members} members</span>
              <span>{plan._count.votes} votes</span>
            </div>

            {plan.votingDeadline && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Clock className="h-4 w-4" />
                <span>
                  Voting deadline: {format(new Date(plan.votingDeadline), 'MMM d, yyyy at h:mm a')}
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          {canCloseVoting && (
            <Card className="bg-white/95 backdrop-blur-sm shadow-lg mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Vote className="h-5 w-5" />
                  Close Voting
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-600 mb-4">
                  Once you close voting, participants will no longer be able to vote on destinations. 
                  You'll then be able to review the results and select the final destination.
                </p>
                <Button 
                  onClick={() => closeVotingMutation.mutate()}
                  disabled={closeVotingMutation.isPending}
                  className="bg-orange-600 hover:bg-orange-700"
                >
                  {closeVotingMutation.isPending ? 'Closing...' : 'Close Voting'}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Voting Results */}
          {votingSummary.length > 0 && (
            <Card className="bg-white/95 backdrop-blur-sm shadow-lg mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Vote className="h-5 w-5" />
                  Voting Results
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {votingSummary
                    .sort((a, b) => b.averagePriority - a.averagePriority)
                    .map((summary) => (
                      <div key={summary.cityId} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h3 className="font-semibold text-lg">{summary.cityName}</h3>
                            <div className="flex items-center gap-4 text-sm text-gray-600">
                              <span>{summary.totalVotes} votes</span>
                              <span>Priority: {summary.averagePriority.toFixed(1)}/10</span>
                            </div>
                          </div>
                          {canSelectDestination && (
                            <Button
                              onClick={() => {
                                const destination = plan.searchResults?.destinations?.find(
                                  (d: any) => d.city.id === parseInt(summary.cityId)
                                );
                                if (destination) {
                                  selectDestinationMutation.mutate(destination);
                                }
                              }}
                              disabled={selectDestinationMutation.isPending}
                              className="bg-green-600 hover:bg-green-700"
                            >
                              Select This Destination
                            </Button>
                          )}
                        </div>
                        
                        <div className="flex gap-2 mb-3">
                          <Badge variant="outline">
                            ❤️ {summary.voteBreakdown.love} love
                          </Badge>
                          <Badge variant="outline">
                            👍 {summary.voteBreakdown.like} like
                          </Badge>
                          <Badge variant="outline">
                            🤔 {summary.voteBreakdown.maybe} maybe
                          </Badge>
                          <Badge variant="outline">
                            👎 {summary.voteBreakdown.dislike} dislike
                          </Badge>
                        </div>
                        
                        <div className="space-y-2">
                          {summary.votes.map((vote, index) => (
                            <div key={index} className="bg-gray-50 rounded p-2 text-sm">
                              <div className="flex justify-between items-center">
                                <span className="font-medium">{vote.voterName}</span>
                                <span className="text-gray-600">
                                  {vote.voteType} (Priority: {vote.priority}/10)
                                </span>
                              </div>
                              {vote.comment && (
                                <p className="text-gray-600 mt-1">{vote.comment}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Selected Destination */}
          {isCompleted && plan.selectedDestination && (
            <Card className="bg-white/95 backdrop-blur-sm shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  Selected Destination
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-green-50 rounded-lg p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <MapPin className="h-5 w-5 text-green-600" />
                    <h3 className="text-lg font-semibold text-green-800">
                      {plan.selectedDestination.cityName}
                    </h3>
                  </div>
                  <p className="text-green-700 mb-4">
                    Your trip destination has been selected! Participants can now proceed with booking.
                  </p>
                  <Link href={`/shared-trip/${shareCode}`}>
                    <Button className="bg-green-600 hover:bg-green-700">
                      View Trip Details
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}