import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  MapPin, 
  Users, 
  Plane, 
  Building, 
  CheckCircle, 
  Clock, 
  DollarSign,
  User,
  Calendar,
  Star
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { TravelHeader } from "@/components/travel-header";
import TripBookingLink from "@/components/trip-booking-link";
import { getCurrency } from "@/lib/utils";

export default function DestinationTrip() {
  const { shareCode } = useParams<{ shareCode: string }>();
  const [participantName, setParticipantName] = useState("");
  const [participantEmail, setParticipantEmail] = useState("");
  const [startingPoint, setStartingPoint] = useState("");
  const [hasJoined, setHasJoined] = useState(false);
  const { toast } = useToast();

  // Get trip details
  const { data: tripData, isLoading, error } = useQuery({
    queryKey: ["/api/collaborative-trips/destination-trip", shareCode],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/collaborative-trips/destination-trip/${shareCode}`);
      return response.json();
    },
    enabled: !!shareCode,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Join trip mutation
  const joinTripMutation = useMutation({
    mutationFn: async (data: {
      name: string;
      email: string;
      startingPoint: string;
    }) => {
      const response = await apiRequest("POST", `/api/collaborative-trips/join-destination-trip`, {
        shareCode,
        ...data
      });
      return response.json();
    },
    onSuccess: () => {
      setHasJoined(true);
      toast({
        title: "Joined Trip Successfully",
        description: "You're now part of the collaborative trip! Book your travel to coordinate with the group.",
        variant: "default",
      });
    },
    onError: (error) => {
      console.error("Failed to join trip:", error);
      toast({
        title: "Error",
        description: "Failed to join the trip. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Track flight booking
  const trackFlightBookingMutation = useMutation({
    mutationFn: async (bookingData: any) => {
      const response = await apiRequest("POST", `/api/collaborative-trips/track-booking`, {
        shareCode,
        type: "flight",
        ...bookingData
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Flight Booking Tracked",
        description: "Your flight booking has been shared with the group",
        variant: "default",
      });
    },
  });

  const handleJoinTrip = () => {
    if (!participantName.trim() || !participantEmail.trim() || !startingPoint.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    joinTripMutation.mutate({
      name: participantName.trim(),
      email: participantEmail.trim(),
      startingPoint: startingPoint.trim()
    });
  };

  const handleFlightBooking = (flight: any) => {
    trackFlightBookingMutation.mutate({
      participantName,
      participantEmail,
      flightDetails: flight,
      startingPoint
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <TravelHeader />
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (error || !tripData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <TravelHeader />
        <div className="flex items-center justify-center min-h-[50vh]">
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <CardTitle>Trip Not Found</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600 text-center">
                The trip link may have expired or is invalid.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const { destination, participants = [] } = tripData;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <TravelHeader />

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Trip Header */}
        <Card className="mb-8 bg-gradient-to-r from-blue-500 to-purple-500 text-white">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center space-x-2">
              <MapPin className="w-8 h-8" />
              <span>Collaborative Trip to {destination.city.name}</span>
            </CardTitle>
            <p className="text-blue-100">
              Coordinate your travel plans with friends and track bookings in real-time
            </p>
          </CardHeader>
        </Card>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Join Trip Section */}
            {!hasJoined && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <User className="w-5 h-5" />
                    <span>Join the Trip</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="name">Your Name *</Label>
                      <Input
                        id="name"
                        placeholder="Enter your name"
                        value={participantName}
                        onChange={(e) => setParticipantName(e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Your Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="Enter your email"
                        value={participantEmail}
                        onChange={(e) => setParticipantEmail(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="startingPoint">Your Starting Point *</Label>
                    <Input
                      id="startingPoint"
                      placeholder="e.g., London, New York, Paris"
                      value={startingPoint}
                      onChange={(e) => setStartingPoint(e.target.value)}
                    />
                  </div>
                  <Button 
                    onClick={handleJoinTrip}
                    disabled={joinTripMutation.isPending}
                    className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white"
                  >
                    {joinTripMutation.isPending ? "Joining..." : "Join Trip"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Destination Details */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <MapPin className="w-5 h-5" />
                  <span>{destination.city.name}, {destination.city.country}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Flight Options */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4 flex items-center">
                      <Plane className="w-5 h-5 mr-2" />
                      Flight Options
                    </h3>
                    <div className="space-y-3">
                      {destination.flights?.map((flight: any, index: number) => (
                        <div key={index} className="border rounded-lg p-4">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <div className="font-medium">From {flight.from}</div>
                              <div className="text-sm text-gray-600">
                                Duration: {flight.duration}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-bold text-green-600">
                                {getCurrency(flight.from)}{flight.price}
                              </div>
                              <div className="text-xs text-gray-500">per person</div>
                            </div>
                          </div>

                          <div className="flex justify-between items-center">
                            <div className="text-sm text-gray-600">
                              {flight.from} → {destination.city.name}
                            </div>
                            <div className="space-x-2">
                              <TripBookingLink 
                                fromCity={flight.from}
                                toCity={destination.city.name}
                                onBookingClick={() => handleFlightBooking(flight)}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Hotel Options */}
                  {destination.hotels?.length > 0 && (
                    <div>
                      <h3 className="text-lg font-semibold mb-4 flex items-center">
                        <Building className="w-5 h-5 mr-2" />
                        Hotel Options
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {destination.hotels.slice(0, 4).map((hotel: any, index: number) => (
                          <div key={index} className="border rounded-lg p-4">
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <div className="font-medium">{hotel.name}</div>
                                <div className="text-sm text-gray-600">{hotel.brand}</div>
                              </div>
                              <div className="flex items-center">
                                <Star className="w-4 h-4 text-yellow-500 mr-1" />
                                <span className="text-sm">{hotel.rating || 4.5}</span>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-lg font-bold text-green-600">
                                {getCurrency(destination.city.name)}{hotel.price || 150}
                              </div>
                              <div className="text-xs text-gray-500">per night</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Participants Sidebar */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Users className="w-5 h-5" />
                  <span>Trip Participants ({participants.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {participants.length > 0 ? (
                  <div className="space-y-3">
                    {participants.map((participant: any, index: number) => (
                      <div key={index} className="p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                              <span className="text-white text-sm font-medium">
                                {((participant.friendName || participant.name) ? 
                                  (participant.friendName || participant.name).charAt(0).toUpperCase() : 
                                  'U')}
                              </span>
                            </div>
                            <div>
                              <div className="font-medium text-sm">{participant.friendName || participant.name || 'Unknown'}</div>
                              <div className="text-xs text-gray-500">{participant.friendEmail || participant.email || ''}</div>
                            </div>
                          </div>
                          {participant.isCreator && (
                            <Badge variant="secondary" className="text-xs">
                              Creator
                            </Badge>
                          )}
                        </div>

                        {participant.startingPoint && (
                          <div className="text-xs text-gray-600 flex items-center mb-2">
                            <MapPin className="w-3 h-3 mr-1" />
                            From {participant.startingPoint}
                          </div>
                        )}

                        <div className="flex items-center justify-between">
                          <div className="flex space-x-2">
                            {participant.flightBookings?.length > 0 ? (
                              <Badge variant="default" className="bg-green-100 text-green-800 text-xs">
                                <Plane className="w-3 h-3 mr-1" />
                                Flight Booked
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-500 text-xs">
                                <Clock className="w-3 h-3 mr-1" />
                                No Flight
                              </Badge>
                            )}

                            {participant.hotelBookings?.length > 0 ? (
                              <Badge variant="secondary" className="bg-blue-100 text-blue-800 text-xs">
                                Hotel Booked
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-500 text-xs">
                                No Hotel
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    <p className="text-sm">No participants yet</p>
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