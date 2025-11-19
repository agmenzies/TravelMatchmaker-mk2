import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DestinationVoting } from "@/components/destination-voting";
import { VotingSummary } from "@/components/voting-summary";
import { FlightBookingAnalytics } from "@/components/flight-booking-analytics";
import { DestinationCard } from "@/components/destination-card";
import { BackgroundSlideshow } from "@/components/background-slideshow";
import { Users, ArrowLeft, Vote, BarChart3, Plane } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function SharedPlan() {
  const [, navigate] = useLocation();
  const params = useParams();
  const [shareCode, setShareCode] = useState("");
  const [voterName, setVoterName] = useState("");
  const [voterEmail, setVoterEmail] = useState("");
  const [isJoined, setIsJoined] = useState(false);
  const [activeTab, setActiveTab] = useState<"destinations" | "voting" | "analytics">("destinations");
  const { toast } = useToast();

  // Get share code from URL parameters or localStorage
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const codeFromUrl = urlParams.get('code');
    const codeFromStorage = localStorage.getItem('collaborativeTripCode');
    
    // Extract share code from URL path (e.g., /shared/trip-123456 or /shared-trip/123456)
    const pathShareCode = params.shareCode || window.location.pathname.split('/').pop();

    if (pathShareCode && pathShareCode.startsWith('trip-')) {
      setShareCode(pathShareCode);
    } else if (codeFromUrl) {
      setShareCode(codeFromUrl);
    } else if (codeFromStorage) {
      setShareCode(codeFromStorage);
    }
  }, [params]);

  // Fetch collaborative travel plan data
  const { data: collaborativePlan, isLoading: planLoading } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}`],
    enabled: !!shareCode,
  });

  // Get destinations from localStorage if available
  const [destinations, setDestinations] = useState<any[]>([]);
  useEffect(() => {
    const storedResults = localStorage.getItem('searchResults');
    if (storedResults) {
      try {
        const parsed = JSON.parse(storedResults);
        setDestinations(parsed.destinations || []);
      } catch (e) {
        console.error('Error parsing stored results:', e);
      }
    }
  }, []);

  const handleJoinTrip = () => {
    if (!voterName.trim() || !voterEmail.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter your name and email to join the trip",
        variant: "destructive",
      });
      return;
    }

    setIsJoined(true);
    localStorage.setItem('collaborativeTripVoter', JSON.stringify({
      name: voterName,
      email: voterEmail,
      joinedAt: new Date().toISOString(),
    }));

    toast({
      title: "Welcome to the Trip!",
      description: "You can now vote on destinations and view group analytics",
    });
  };

  if (!shareCode) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="flex items-center justify-center space-x-2">
                <Users className="h-6 w-6 text-blue-600" />
                <span>Join Collaborative Trip</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="shareCode">Trip Code</Label>
                <Input
                  id="shareCode"
                  placeholder="Enter trip code..."
                  value={shareCode}
                  onChange={(e) => setShareCode(e.target.value)}
                />
              </div>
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

  if (planLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardContent className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p>Loading collaborative trip...</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!collaborativePlan) {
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

  if (!isJoined) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
        <BackgroundSlideshow />
        <div className="relative min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm shadow-xl">
            <CardHeader className="text-center">
              <CardTitle className="flex items-center justify-center space-x-2">
                <Users className="h-6 w-6 text-blue-600" />
                <span>Join Collaborative Trip</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold text-blue-900 mb-2">
                  {collaborativePlan.title}
                </h3>
                <p className="text-blue-800 text-sm">
                  {collaborativePlan.description}
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <Label htmlFor="voterName">Your Name</Label>
                  <Input
                    id="voterName"
                    placeholder="Enter your name..."
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="voterEmail">Your Email</Label>
                  <Input
                    id="voterEmail"
                    type="email"
                    placeholder="Enter your email..."
                    value={voterEmail}
                    onChange={(e) => setVoterEmail(e.target.value)}
                  />
                </div>
              </div>

              <Button onClick={handleJoinTrip} className="w-full">
                Join Trip & Start Voting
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50">
      <BackgroundSlideshow />
      <header className="bg-white bg-opacity-95 backdrop-blur-sm shadow-lg py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center">
              <img 
                src="/logo_1752242433190.png" 
                alt="High Flyve Logo" 
                className="h-12 w-auto mr-3"
              />
              <h1 className="text-2xl font-bold text-gradient-primary">
                Shared Travel Plan
              </h1>
            </div>
            <nav className="hidden md:flex space-x-6">
              <a href="/" className="text-gray-700 hover:text-electric-blue transition-colors font-medium">Search</a>
              <a href="#" className="text-gray-700 hover:text-vibrant-purple transition-colors font-medium">My Trips</a>
              <a href="#" className="text-gray-700 hover:text-emerald-green transition-colors font-medium">Help</a>
            </nav>
            <div className="flex items-center space-x-4">
              <AuthHeader />
            </div>
          </div>
        </div>
      </header>
      <div className="relative min-h-screen p-4">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <Button onClick={() => navigate('/')} variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
              <Badge variant="outline" className="px-3 py-1">
                Trip Code: {shareCode}
              </Badge>
            </div>

            <Card className="bg-white/95 backdrop-blur-sm shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Users className="h-6 w-6 text-blue-600" />
                  <span>{collaborativePlan.title}</span>
                </CardTitle>
                <p className="text-gray-600">{collaborativePlan.description}</p>
              </CardHeader>
            </Card>
          </div>

          {/* Navigation Tabs */}
          <div className="flex space-x-2 mb-6">
            <Button
              variant={activeTab === "destinations" ? "default" : "outline"}
              onClick={() => setActiveTab("destinations")}
              className="flex items-center space-x-2"
            >
              <Plane className="h-4 w-4" />
              <span>Destinations</span>
            </Button>
            <Button
              variant={activeTab === "voting" ? "default" : "outline"}
              onClick={() => setActiveTab("voting")}
              className="flex items-center space-x-2"
            >
              <Vote className="h-4 w-4" />
              <span>Voting</span>
            </Button>
            <Button
              variant={activeTab === "analytics" ? "default" : "outline"}
              onClick={() => setActiveTab("analytics")}
              className="flex items-center space-x-2"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Analytics</span>
            </Button>
          </div>

          {/* Content */}
          <div className="space-y-6">
            {activeTab === "destinations" && (
              <div className="grid gap-6">
                {destinations.map((destination, index) => (
                  <DestinationCard
                    key={index}
                    destination={destination}
                    searchData={null}
                    isCollaborative={true}
                    shareCode={shareCode}
                  />
                ))}
                {destinations.length === 0 && (
                  <Card className="bg-white/95 backdrop-blur-sm shadow-lg">
                    <CardContent className="p-8 text-center">
                      <p className="text-gray-600">
                        No destinations available. The trip organizer needs to share search results.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {activeTab === "voting" && (
              <div className="space-y-6">
                <VotingSummary shareCode={shareCode} />
                <div className="grid gap-6">
                  {destinations.map((destination, index) => (
                    <DestinationVoting
                      key={index}
                      destination={destination}
                      shareCode={shareCode}
                      voterName={voterName}
                      voterEmail={voterEmail}
                    />
                  ))}
                  {destinations.length === 0 && (
                    <Card className="bg-white/95 backdrop-blur-sm shadow-lg">
                      <CardContent className="p-8 text-center">
                        <p className="text-gray-600">
                          No destinations available for voting yet.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            )}

            {activeTab === "analytics" && (
              <div className="space-y-6">
                <FlightBookingAnalytics shareCode={shareCode} />
                <VotingSummary shareCode={shareCode} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}