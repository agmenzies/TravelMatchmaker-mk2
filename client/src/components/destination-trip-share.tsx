import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Share2, 
  Users, 
  Link2, 
  CheckCircle, 
  Clock, 
  Copy, 
  UserPlus, 
  MapPin,
  Plane,
  LogIn
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { DestinationResult } from "@/lib/types";
import { useAuth } from "@/hooks/useAuth";

interface DestinationTripShareProps {
  destination: DestinationResult;
  className?: string;
}

export function DestinationTripShare({ destination, className }: DestinationTripShareProps) {
  const [friendName, setFriendName] = useState("");
  const [friendEmail, setFriendEmail] = useState("");
  const [isExpanded, setIsExpanded] = useState(false);
  const [shareCode, setShareCode] = useState<string | null>(null);
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading } = useAuth();

  // Create collaborative trip for destination
  const createTripMutation = useMutation({
    mutationFn: async (data: { 
      destination: DestinationResult;
      friendName?: string;
      friendEmail?: string;
    }) => {
      const response = await apiRequest("POST", "/api/collaborative-trips/create-destination-trip", {
        destination: data.destination,
        title: `Trip to ${data.destination.city.name}`,
        description: `Collaborative trip planning for ${data.destination.city.name}`,
        friendName: data.friendName,
        friendEmail: data.friendEmail
      });
      return response.json();
    },
    onSuccess: (data) => {
      setShareCode(data.shareCode);
      toast({
        title: "Trip Created Successfully",
        description: "Your collaborative trip has been created. Share the link with friends to track bookings!",
        variant: "default",
      });
    },
    onError: (error) => {
      console.error("Failed to create trip:", error);
      toast({
        title: "Error",
        description: "Failed to create collaborative trip. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Get trip participants and booking status
  const { data: tripData } = useQuery({
    queryKey: ["/api/collaborative-trips/destination-trip", shareCode],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/collaborative-trips/destination-trip/${shareCode}`);
      return response.json();
    },
    enabled: !!shareCode,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const handleCreateTrip = () => {
    // Check authentication first with friendly nudge
    if (!isAuthenticated) {
      if (isLoading) return; // Wait for auth check to complete
      
      toast({
        title: "Ready to collaborate? 🌟",
        description: "Sign in to create shared destination trips with friends and track bookings together!",
      });
      return;
    }

    const tripData = {
      destination,
      friendName: friendName.trim() || undefined,
      friendEmail: friendEmail.trim() || undefined
    };

    createTripMutation.mutate(tripData);
  };

  const handleCopyLink = () => {
    if (shareCode) {
      const shareUrl = `${window.location.origin}/destination-trip/${shareCode}`;
      navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Link Copied",
        description: "Share link has been copied to clipboard",
        variant: "default",
      });
    }
  };

  const renderParticipantStatus = (participant: any): JSX.Element => {
    const isJoined = participant.hasJoined || participant.bookingConfirmed;
    const name = participant.name || participant.friendName || 'Anonymous';
    const email = participant.email || participant.friendEmail || '';

    // Add null check for name
    const firstLetter = name && name.length > 0 ? name.charAt(0).toUpperCase() : 'A';

    return (
      <div key={participant.id || email || Math.random()} className="flex items-center space-x-2 p-2 bg-gray-50 rounded-lg">
        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-sm font-semibold">
          {firstLetter}
        </div>
        <div className="flex-1">
          <div className="font-medium text-sm">{name}</div>
          <div className="text-xs text-gray-500">{email}</div>
        </div>
        <div className="text-xs">
          {isJoined ? (
            <Badge variant="default" className="bg-green-100 text-green-800">
              Joined
            </Badge>
          ) : (
            <Badge variant="outline" className="text-gray-600">
              Pending
            </Badge>
          )}
        </div>
      </div>
    );
  };

  // Show friendly sign-in nudge if not authenticated
  if (!isLoading && !isAuthenticated) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100">
                <MapPin className="h-6 w-6 text-blue-600" />
              </div>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                Share Trip to {destination.city.name}
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                Create collaborative destination trips to track bookings with friends
              </p>
            </div>
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <LogIn className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="text-left">
                  <h4 className="font-medium text-blue-900">Sign in to create destination trips</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    Share this specific destination with friends so you can:
                  </p>
                  <ul className="text-sm text-blue-700 mt-2 space-y-1">
                    <li>• Create shared booking links for this destination</li>
                    <li>• Track who's booked flights and accommodation</li>
                    <li>• Coordinate departure cities and travel dates</li>
                    <li>• Get real-time booking confirmations</li>
                  </ul>
                </div>
              </div>
            </div>
            
            <Button 
              onClick={() => window.location.href = "/api/login"}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              <LogIn className="h-4 w-4 mr-2" />
              Sign In to Share Destination
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!isExpanded && !shareCode) {
    return (
      <Card className={className}>
        <CardContent className="p-4">
          <Button
            onClick={() => setIsExpanded(true)}
            className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white"
          >
            <Share2 className="w-4 h-4 mr-2" />
            Share Trip with Friends
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Users className="w-5 h-5 text-blue-500" />
          <span>Collaborative Trip to {destination.city.name}</span>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {!shareCode ? (
          <>
            <div className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-semibold text-blue-900 mb-2">How it works:</h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Create a shared trip link for {destination.city.name}</li>
                  <li>• Friends can join using the link and set their departure city</li>
                  <li>• Track who books flights and hotels in real-time</li>
                  <li>• No voting needed - just booking coordination</li>
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="friendName">Friend's Name (Optional)</Label>
                  <Input
                    id="friendName"
                    placeholder="Enter friend's name"
                    value={friendName}
                    onChange={(e) => setFriendName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="friendEmail">Friend's Email (Optional)</Label>
                  <Input
                    id="friendEmail"
                    placeholder="Enter friend's email"
                    value={friendEmail}
                    onChange={(e) => setFriendEmail(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="flex space-x-2">
              <Button 
                onClick={handleCreateTrip}
                disabled={createTripMutation.isPending}
                className="flex-1 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                {createTripMutation.isPending ? "Creating..." : "Create Trip"}
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setIsExpanded(false)}
              >
                Cancel
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="flex items-center space-x-2 mb-2">
                <CheckCircle className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-green-900">Trip Created Successfully!</span>
              </div>
              <p className="text-sm text-green-800 mb-3">
                Share this link with friends to coordinate your trip to {destination.city.name}
              </p>

              <div className="flex items-center space-x-2">
                <Input
                  value={`${window.location.origin}/destination-trip/${shareCode}`}
                  readOnly
                  className="bg-white"
                />
                <Button onClick={handleCopyLink} variant="outline" size="sm">
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {tripData && (
              <div>
                <h4 className="font-semibold mb-3 flex items-center">
                  <Users className="w-4 h-4 mr-2" />
                  Trip Participants ({tripData.participants?.length || 0})
                </h4>

                {tripData.participants?.length > 0 ? (
                  <div className="space-y-3">
                    {tripData.participants.filter(participant => participant).map((participant: any, index: number) => (
                      <div key={index}>
                        {renderParticipantStatus(participant)}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                    <p>No participants yet. Share the link to get started!</p>
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 border-t">
              <div className="flex items-center justify-between text-sm text-gray-500">
                <div className="flex items-center space-x-1">
                  <Link2 className="w-4 h-4" />
                  <span>Share Code: {shareCode}</span>
                </div>
                <div>
                  Active for 7 days
                </div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}