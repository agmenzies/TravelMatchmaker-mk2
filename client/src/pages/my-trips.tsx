
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TravelHeader } from "@/components/travel-header";
import { BackgroundSlideshow } from "@/components/background-slideshow";
import { useAuth } from "@/hooks/useAuth";
import { 
  ArrowLeft, 
  Settings, 
  Users, 
  Vote, 
  Calendar,
  MapPin,
  Eye,
  AlertCircle
} from "lucide-react";

export default function MyTrips() {
  const [, setLocation] = useLocation();
  const { user, isAuthenticated } = useAuth();

  // Fetch user's collaborative trips
  const { data: trips = [], isLoading } = useQuery({
    queryKey: ['/api/user/collaborative-trips'],
    enabled: !!isAuthenticated,
  });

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
                You need to be signed in to view your trips.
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <TravelHeader />
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading your trips...</p>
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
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
                <CardTitle className="text-2xl font-bold text-blue-600 flex items-center gap-2">
                  <Settings className="h-6 w-6" />
                  My Collaborative Trips
                </CardTitle>
                <p className="text-gray-600">Manage your shared travel plans and voting</p>
              </CardHeader>
            </Card>
          </div>

          {/* Trips List */}
          {trips.length === 0 ? (
            <Card className="bg-white/95 backdrop-blur-sm shadow-xl">
              <CardContent className="p-8 text-center">
                <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Trips Yet</h3>
                <p className="text-gray-600 mb-6">
                  You haven't organized any collaborative trips yet. Start planning your first group adventure!
                </p>
                <Button 
                  onClick={() => setLocation('/')}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Plan a Trip
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trips.map((trip: any) => (
                <Card key={trip.id} className="bg-white/95 backdrop-blur-sm shadow-xl hover:shadow-2xl transition-shadow">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg font-semibold truncate">
                        {trip.title}
                      </CardTitle>
                      <Badge className={getStatusColor(trip.status)}>
                        {getStatusText(trip.status)}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 line-clamp-2">
                      {trip.description || "Group travel planning in progress"}
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Users className="h-4 w-4" />
                        <span>{trip._count?.members || 0} participants</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Vote className="h-4 w-4" />
                        <span>{trip._count?.votes || 0} votes cast</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Calendar className="h-4 w-4" />
                        <span>Created {new Date(trip.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    
                    <div className="flex gap-2 mt-4">
                      <Button
                        onClick={() => setLocation(`/trip-management/${trip.shareCode}`)}
                        className="flex-1"
                        size="sm"
                      >
                        <Settings className="h-4 w-4 mr-2" />
                        Manage
                      </Button>
                      <Button
                        onClick={() => setLocation(`/shared-trip/${trip.shareCode}`)}
                        variant="outline"
                        size="sm"
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        View
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
