import React, { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BackgroundSlideshow } from "@/components/background-slideshow";
import { Users, ArrowLeft, Vote, Plane, AlertCircle, Heart, ThumbsUp, ChevronDown, ChevronUp, Clock, CheckCircle, MapPin, User, StopCircle, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { ShareResults } from "@/components/share-results";
import { ShareResultsCollapsible } from "@/components/share-results-collapsible";

interface CollaborativePlan {
  id: number;
  shareCode: string;
  searchResults: any;
  searchData: any;
  status: string;
  createdAt: string;
  updatedAt: string;
}

// Airport assignment drag and drop component
function AirportAssignment({ 
  airports, 
  participants, 
  onAssignAirport 
}: { 
  airports: string[], 
  participants: any[], 
  onAssignAirport: (participantEmail: string, airport: string) => void 
}) {
  const [draggedAirport, setDraggedAirport] = useState<string | null>(null);
  const [participantAssignments, setParticipantAssignments] = useState<{ [key: string]: string }>({});

  const handleDragStart = (airport: string) => {
    setDraggedAirport(airport);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, participantEmail: string) => {
    e.preventDefault();
    if (draggedAirport) {
      setParticipantAssignments(prev => ({
        ...prev,
        [participantEmail]: draggedAirport
      }));
      onAssignAirport(participantEmail, draggedAirport);
      setDraggedAirport(null);
    }
  };

  return (
    <Card className="mb-6 bg-white/95 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="h-5 w-5 text-blue-600" />
          Starting Airports
        </CardTitle>
        <p className="text-sm text-gray-600">
          Drag airports from below to participant names to show where everyone is flying from
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Available Airports */}
        <div className="border-b border-gray-200 pb-4">
          <h4 className="text-sm font-medium text-gray-700 mb-3">Available Departure Airports:</h4>
          <div className="flex flex-wrap gap-2">
            {airports.map((airport, index) => (
              <div
                key={index}
                draggable
                onDragStart={() => handleDragStart(airport)}
                className="bg-blue-100 text-blue-800 px-3 py-2 rounded-lg text-sm font-medium cursor-grab hover:bg-blue-200 transition-colors shadow-sm border border-blue-200 select-none"
                style={{ cursor: draggedAirport === airport ? 'grabbing' : 'grab' }}
              >
                <Plane className="h-4 w-4 inline mr-2" />
                {airport}
              </div>
            ))}
          </div>
        </div>

        {/* Participants Drop Zones */}
        <div>
          <h4 className="text-sm font-medium text-gray-700 mb-3">Trip Participants:</h4>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {participants.map((participant) => (
              <div
                key={participant.friendEmail}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, participant.friendEmail)}
                className={`border-2 border-dashed rounded-lg p-4 transition-all duration-200 ${
                  draggedAirport 
                    ? 'border-blue-400 bg-blue-50' 
                    : 'border-gray-300 bg-gray-50'
                } hover:border-blue-400 hover:bg-blue-50`}
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={participant.profileImageUrl} />
                    <AvatarFallback className="bg-blue-100 text-blue-600">
                      <User className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {participant.friendName}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {participant.friendEmail}
                    </p>
                  </div>
                </div>

                {/* Show assigned airport */}
                {participantAssignments[participant.friendEmail] && (
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <div className="flex items-center gap-2 text-sm">
                      <Plane className="h-4 w-4 text-green-600" />
                      <span className="text-green-700 font-medium">
                        Flying from: {participantAssignments[participant.friendEmail]}
                      </span>
                    </div>
                  </div>
                )}

                {/* Drop zone indicator */}
                {draggedAirport && !participantAssignments[participant.friendEmail] && (
                  <div className="mt-3 pt-3 border-t border-dashed border-blue-300">
                    <p className="text-xs text-blue-600 text-center font-medium">
                      Drop airport here
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Destination Voting Card Component  
function DestinationVotingCard({ 
  destination, 
  votes, 
  onVote, 
  voterName, 
  isSubmitting,
  maxVotesPerUser,
  collaborativePlan,
  user,
  onSelectDestination,
  selectingDestination,
  isOrganizer,
  votingClosed
}: {
  destination: any;
  votes: any[];
  onVote: (voteData: any) => void;
  voterName: string;
  isSubmitting: boolean;
  maxVotesPerUser: number;
  collaborativePlan?: any;
  user?: any;
  onSelectDestination?: (destination: any) => void;
  selectingDestination?: boolean;
  isOrganizer?: boolean;
  votingClosed?: boolean;
}) {
  const [showFlightDetails, setShowFlightDetails] = useState(false);

  // Get destination name consistently
  const destinationName = destination.name || destination.cityName || destination.city || destination.destination;
  const finalDestName = typeof destinationName === 'string' ? destinationName : (destinationName?.name || 'Unknown Destination');

  // Check if current user has already voted for this destination
  const userVote = votes.find(v => 
    v.voterName === voterName && 
    (v.destinationData?.name === finalDestName || 
     v.destinationData?.cityName === finalDestName ||
     v.destinationData?.city === finalDestName)
  );

  // Count total likes for this destination
  const totalLikes = votes.filter(v => 
    (v.destinationData?.name === finalDestName || 
     v.destinationData?.cityName === finalDestName ||
     v.destinationData?.city === finalDestName) && 
    v.voteType === 'like'
  ).length;

  // Get hero image for destination
  const getDestinationImage = (cityName: string, countryName: string) => {
    const imageMap: { [key: string]: string } = {
      'Paris': 'https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=800&h=400&fit=crop',
      'London': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&h=400&fit=crop',
      'Rome': 'https://images.unsplash.com/photo-1552832230-c0197047daf1?w=800&h=400&fit=crop',
      'Barcelona': 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=800&h=400&fit=crop',
      'Amsterdam': 'https://images.unsplash.com/photo-1534351590666-13e3e96b5017?w=800&h=400&fit=crop',
      'Berlin': 'https://images.unsplash.com/photo-1587330979470-3db0917cea03?w=800&h=400&fit=crop',
      'Madrid': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73332?w=800&h=400&fit=crop',
      'Prague': 'https://images.unsplash.com/photo-1541849546-216549ae216d?w=800&h=400&fit=crop',
      'Vienna': 'https://images.unsplash.com/photo-1516550135131-fe3dcb0bedc7?w=800&h=400&fit=crop',
      'Budapest': 'https://images.unsplash.com/photo-1541350103715-1659957d8c1c?w=800&h=400&fit=crop',
      'Dublin': 'https://images.unsplash.com/photo-1549918864-48ac978761a4?w=800&h=400&fit=crop',
      'Lisbon': 'https://images.unsplash.com/photo-1513735711674-95d2717c3022?w=800&h=400&fit=crop',
      'Zurich': 'https://images.unsplash.com/photo-1519739773071-1ac2c45044fa?w=800&h=400&fit=crop',
      'Stockholm': 'https://images.unsplash.com/photo-1509356843151-3e7d96241e11?w=800&h=400&fit=crop',
      'Copenhagen': 'https://images.unsplash.com/photo-1513622470522-26c3c8a854bc?w=800&h=400&fit=crop',
    };

    return imageMap[cityName] || `https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&h=400&fit=crop&q=80`;
  };

  const handleLike = () => {
    if (userVote || isSubmitting) {
      return; // Already voted or submitting
    }

    const destinationData = {
      name: finalDestName,
      country: destination.country || destination.countryName,
      cityId: destination.cityId || destination.id,
      cityName: finalDestName,
      flights: destination.flights || [],
      hotels: destination.hotels || []
    };

    onVote({
      destinationData,
      voteType: 'like',
      priority: 8,
      comment: ''
    });
  };

  const formatDuration = (duration: string) => {
    if (!duration) return '';
    // Handle different duration formats
    if (duration.includes('h') && duration.includes('m')) {
      return duration; // Already formatted like "1h 30m"
    }
    if (duration.includes('PT')) {
      // Convert ISO 8601 duration like "PT1H30M" to "1h 30m"
      const match = duration.match(/PT(\d+)H(\d+)M/);
      if (match) {
        return `${match[1]}h ${match[2]}m`;
      }
    }
    return duration;
  };

  const getCurrencySymbol = (countryCode: string) => {
    const currencyMap: { [key: string]: string } = {
      'US': '$', 'USA': '$', 'United States': '$',
      'UK': '£', 'GB': '£', 'United Kingdom': '£', 'England': '£', 'Scotland': '£', 'Wales': '£',
      'FR': '€', 'France': '€', 'DE': '€', 'Germany': '€', 'IT': '€', 'Italy': '€', 'ES': '€', 'Spain': '€',
      'JP': '¥', 'Japan': '¥',
      'AU': 'A$', 'Australia': 'A$',
      'CA': 'C$', 'Canada': 'C$',
      'CH': 'CHF', 'Switzerland': 'CHF',
      'AE': 'AED', 'UAE': 'AED', 'United Arab Emirates': 'AED'
    };
    return currencyMap[countryCode] || '$';
  };

  const countryName = (() => {
    const country = destination.country || destination.countryName;
    if (typeof country === 'string') {
      return country;
    } else if (typeof country === 'object' && country) {
      return country.name || 'Unknown country';
    } else {
      return 'Unknown country';
    }
  })();

  const heroImageUrl = getDestinationImage(finalDestName, countryName);

  return (
    <Card className="border border-gray-200 hover:shadow-xl transition-all duration-300 bg-white overflow-hidden group">
      {/* Hero Image */}
      <div className="relative h-48 overflow-hidden">
        <img 
          src={heroImageUrl} 
          alt={`${finalDestName}, ${countryName}`}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => {
            e.currentTarget.src = 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&h=400&fit=crop&q=80';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4">
          <h3 className="font-bold text-2xl text-white mb-1 drop-shadow-lg">
            {finalDestName}
          </h3>
          <p className="text-white/90 text-sm font-medium drop-shadow">
            {countryName}
          </p>
        </div>
        {/* Like button overlay */}
        <div className="absolute top-4 right-4">
          <Button
            onClick={handleLike}
            disabled={!!userVote || isSubmitting}
            size="sm"
            variant={userVote ? "default" : "secondary"}
            className={userVote 
              ? "bg-gradient-to-r from-pink-500 to-red-500 text-white shadow-lg border-0" 
              : "bg-white/90 backdrop-blur-sm text-gray-700 hover:bg-white border-0 shadow-lg"
            }
          >
            <Heart className={`h-4 w-4 mr-1 ${userVote ? 'fill-current' : ''}`} />
            {totalLikes}
          </Button>
        </div>
      </div>

      <CardContent className="p-5">
        <div className="mb-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <ThumbsUp className="h-4 w-4 text-blue-500" />
              <span className="font-medium">{totalLikes} {totalLikes === 1 ? 'like' : 'likes'}</span>
              {userVote && <Badge variant="secondary" className="text-xs">You liked this</Badge>}
            </div>

            <div className="flex gap-2">
              {/* Select destination button (organizer only, when voting is closed) */}
              {user && collaborativePlan?.ownerUserId === user.id && 
               collaborativePlan?.status === 'voting_closed' && 
               onSelectDestination && (
                <Button
                  onClick={() => onSelectDestination(destination)}
                  disabled={selectingDestination}
                  size="sm"
                  variant="default"
                  className="bg-gradient-to-r from-green-600 to-blue-600 text-white hover:from-green-700 hover:to-blue-700"
                >
                  <CheckCircle className="h-4 w-4 mr-1" />
                  {selectingDestination ? 'Selecting...' : 'Select This'}
                </Button>
              )}

              {/* Like button (only if voting is still open) */}
              {collaborativePlan?.status !== 'destination_selected' && (
                <Button
                  onClick={handleLike}
                  disabled={!!userVote || isSubmitting || collaborativePlan?.status === 'voting_closed'}
                  size="sm"
                  variant={userVote ? "default" : "outline"}
                  className={userVote 
                    ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-md cursor-not-allowed" 
                    : "text-blue-600 border-blue-600 hover:bg-blue-50 hover:border-blue-700"
                  }
                >
                  <ThumbsUp className="h-4 w-4 mr-1" />
                  {userVote ? 'Liked' : collaborativePlan?.status === 'voting_closed' ? 'Voting Closed' : 'Like'}
                </Button>
              )}
            </div>
          </div>

          {/* Flight toggle */}
          {destination.flights && destination.flights.length > 0 && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <Button
                onClick={() => setShowFlightDetails(!showFlightDetails)}
                variant="ghost"
                size="sm"
                className="text-blue-600 hover:text-blue-700 p-0 h-auto font-medium w-full justify-between"
              >
                <div className="flex items-center">
                  <Plane className="h-4 w-4 mr-2" />
                  <span>{destination.flights.length} flights from {destination.flights.reduce((acc: string[], flight: any) => {
                    const from = flight.fromCity || flight.from;
                    if (from && !acc.includes(from)) acc.push(from);
                    return acc;
                  }, []).join(', ')}</span>
                </div>
                {showFlightDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </div>
          )}
        </div>

        {/* Collapsible Flight Details */}
        {showFlightDetails && destination.flights && destination.flights.length > 0 && (
          <div className="mt-4 space-y-3">
            {destination.flights.map((flight: any, flightIndex: number) => (
              <div key={flightIndex} className="bg-white border border-gray-200 p-4 rounded-lg shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs font-medium">
                      From {flight.fromCity || flight.from}
                    </Badge>
                    <span className="text-lg font-bold text-green-600">
                      {getCurrencySymbol(flight.fromCountry || destination.country)}{flight.price}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-gray-600 bg-gray-50 px-2 py-1 rounded">
                    <Clock className="h-4 w-4" />
                    <span className="font-medium">{formatDuration(flight.duration)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm text-gray-600">
                  {flight.departureTime && (
                    <div>
                      <span className="font-medium text-gray-800">Departure:</span>
                      <p>{flight.departureTime}</p>
                    </div>
                  )}
                  {flight.arrivalTime && (
                    <div>
                      <span className="font-medium text-gray-800">Arrival:</span>
                      <p>{flight.arrivalTime}</p>
                    </div>
                  )}
                  {flight.airline && (
                    <div>
                      <span className="font-medium text-gray-800">Airline:</span>
                      <p>{flight.airline}</p>
                    </div>
                  )}
                  {flight.flightNumber && (
                    <div>
                      <span className="font-medium text-gray-800">Flight:</span>
                      <p>{flight.flightNumber}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function SharedTripNew() {
  const [, navigate] = useLocation();
  const params = useParams();

  // Always call hooks in the same order
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // State management - always initialize
  const [isJoined, setIsJoined] = useState(false);
  const [voterName, setVoterName] = useState('');
  const [voterEmail, setVoterEmail] = useState('');
  const [selectedDestination, setSelectedDestination] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [votes, setVotes] = useState<any[]>([]);
  const [showVotingModal, setShowVotingModal] = useState(false);
  const [destinations, setDestinations] = useState<any[]>([]);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [isVoting, setIsVoting] = useState(false);
  const [hasVoted, setHasVoted] = useState(false);
  const [userVotes, setUserVotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [closingVoting, setClosingVoting] = useState(false);
  const [selectingDestination, setSelectingDestination] = useState(false);

  // Initialize states first
  const [isOrganizer, setIsOrganizer] = useState(false);

  // Extract share code from URL and check if user already joined
  const [shareCode, setShareCode] = useState("");
  useEffect(() => {
    try {
      const currentPath = window.location.pathname;
      console.log("Current path:", currentPath);

      let extractedCode = "";

      if (currentPath.includes("/shared-trip/")) {
        const parts = currentPath.split("/shared-trip/");
        if (parts.length > 1) {
          extractedCode = parts[1].split('?')[0].split('/')[0];
        }
      }

      console.log("Extracted share code:", extractedCode);

      if (extractedCode) {
        setShareCode(extractedCode);
      }
    } catch (error) {
      console.error("Error extracting share code:", error);
    }
  }, []);

  // Log current path and share code for debugging
  console.log('Current path:', window.location.pathname);
  console.log('Extracted share code:', shareCode);

  // Always call useQuery hooks in the same order
  const { data: collaborativePlan, error: planError, isLoading: planLoading } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}`],
    queryFn: async () => {
      console.log('Fetching collaborative plan for share code:', shareCode);
      const response = await apiRequest('GET', `/api/collaborative-trips/${shareCode}`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      console.log('Collaborative plan data:', data);
      return data;
    },
    enabled: !!shareCode,
    retry: 3,
    retryDelay: 1000,
  });

  const { data: participantsData, error: participantsError, isLoading: participantsLoading } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}/participants`],
    queryFn: async () => {
      console.log('Fetching participants for share code:', shareCode);
      const response = await apiRequest('GET', `/api/collaborative-trips/${shareCode}/participants`);
      console.log('Participants response:', response);
      if (!response.ok) {
        console.log('Participants response not OK, status:', response.status);
        return { participants: [] };
      }
      const data = await response.json();
      console.log('Participants data:', data);
      return data;
    },
    enabled: !!shareCode,
    retry: 3,
    retryDelay: 1000,
    refetchInterval: 10000, // Refetch every 10 seconds
  });

  const { data: votesData, error: votesError, isLoading: votesLoading } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}/votes`],
    queryFn: async () => {
      console.log('Fetching votes for share code:', shareCode);
      const response = await apiRequest('GET', `/api/collaborative-trips/${shareCode}/votes`);
      if (!response.ok) {
        return { votes: [] };
      }
      const data = await response.json();
      console.log('Votes data:', data);
      return data;
    },
    enabled: !!shareCode,
    retry: 3,
    retryDelay: 1000,
    refetchInterval: 15000, // Refetch every 15 seconds
  });

  // Set participants data
  useEffect(() => {
    if (participantsData) {
      console.log('Setting participants data:', participantsData);
      if (participantsData.participants) {
        setParticipants(participantsData.participants);
      } else if (Array.isArray(participantsData)) {
        setParticipants(participantsData);
      } else {
        console.log('No participants data found');
        setParticipants([]);
      }
    }
  }, [participantsData]);

  // Update organizer status when data is available
  useEffect(() => {
    if (user && collaborativePlan) {
      const organizer = (
        user.email === collaborativePlan.initiatorEmail ||
        user.id === collaborativePlan.ownerUserId
      );
      setIsOrganizer(organizer);
    } else {
      setIsOrganizer(false);
    }
  }, [user, collaborativePlan]);

  // Set votes data
  useEffect(() => {
    if (votesData) {
      console.log('Setting votes data:', votesData);
      if (votesData.votes) {
        setVotes(votesData.votes);
      } else if (Array.isArray(votesData)) {
        setVotes(votesData);
      } else {
        setVotes([]);
      }
    }
  }, [votesData]);

  // Vote mutation for handling destination votes
  const voteMutation = useMutation({
    mutationFn: async (voteData: any) => {
      // Ensure voter name and email are populated
      const votePayload = {
        ...voteData,
        voterName: voterName || user?.name || 'Anonymous',
        voterEmail: voterEmail || user?.email || 'anonymous@example.com'
      };

      console.log('Submitting vote with payload:', votePayload);

      const response = await apiRequest('POST', `/api/collaborative-trips/${shareCode}/votes`, votePayload);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`${response.status}: ${JSON.stringify(errorData)}`);
      }
      return response.json();
    },
    onSuccess: () => {
      // Refetch votes to update the UI
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/votes`] });
      toast({
        title: "Vote submitted!",
        description: "Your vote has been recorded successfully.",
      });
    },
    onError: (error: any) => {
      console.error('Vote submission error:', error);
      toast({
        title: "Failed to submit vote",
        description: "Please try again later.",
        variant: "destructive",
      });
    }
  });

  // Handle airport assignment
  const handleAssignAirport = (participantEmail: string, airport: string) => {
    console.log(`Assigned ${airport} to ${participantEmail}`);
    toast({
      title: "Airport Assigned",
      description: `${airport} has been assigned to this participant`,
    });
  };



  // Close voting mutation
  const closeVotingMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/collaborative-trips/${shareCode}/close-voting`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`${response.status}: ${JSON.stringify(errorData)}`);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });
      toast({
        title: "Voting Closed",
        description: "Voting has been closed. You can now select the final destination.",
      });
      setClosingVoting(false);
    },
    onError: (error: any) => {
      console.error('Close voting error:', error);
      toast({
        title: "Failed to close voting",
        description: "Please try again later.",
        variant: "destructive",
      });
      setClosingVoting(false);
    }
  });

  // Select destination mutation
  const selectDestinationMutation = useMutation({
    mutationFn: async (data: { destinationData: any }) => {
      const response = await apiRequest('POST', `/api/collaborative-trips/${shareCode}/select-destination`, data);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`${response.status}: ${JSON.stringify(errorData)}`);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });
      toast({
        title: "Destination Selected!",
        description: "The final destination has been selected for this trip.",
      });
      setSelectingDestination(false);
    },
    onError: (error: any) => {
      console.error('Select destination error:', error);
      toast({
        title: "Failed to select destination",
        description: "Please try again later.",
        variant: "destructive",
      });
      setSelectingDestination(false);
    }
  });

  // Set destinations from collaborative plan

  // Set destinations from collaborative plan
  useEffect(() => {
    if (collaborativePlan && collaborativePlan.searchResults) {
      console.log("Processing collaborative plan search results:", collaborativePlan.searchResults);

      try {
        let searchResults = collaborativePlan.searchResults;

        // Handle string JSON
        if (typeof searchResults === 'string') {
          searchResults = JSON.parse(searchResults);
        }

        // Extract destinations
        const destinationList = searchResults.destinations || [];

        // Handle different destination data structures
        const processedDestinations = destinationList.map((dest: any) => {
          if (dest.city && typeof dest.city === 'object') {
            return dest;
          }

          // Handle flat destination structure
          return {
            city: {
              id: dest.id || Math.random(),
              name: dest.name || dest.city,
              country: dest.country || 'Unknown',              thumbnailUrl: dest.thumbnailUrl || `https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop`
            },
            flights: dest.flights || [],
            hotels: dest.hotels || [],
            airports: dest.airports || []
          };
        });

        setDestinations(processedDestinations.length > 0 ? processedDestinations : []);

        console.log("Destinations loaded:", destinationList.length);
        console.log("Sample destination:", destinationList[0]);
        console.log("All destinations:", destinationList);
      } catch (e) {
        console.error('Error parsing search results:', e);
        setDestinations([]);
      }
    }
  }, [collaborativePlan]);

  // Check if user is authenticated and set voter info
  useEffect(() => {
    if (user) {
      setVoterName(user.name || '');
      setVoterEmail(user.email || '');
    }
  }, [user]);

  // Check if user has joined by looking for their email in participants
  useEffect(() => {
    if (!shareCode) return;

    const currentUserEmail = user?.email || voterEmail;
    if (!currentUserEmail) return;

    // Check if user has already joined this specific trip via localStorage
    const savedVoter = localStorage.getItem(`collaborativeTripVoter_${shareCode}`);
    if (savedVoter) {
      try {
        const voterData = JSON.parse(savedVoter);
        if (voterData.email === currentUserEmail) {
          setIsJoined(true);
          setVoterName(voterData.name);
          setVoterEmail(voterData.email);
          return;
        }
      } catch (e) {
        // Clear invalid data
        localStorage.removeItem(`collaborativeTripVoter_${shareCode}`);
      }
    }

    // Also check participants list if available
    if (participants && participants.length > 0) {
      const hasJoined = participants.some(participant => 
        participant.email === currentUserEmail ||
        participant.friendEmail === currentUserEmail
      );
      if (hasJoined && !isJoined) {
        setIsJoined(true);
      }
    }
  }, [participants, user?.email, voterEmail, shareCode]);

  // Check if user has voted
  useEffect(() => {
    if (!votes || votes.length === 0) return;

    const currentUserEmail = user?.email || voterEmail;
    if (!currentUserEmail) return;

    const userVoteCount = votes.filter(vote => 
      vote.voterEmail === currentUserEmail
    ).length;
    setHasVoted(userVoteCount > 0);
  }, [votes, user?.email, voterEmail]);

  // Set error states
  useEffect(() => {
    const errorMessage = planError?.message || participantsError?.message || votesError?.message;
    setError(errorMessage || null);
  }, [planError, participantsError, votesError]);

  // Auto-populate OAuth user data when available and handle auto-join
  useEffect(() => {
    if (!shareCode) return; // Exit early if no share code

    // Check if user has already joined this specific trip
    const savedVoter = localStorage.getItem(`collaborativeTripVoter_${shareCode}`);
    if (savedVoter) {
      try {
        const voterData = JSON.parse(savedVoter);
        if (voterData.name && voterData.email) {
          setVoterName(voterData.name);
          setVoterEmail(voterData.email);
          setIsJoined(true);
          console.log("Found existing voter data for this trip:", voterData);
          return; // Exit early if already joined
        }
      } catch (e) {
        console.error("Error parsing saved voter data:", e);
        localStorage.removeItem(`collaborativeTripVoter_${shareCode}`);
      }
    }

    // Set user data if available
    if (user && user.name && !voterName) {
      setVoterName(user.name);
    }
    if (user && user.email && !voterEmail) {
      setVoterEmail(user.email);
    }

    // Check if user should auto-join (OAuth user with complete profile)
    if (user && user.name?.trim() && user.email?.trim() && !isJoined) {
      // Double-check that they haven't already joined
      const latestSavedVoter = localStorage.getItem(`collaborativeTripVoter_${shareCode}`);
      if (!latestSavedVoter) {
        // Auto-join OAuth users with complete profiles
        const timer = setTimeout(() => {
          handleJoinTrip();
        }, 500); // Increased delay to ensure all state is initialized

        return () => clearTimeout(timer);
      }
    }
  }, [user, shareCode, isJoined]);

  // Join trip handler
  const handleJoinTrip = async () => {
    if (!shareCode) {
      toast({
        title: "Error",
        description: "No share code available",
        variant: "destructive",
      });
      return;
    }

    let nameToUse: string;
    let emailToUse: string;

    if (user) {
      // OAuth user - use their data or the manually entered data for missing fields
      nameToUse = user.name || voterName;
      emailToUse = user.email || voterEmail;
    } else {
      // Manual entry user
      nameToUse = voterName;
      emailToUse = voterEmail;
    }

    // Validate that we have all required information
    if (!nameToUse?.trim() || !emailToUse?.trim()) {
      toast({
        title: "Oops! We need a bit more info",
        description: user ? "Could you help us complete your profile below?" : "Please share your name and email so we can add you to the adventure!",
        variant: "default",
      });
      return;
    }

    try {
      // Post to the /participants endpoint
      const response = await apiRequest('POST', `/api/collaborative-trips/${shareCode}/participants`, {
        name: nameToUse,
        email: emailToUse,
      });

      if (!response.ok) {
        throw new Error(`Failed to join trip: ${response.status}`);
      }

      setIsJoined(true);
      setVoterName(nameToUse);
      setVoterEmail(emailToUse);

      localStorage.setItem(`collaborativeTripVoter_${shareCode}`, JSON.stringify({
        name: nameToUse,
        email: emailToUse,
        joinedAt: new Date().toISOString(),
      }));

      // Invalidate the participants query to refresh the list
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/participants`] });

      toast({
        title: "Welcome to the Trip!",
        description: "You can now vote on destinations and participate in planning.",
      });
    } catch (error) {
      console.error('Failed to join trip:', error);
      toast({
        title: "Failed to Join",
        description: "Could not join the trip. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Handler for closing voting (organizer only)
  const handleCloseVoting = async () => {
    if (!user || !collaborativePlan || collaborativePlan.ownerUserId !== user.id) {
      toast({
        title: "Error",
        description: "Only the trip organizer can close voting",
        variant: "destructive"
      });
      return;
    }

    setClosingVoting(true);
    try {
      const response = await apiRequest('POST', `/api/collaborative-trips/${shareCode}/close-voting`);

      if (response.ok) {
        queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });

        toast({
          title: "Voting Closed",
          description: "Voting has been closed. You can now select the final destination.",
        });
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to close voting');
      }
    } catch (error) {
      console.error('Error closing voting:', error);
      toast({
        title: "Error",
        description: `Failed to close voting: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: "destructive"
      });
    } finally {
      setClosingVoting(false);
    }
  };

  // Handler for selecting final destination (organizer only) - LEGACY
  const legacyHandleSelectDestination = async (destinationData: any) => {
    if (!user || !collaborativePlan || collaborativePlan.ownerUserId !== user.id) {
      toast({
        title: "Error",
        description: "Only the trip organizer can select the destination",
        variant: "destructive"
      });
      return;
    }

    setSelectingDestination(true);
    try {
      const response = await apiRequest('POST', `/api/collaborative-trips/${shareCode}/select-destination`, {
        destinationData
      });

      if (response.ok) {
        const result = await response.json();
        queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}`] });

        toast({
          title: "Destination Selected!",
          description: `${destinationData.name || destinationData.cityName} has been selected as the final destination.`,
        });

        // Navigate to destination details if available
        if (result.selectedDestination) {
          const destinationName = result.selectedDestination.name || result.selectedDestination.cityName;
          const destinationKey = `highflyve_destination_${destinationName.toLowerCase().replace(/\s+/g, '_')}`;
          localStorage.setItem(destinationKey, JSON.stringify(result.selectedDestination));
          navigate(`/destination-details/${destinationName}?selected=true`);
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to select destination');
      }
    } catch (error) {
      console.error('Error selecting destination:', error);
      toast({
        title: "Error",
        description: `Failed to select destination: ${error instanceof Error ? error.message : 'Unknown error'}`,
        variant: "destructive"
      });
    } finally {
      setSelectingDestination(false);
    }
  };

  // Loading state
  if ((planLoading || participantsLoading || votesLoading) && shareCode) {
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

  // Error state
  if (error || planError || (!collaborativePlan && shareCode && !planLoading)) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="text-red-600 flex items-center justify-center gap-2">
                <AlertCircle className="h-5 w-5" />
                Trip Not Found
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-gray-600">
                No collaborative trip found with this link.
              </p>
              <div className="bg-blue-50 p-3 rounded-lg text-sm text-blue-800">
                <p className="font-medium">Possible reasons:</p>
                <ul className="mt-1 space-y-1 text-left">
                  <li>• Share code may have expired</li>
                  <li>• Check the URL for typos</li>
                  <li>• Trip may have been deleted</li>
                </ul>
              </div>
              <Button onClick={() => navigate('/')} className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // No share code
  if (!shareCode) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max_w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <p className="text-gray-600">No trip information available</p>
              <Button onClick={() => navigate('/')} className="w-full mt-4">
                <ArrowLeft className="h-4 w-4mr-2" />
                Back to Home              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Join form
  if (!isJoined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl font-bold text-blue-600 flex items-center justify-center gap-2">
                <Users className="h-6 w-6" />
                {user && user.name ? `Welcome, ${user.name}!` : 'Join the Adventure!'}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-center mb-6">
                <p className="text-gray-600 text-lg">
                  🎉 You've been invited to help plan an amazing group trip!
                </p>
                <p className="text-gray-500 text-sm mt-2">
                  Vote on destinations, share preferences, and make this trip unforgettable together.
                </p>
              </div>

              <div className="space-y-4">
                {/* Show user info if authenticated and has complete info, otherwise show input fields */}
                {user && user.name && user.email ? (
                  <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-4 rounded-lg border border-blue-200">
                    <p className="text-sm text-blue-800 mb-2 font-medium">✨ Ready to join as:</p>
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full flex items-center justify-center shadow-md">
                        {user.profileImageUrl ? (
                          <img src={user.profileImageUrl} alt={user.name} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          <span className="text-white font-semibold">
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-blue-900">{user.name}</p>
                        <p className="text-sm text-blue-700">{user.email}</p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {user && (!user.name || !user.email) && (
                      <div className="bg-amber-50 p-3 rounded-lg border border-amber-200 mb-4">
                        <p className="text-sm text-amber-800 font-medium">
                          🔗 We see you're signed in! Just need a few details to get you started:
                        </p>
                      </div>
                    )}

                    {(!user || !user.name) && (
                      <div>
                        <Label htmlFor="voterName" className="text-gray-700 font-medium">What should we call you?</Label>
                        <Input
                          id="voterName"
                          type="text"
                          value={voterName}
                          onChange={(e) => setVoterName(e.target.value)}
                          placeholder="Your name here..."
                          className="mt-1 border-gray-300 focus:border-blue-400"
                        />
                      </div>
                    )}

                    {(!user || !user.email) && (
                      <div>
                        <Label htmlFor="voterEmail" className="text-gray-700 font-medium">Your email address</Label>
                        <Input
                          id="voterEmail"
                          type="email"
                          value={voterEmail}
                          onChange={(e) => setVoterEmail(e.target.value)}
                          placeholder="your.email@example.com"
                          className="mt-1 border-gray-300 focus:border-blue-400"
                        />
                      </div>
                    )}
                  </div>
                )}

                <Button
                  onClick={handleJoinTrip}
                  className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105"
                  disabled={(() => {
                    // If user is authenticated and has complete info, enable button
                    if (user && user.name?.trim() && user.email?.trim()) return false;

                    // If user is not authenticated, check manual inputs
                    if (!user) return !voterName?.trim() || !voterEmail?.trim();

                    // If user is authenticated but missing info, check what's needed
                    const nameToUse = user?.name || voterName;
                    const emailToUse = user?.email || voterEmail;
                    return !nameToUse?.trim() || !emailToUse?.trim();
                  })()}
                >
                  🚀 Let's Plan This Trip Together!
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Main trip interface
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      <BackgroundSlideshow />
      <div className="relative min-h-screen py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-8">
            <Button
              onClick={() => {
                // Smart routing - go back to the page that referred us
                const referrer = localStorage.getItem('highflyve_referrer');
                if (referrer && referrer !== window.location.pathname) {
                  localStorage.removeItem('highflyve_referrer');
                  navigate(referrer);
                } else {
                  navigate('/');
                }
              }}
              variant="outline"
              className="mb-4 bg-white/90 backdrop-blur-sm hover:bg-white/80"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              {localStorage.getItem('highflyve_referrer') ? 'Back' : 'Back to Home'}
            </Button>

            <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
              <CardHeader className="text-center">
                <CardTitle className="text-3xl font-bold text-blue-600 flex items-center justify-center gap-2">
                  <Plane className="h-8 w-8" />
                  Collaborative Trip Planning
                </CardTitle>
                <p className="text-gray-600 mt-2">
                  Vote on destinations and help plan the perfect group trip!
                </p>
                {/* Show departure cities in header */}
                {(() => {
                  try {
                    const searchResults = collaborativePlan?.searchResults ? JSON.parse(collaborativePlan.searchResults) : null;
                    const departureCities = searchResults?.departureCities || [];
                    if (departureCities.length > 0) {
                      const cityNames = departureCities.map((city: string) => city.split(',')[0].trim());
                      return (
                        <div className="mt-3 p-3 bg-blue-50 rounded-lg">
                          <p className="text-sm text-blue-700 font-medium">
                            ✈️ Starting from: <span className="text-blue-900">{cityNames.join(', ')}</span>
                          </p>
                        </div>
                      );
                    }
                    return null;
                  } catch (e) {
                    return null;
                  }
                })()}
              </CardHeader>
            </Card>
          </div>

          {/* Tabbed Interface for Airport Assignment and Trip Info */}
          <div className="mb-8">
            <Tabs defaultValue="airports" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-white/90 backdrop-blur-sm">
                <TabsTrigger value="airports" className="flex items-center gap-2">
                  <Plane className="h-4 w-4" />
                  Starting Airports
                </TabsTrigger>
                <TabsTrigger value="trip-info" className="flex items-center gap-2">
                  <Info className="h-4 w-4" />
                  Trip Information
                </TabsTrigger>
              </TabsList>

              <TabsContent value="airports" className="mt-6">
                {(() => {
                  try {
                    // Extract departure airports from search data with better error handling
                    let searchResults = null;
                    if (collaborativePlan?.searchResults) {
                      if (typeof collaborativePlan.searchResults === 'string') {
                        searchResults = JSON.parse(collaborativePlan.searchResults);
                      } else if (typeof collaborativePlan.searchResults === 'object') {
                        searchResults = collaborativePlan.searchResults;
                      }
                    }

                    const departureCities = searchResults?.departureCities || [];
                    const airports = departureCities.map((city: string) => {
                      // Clean city name and extract airport code if present
                      const match = city.match(/\(([^)]+)\)$/);
                      return match ? match[1] : city;
                    });

                    return airports.length > 0 && participants.length > 0 ? (
                      <AirportAssignment 
                        airports={airports}
                        participants={participants}
                        onAssignAirport={handleAssignAirport}
                      />
                    ) : (
                      <Card className="bg-white/95 backdrop-blur-sm">
                        <CardContent className="p-8 text-center">
                          <Plane className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-600">No departure airports available</p>
                          <p className="text-sm text-gray-400 mt-2">
                            Airport assignments will appear here when participants join
                          </p>
                        </CardContent>
                      </Card>
                    );
                  } catch (e) {
                    console.error('Error parsing search data for airports:', e);
                    return (
                      <Card className="bg-white/95 backdrop-blur-sm">
                        <CardContent className="p-8 text-center">
                          <AlertCircle className="h-12 w-12 text-red-300 mx-auto mb-4" />
                          <p className="text-gray-600">Unable to load airport information</p>
                        </CardContent>
                      </Card>
                    );
                  }
                })()}
              </TabsContent>

              <TabsContent value="trip-info" className="mt-6">
                <Card className="bg-white/95 backdrop-blur-sm shadow-lg">
                  <CardHeader>
                    <CardTitle className="text-xl text-gray-800 flex items-center gap-2">
                      <Info className="h-5 w-5" />
                      Trip Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Share Code</p>
                        <p className="font-mono text-sm bg-gray-100 px-2 py-1 rounded">
                          {shareCode}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Status</p>
                        <Badge variant="outline" className="mt-1">
                          {collaborativePlan?.status || 'Active'}
                        </Badge>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Starting Cities</p>
                        <p className="font-semibold text-green-600">
                          {(() => {
                            try {
                              // Try to get departure cities from searchResults first
                              let departureCities = [];

                              if (collaborativePlan?.searchResults) {
                                let searchResults = collaborativePlan.searchResults;
                                if (typeof searchResults === 'string') {
                                  searchResults = JSON.parse(searchResults);
                                }
                                departureCities = searchResults?.departureCities || [];
                              }

                              // If no departure cities in searchResults, try searchData
                              if (departureCities.length === 0 && collaborativePlan?.searchData) {
                                let searchData = collaborativePlan.searchData;
                                if (typeof searchData === 'string') {
                                  searchData = JSON.parse(searchData);
                                }
                                if (searchData?.departureCities) {
                                  departureCities = searchData.departureCities.map((cityData: any) => 
                                    typeof cityData === 'string' ? cityData : cityData.city
                                  );
                                }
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

                              return departureCitiesDisplay || 'Not specified';
                            } catch (e) {
                              return 'Not specified';
                            }
                          })()}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Destinations Found</p>
                        <p className="font-semibold text-blue-600">
                          {destinations.length} destinations
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Joined as</p>
                        <p className="font-semibold">{voterName}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Participants</p>
                        <p className="font-semibold text-purple-600">
                          {participants.length} joined
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

           {/* Joined Participants */}
          {/* 
           <div className="mb-8">
            <Card className="bg-white/95 backdrop-blur-sm shadow-lg">
              <CardHeader>
                <CardTitle className="text-xl text-gray-800 flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Joined Participants ({Array.isArray(participantsData?.participants) ? participantsData?.participants.length : 0})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {Array.isArray(participantsData?.participants) && participantsData?.participants.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {participantsData?.participants.map((participant: any, index: number) => {
                      const participantName = participant.friendName || participant.name || 'Unknown';
                      const participantEmail = participant.friendEmail || participant.email || 'No email';
                      const isOrganizer = participant.role === 'admin' || 
                                        participantEmail === collaborativePlan?.initiatorEmail ||
                                        participantName === collaborativePlan?.initiatorName;

                      return (
                        <div key={participantEmail || participant.id || index} className="flex items-center space-x-3 bg-gradient-to-r from-blue-50 to-purple-50 p-3 rounded-lg border border-blue-200">
                          <Avatar className="w-10 h-10 shadow-md">
                            <AvatarImage src={participant.profileImageUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${participantName}`} />
                            <AvatarFallback className="text-sm bg-gradient-to-r from-blue-400 to-purple-400 text-white font-semibold">
                              {participantName.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <div className="font-medium text-gray-800">{participantName}</div>
                              {isOrganizer && (
                                <Badge variant="secondary" className="text-xs bg-yellow-100 text-yellow-800">
                                  Organizer
                                </Badge>
                              )}
                            </div>
                            <div className="text-xs text-gray-500">
                              {participantEmail && participantEmail.length > 20 
                                ? participantEmail.substring(0, 20) + '...' 
                                : participantEmail}
                            </div>
                          </div>
                          <CheckCircle className="w-4 h-4 text-green-500" />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <div className="w-20 h-20 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                      <Users className="w-10 h-10 text-gray-300" />
                    </div>
                    <p className="text-lg font-medium text-gray-600">No participants yet</p>
                    <p className="text-sm text-gray-400 mt-1">Share the trip link to get started!</p>
                    <div className="mt-4 p-3 bg-blue-50 rounded-lg inline-block">
                      <p className="text-xs text-blue-600 font-mono">Share Code: {shareCode}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          */}
          {/* Organizer Controls */}
          {isOrganizer && collaborativePlan?.status === 'active' && (
            <div className="mb-8">
              <Card className="bg-gradient-to-r from-amber-50 to-orange-50 border-amber-200 shadow-lg">
                <CardHeader>
                  <CardTitle className="text-xl text-amber-800 flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Organizer Controls
                  </CardTitle>
                  <p className="text-amber-700 text-sm">
                    As the trip organizer, you can close voting and select the final destination
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button
                      onClick={() => {
                        setClosingVoting(true);
                        closeVotingMutation.mutate();
                      }}
                      disabled={closingVoting || closeVotingMutation.isPending}
                      className="bg-orange-600 hover:bg-orange-700 flex-1"
                    >
                      {closeVotingMutation.isPending ? 'Closing...' : 'Close Voting'}
                    </Button>
                    <div className="text-center sm:text-left">
                      <p className="text-sm text-amber-700">
                        Current votes: {votes.length} • Participants: {participants.length}
                      </p>
                    </div>
                  </div>

                  {votes.length > 0 && (
                    <div className="bg-white/50 p-4 rounded-lg">
                      <h4 className="font-medium text-amber-800 mb-2">Voting Summary</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
                        {destinations.map((dest: any, index: number) => {
                          const destName = dest.city?.name || dest.name || dest.cityName;
                          console.log('Destination for voting summary:', destName, dest);

                          const destVotes = votes.filter((vote: any) => {
                            const voteDest = vote.destinationData;
                            console.log('Checking vote:', vote, 'voteDest:', voteDest, 'destName:', destName);
                            return (
                              voteDest?.name === destName ||
                              voteDest?.cityName === destName ||
                              voteDest?.city === destName ||
                              vote.destinationName === destName
                            );
                          });
                          console.log('Found votes for', destName, ':', destVotes);
                          const likeVotes = destVotes.filter((vote: any) => vote.voteType === 'like').length;

                          return (
                            <div key={index} className="bg-white p-2 rounded border">
                              <div className="font-medium text-gray-800 truncate">
                                {destName}
                              </div>
                              <div className="text-amber-600 text-xs">
                                {likeVotes} votes
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Destinations */}
          <div className="mb-8">
            <Card className="bg-white/95 backdrop-blur-sm shadow-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl text-gray-800 flex items-center gap-2">
                      <Vote className="h-5 w-5" />
                      Vote on Destinations ({destinations.length} found)
                    </CardTitle>
                    {isOrganizer && (
                      <p className="text-sm text-gray-600 mt-2">
                        Voting is currently {collaborativePlan?.status === 'voting_closed' ? 'closed' : 'open'}
                      </p>
                    )}
                  </div>

                  {/* Close Voting Button for Organizers */}
                  {isOrganizer && collaborativePlan?.status !== 'voting_closed' && collaborativePlan?.status !== 'destination_selected' && (
                    <Button
                      onClick={() => closeVotingMutation.mutate()}
                      disabled={closingVoting}
                      variant="outline"
                      size="sm"
                      className="bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100"
                    >
                      <StopCircle className="h-4 w-4 mr-2" />
                      {closingVoting ? 'Closing...' : 'Close Voting'}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {destinations.length > 0 ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
                    {destinations.map((destination, index) => (
                      <DestinationVotingCard
                        key={`${destination.name || destination.cityName || destination.city}-${index}`}
                        destination={destination}
                        votes={votes}
                        onVote={voteMutation.mutate}
                        voterName={voterName}
                        isSubmitting={voteMutation.isPending}
                        maxVotesPerUser={3}
                        collaborativePlan={collaborativePlan}
                        user={user}
                        onSelectDestination={(destination) => {
                          if (isOrganizer) {
                            setSelectingDestination(true);
                            selectDestinationMutation.mutate({
                              destinationData: destination
                            });
                          }
                        }}
                        selectingDestination={selectingDestination}
                        isOrganizer={isOrganizer}
                        votingClosed={collaborativePlan?.status === 'voting_closed'}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-gray-500">No destinations available for voting</p>
                    <p className="text-sm text-gray-400 mt-2">
                      Destinations will appear here once the search results are processed.
                    </p>
                    <div className="mt-4 text-xs text-gray-400">
                      <p>Debug info: {collaborativePlan ? 'Plan loaded' : 'No plan'}</p>
                      <p>Search results: {collaborativePlan?.searchResults ? 'Present' : 'Missing'}</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}