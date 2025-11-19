import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TravelHeader } from "@/components/travel-header";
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
  Target,
  Lock,
  Unlock,
  Settings,
  Eye,
  UserPlus,
  BarChart3,
  TrendingUp,
  DollarSign,
  Star,
  Check,
  Copy,
  Edit
} from "lucide-react";

interface TripStats {
  totalVotes: number;
  totalParticipants: number;
  totalBookings: number;
  averageVoteScore: number;
  topDestination: string;
  bookingDeadline: string;
}

interface CollaborativePlan {
  id: number;
  shareCode: string;
  title: string;
  description: string;
  status: 'active' | 'voting_open' | 'voting_closed' | 'destination_selected' | 'booking' | 'completed';
  votingDeadline: string;
  votingClosedAt: string;
  destinationSelectedAt: string;
  bookingDeadline: string;
  selectedDestination: any;
  searchResults: any;
  ownerUserId: string;
  createdAt: string;
  _count: {
    votes: number;
    members: number;
  };
}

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

interface BookingData {
  id: number;
  participantName: string;
  participantEmail: string;
  destinationName: string;
  flightDetails: string;
  bookingReference: string;
  bookingStatus: 'pending' | 'confirmed' | 'cancelled';
  totalCost: number;
  currency: string;
  bookingDate: string;
}

export default function TripManagement() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedDestination, setSelectedDestination] = useState<any>(null);
  const [bookingDeadline, setBookingDeadline] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [tripNote, setTripNote] = useState('');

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

  // Get trip participants
  const { data: participants = [], isLoading: participantsLoading } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}/participants`],
    enabled: !!shareCode,
  });

  // Get booking data
  const { data: bookingData = [], isLoading: bookingLoading } = useQuery<BookingData[]>({
    queryKey: [`/api/collaborative-trips/${shareCode}/bookings`],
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
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to select destination",
        variant: "destructive",
      });
    },
  });

  // Set booking deadline mutation
  const setBookingDeadlineMutation = useMutation({
    mutationFn: (deadline: string) => 
      apiRequest('POST', `/api/collaborative-trips/${shareCode}/booking-deadline`, {
        deadline
      }),
    onSuccess: () => {
      toast({
        title: "Booking Deadline Set",
        description: "Participants will be notified of the booking deadline.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to set booking deadline",
        variant: "destructive",
      });
    },
  });

  // Add participant mutation
  const addParticipantMutation = useMutation({
    mutationFn: ({ name, email }: { name: string; email: string }) => 
      apiRequest('POST', `/api/collaborative-trips/${shareCode}/participants`, {
        name,
        email
      }),
    onSuccess: () => {
      toast({
        title: "Participant Added",
        description: "The participant has been invited to the trip.",
      });
      setInviteName('');
      setInviteEmail('');
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/participants`] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add participant",
        variant: "destructive",
      });
    },
  });

  const copyShareLink = () => {
    const shareUrl = `${window.location.origin}/shared-trip/${shareCode}`;
    navigator.clipboard.writeText(shareUrl);
    toast({
      title: "Link Copied",
      description: "Share link has been copied to clipboard",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'voting_open':
        return 'bg-blue-100 text-blue-800';
      case 'voting_closed':
        return 'bg-yellow-100 text-yellow-800';
      case 'destination_selected':
        return 'bg-green-100 text-green-800';
      case 'booking':
        return 'bg-purple-100 text-purple-800';
      case 'completed':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'active':
        return 'Active - Voting Open';
      case 'voting_open':
        return 'Voting Open';
      case 'voting_closed':
        return 'Voting Closed';
      case 'destination_selected':
        return 'Destination Selected';
      case 'booking':
        return 'Booking Phase';
      case 'completed':
        return 'Trip Completed';
      default:
        return 'Unknown Status';
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <TravelHeader />
        <BackgroundSlideshow />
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

  if (planLoading || votingLoading || participantsLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <TravelHeader />
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading trip details...</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <TravelHeader />
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Trip Not Found</h2>
              <p className="text-gray-600 mb-6">
                The trip you're looking for doesn't exist or you don't have access to it.
              </p>
              <Button 
                onClick={() => setLocation('/')}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                Return Home
              </Button>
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
        <TravelHeader />
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
              <p className="text-gray-600 mb-6">
                Only the trip organizer can manage this trip.
              </p>
              <Button 
                onClick={() => setLocation(`/shared-trip/${shareCode}`)}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                View Trip
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      <TravelHeader />
      <BackgroundSlideshow />
      <div className="relative min-h-screen py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-8">
            <Button
              onClick={() => setLocation('/')}
              variant="outline"
              className="mb-4 bg-white/90 backdrop-blur-sm hover:bg-white/80"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Home
            </Button>

            <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-2xl font-bold text-blue-600 flex items-center gap-2">
                      <Settings className="h-6 w-6" />
                      Trip Management
                    </CardTitle>
                    <p className="text-gray-600 mt-1">{plan.title}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getStatusColor(plan.status)}>
                      {getStatusText(plan.status)}
                    </Badge>
                    <Button
                      onClick={copyShareLink}
                      variant="outline"
                      size="sm"
                      className="bg-white/90 backdrop-blur-sm hover:bg-white/80"
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      Copy Share Link
                    </Button>
                  </div>
                </div>
              </CardHeader>
            </Card>
          </div>

          {/* Main Content */}
          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="grid w-full grid-cols-5 bg-white/90 backdrop-blur-sm">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="voting">Voting</TabsTrigger>
              <TabsTrigger value="participants">Participants</TabsTrigger>
              <TabsTrigger value="bookings">Bookings</TabsTrigger>
              <TabsTrigger value="settings">Settings</TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Participants
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-blue-600">{participants.length}</div>
                    <p className="text-sm text-gray-600">Total participants</p>
                  </CardContent>
                </Card>

                <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <Vote className="h-5 w-5" />
                      Votes
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-green-600">{plan._count.votes}</div>
                    <p className="text-sm text-gray-600">Total votes cast</p>
                  </CardContent>
                </Card>

                <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <CheckCircle className="h-5 w-5" />
                      Bookings
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-3xl font-bold text-purple-600">{bookingData.length}</div>
                    <p className="text-sm text-gray-600">Confirmed bookings</p>
                  </CardContent>
                </Card>
              </div>

              {/* Quick Actions */}
              <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {plan.status === 'active' || plan.status === 'voting_open' ? (
                      <Button
                        onClick={() => closeVotingMutation.mutate()}
                        disabled={closeVotingMutation.isPending}
                        className="flex items-center gap-2"
                      >
                        <Lock className="h-4 w-4" />
                        Close Voting
                      </Button>
                    ) : null}

                    {plan.status === 'voting_closed' && !plan.selectedDestination ? (
                      <Button
                        onClick={() => {
                          if (votingSummary.length > 0) {
                            selectDestinationMutation.mutate(votingSummary[0]);
                          }
                        }}
                        disabled={selectDestinationMutation.isPending}
                        className="flex items-center gap-2"
                      >
                        <Target className="h-4 w-4" />
                        Select Top Destination
                      </Button>
                    ) : null}

                    <Button
                      onClick={() => setLocation(`/shared-trip/${shareCode}`)}
                      variant="outline"
                      className="flex items-center gap-2"
                    >
                      <Eye className="h-4 w-4" />
                      View Trip
                    </Button>

                    <Button
                      onClick={copyShareLink}
                      variant="outline"
                      className="flex items-center gap-2"
                    >
                      <Copy className="h-4 w-4" />
                      Share Link
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Voting Tab */}
            <TabsContent value="voting">
              <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold flex items-center gap-2">
                    <Vote className="h-5 w-5" />
                    Voting Results
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {votingSummary.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      No votes have been cast yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {votingSummary.map((summary, index) => (
                        <div key={summary.cityId} className="border rounded-lg p-4">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Badge variant={index === 0 ? "default" : "secondary"}>
                                #{index + 1}
                              </Badge>
                              <h3 className="font-semibold">{summary.cityName}</h3>
                            </div>
                            <div className="text-sm text-gray-600">
                              {summary.totalVotes} votes • Avg: {summary.averagePriority.toFixed(1)}
                            </div>
                          </div>
                          <div className="grid grid-cols-4 gap-2 text-sm">
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                              Love: {summary.voteBreakdown.love}
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                              Like: {summary.voteBreakdown.like}
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                              Maybe: {summary.voteBreakdown.maybe}
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
                              Dislike: {summary.voteBreakdown.dislike}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Participants Tab */}
            <TabsContent value="participants">
              <div className="space-y-6">
                <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <UserPlus className="h-5 w-5" />
                      Add Participant
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="inviteName">Name</Label>
                        <Input
                          id="inviteName"
                          value={inviteName}
                          onChange={(e) => setInviteName(e.target.value)}
                          placeholder="Enter participant name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="inviteEmail">Email</Label>
                        <Input
                          id="inviteEmail"
                          type="email"
                          value={inviteEmail}
                          onChange={(e) => setInviteEmail(e.target.value)}
                          placeholder="Enter participant email"
                        />
                      </div>
                    </div>
                    <Button
                      onClick={() => {
                        if (inviteName && inviteEmail) {
                          addParticipantMutation.mutate({ name: inviteName, email: inviteEmail });
                        }
                      }}
                      disabled={!inviteName || !inviteEmail || addParticipantMutation.isPending}
                      className="mt-4"
                    >
                      Add Participant
                    </Button>
                  </CardContent>
                </Card>

                <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                  <CardHeader>
                    <CardTitle className="text-lg font-semibold flex items-center gap-2">
                      <Users className="h-5 w-5" />
                      Current Participants
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {participants.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        No participants have joined yet.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {participants.map((participant: any) => (
                          <div key={participant.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div>
                              <div className="font-medium">{participant.friendName}</div>
                              <div className="text-sm text-gray-600">{participant.friendEmail}</div>
                            </div>
                            <Badge variant={participant.role === 'admin' ? 'default' : 'secondary'}>
                              {participant.role}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Bookings Tab */}
            <TabsContent value="bookings">
              <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold flex items-center gap-2">
                    <Plane className="h-5 w-5" />
                    Booking Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {bookingData.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      No bookings have been made yet.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {bookingData.map((booking) => (
                        <div key={booking.id} className="border rounded-lg p-4">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <div className="font-medium">{booking.participantName}</div>
                              <div className="text-sm text-gray-600">{booking.participantEmail}</div>
                            </div>
                            <Badge className={
                              booking.bookingStatus === 'confirmed' ? 'bg-green-100 text-green-800' :
                              booking.bookingStatus === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }>
                              {booking.bookingStatus}
                            </Badge>
                          </div>
                          <div className="text-sm text-gray-600">
                            <div>Destination: {booking.destinationName}</div>
                            <div>Reference: {booking.bookingReference}</div>
                            <div>Cost: {booking.currency}{booking.totalCost}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Settings Tab */}
            <TabsContent value="settings">
              <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Trip Settings
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <Label htmlFor="bookingDeadline">Booking Deadline</Label>
                    <Input
                      id="bookingDeadline"
                      type="datetime-local"
                      value={bookingDeadline}
                      onChange={(e) => setBookingDeadline(e.target.value)}
                      className="mt-2"
                    />
                    <Button
                      onClick={() => {
                        if (bookingDeadline) {
                          setBookingDeadlineMutation.mutate(bookingDeadline);
                        }
                      }}
                      disabled={!bookingDeadline || setBookingDeadlineMutation.isPending}
                      className="mt-2"
                    >
                      Set Deadline
                    </Button>
                  </div>

                  <div>
                    <Label htmlFor="tripNote">Trip Notes</Label>
                    <Textarea
                      id="tripNote"
                      value={tripNote}
                      onChange={(e) => setTripNote(e.target.value)}
                      placeholder="Add any notes for participants..."
                      className="mt-2"
                    />
                  </div>

                  <div className="pt-4 border-t">
                    <h3 className="font-semibold text-red-600 mb-2">Danger Zone</h3>
                    <Button
                      variant="destructive"
                      className="w-full"
                    >
                      Cancel Trip
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}