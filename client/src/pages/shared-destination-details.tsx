import { useState, useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, MapPin, Calendar, Users, Clock, Star, Plane, Hotel } from "lucide-react";
import { TravelHeader } from "@/components/travel-header";
import { DestinationTripShare } from "@/components/destination-trip-share";
import { ShareResults } from "@/components/share-results";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function SharedDestinationDetails() {
  const [location, setLocation] = useLocation();
  const params = useParams();
  const { toast } = useToast();
  const [destination, setDestination] = useState<any>(null);
  const [searchData, setSearchData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Get destination data from various sources
  useEffect(() => {
    const loadDestinationData = async () => {
      try {
        // Try to get from URL params first
        const urlParams = new URLSearchParams(window.location.search);
        const destinationParam = urlParams.get('destination');
        const searchParam = urlParams.get('search');
        
        if (destinationParam && searchParam) {
          const destinationData = JSON.parse(decodeURIComponent(destinationParam));
          const searchData = JSON.parse(decodeURIComponent(searchParam));
          setDestination(destinationData);
          setSearchData(searchData);
          setLoading(false);
          return;
        }

        // Try localStorage as fallback
        const localDestination = localStorage.getItem('highflyve_selected_destination');
        const localSearch = localStorage.getItem('highflyve_search_data');
        
        if (localDestination && localSearch) {
          setDestination(JSON.parse(localDestination));
          setSearchData(JSON.parse(localSearch));
          setLoading(false);
          return;
        }

        // If we have shareCode, try to fetch from API
        if (params.shareCode) {
          const response = await fetch(`/api/collaborative-trips/${params.shareCode}`);
          if (response.ok) {
            const tripData = await response.json();
            if (tripData.selectedDestination) {
              setDestination(tripData.selectedDestination);
              setSearchData(tripData.searchData);
              setLoading(false);
              return;
            }
          }
        }

        // If nothing found, show error
        toast({
          title: "Destination not found",
          description: "Unable to load destination details. Please try again.",
          variant: "destructive",
        });
        setLocation('/');
        
      } catch (error) {
        console.error('Error loading destination:', error);
        toast({
          title: "Error loading destination",
          description: "Please try again.",
          variant: "destructive",
        });
        setLocation('/');
      } finally {
        setLoading(false);
      }
    };

    loadDestinationData();
  }, [params.shareCode, toast, setLocation]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <TravelHeader />
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!destination) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <TravelHeader />
        <div className="container mx-auto px-4 py-8">
          <Card className="max-w-md mx-auto">
            <CardContent className="p-8 text-center">
              <h2 className="text-2xl font-bold mb-4">Destination Not Found</h2>
              <p className="text-gray-600 mb-6">Unable to load destination details.</p>
              <Button onClick={() => setLocation('/')}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Search
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <TravelHeader />
      
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <Button
            variant="ghost"
            onClick={() => setLocation('/')}
            className="flex items-center space-x-2 text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Search</span>
          </Button>
          
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              {destination.city?.name || destination.name}
            </h1>
            <p className="text-gray-600">
              {destination.city?.country || destination.country}
            </p>
          </div>
          
          <div className="w-24"></div> {/* Spacer for centered title */}
        </div>

        {/* Hero Image */}
        {destination.city?.heroImage && (
          <div className="relative h-64 md:h-96 rounded-xl overflow-hidden mb-8">
            <img
              src={destination.city.heroImage}
              alt={destination.city.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
            <div className="absolute bottom-4 left-4 text-white">
              <h2 className="text-3xl font-bold mb-2">{destination.city.name}</h2>
              <p className="text-lg opacity-90">{destination.city.country}</p>
            </div>
          </div>
        )}

        {/* Search Summary */}
        {searchData && (
          <Card className="mb-8 bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-blue-600" />
                Trip Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-500" />
                  <span>
                    {searchData.departureDate}
                    {searchData.returnDate && ` - ${searchData.returnDate}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-gray-500" />
                  <span>{searchData.departureCities?.length || 0} cities</span>
                </div>
                <div className="flex items-center gap-2">
                  <Plane className="w-4 h-4 text-gray-500" />
                  <span>Direct flights available</span>
                </div>
                <div className="flex items-center gap-2">
                  <Hotel className="w-4 h-4 text-gray-500" />
                  <span>Hotels available</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Flight Information */}
        <Card className="mb-8 bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plane className="w-5 h-5 text-blue-600" />
              Flight Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            {destination.flights && destination.flights.length > 0 ? (
              <div className="grid gap-4">
                {destination.flights.map((flight: any, index: number) => (
                  <div key={index} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-semibold text-lg">
                          From {flight.from}
                        </div>
                        <div className="text-gray-600">
                          {flight.duration && (
                            <span className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {flight.duration}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-green-600">
                          {flight.price}
                        </div>
                        <div className="text-sm text-gray-500">per person</div>
                      </div>
                    </div>
                    {flight.airline && (
                      <div className="text-sm text-gray-600 mb-2">
                        Airline: {flight.airline}
                      </div>
                    )}
                    <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                      Book Flight from {flight.from}
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Plane className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No flight information available</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Destination Trip Share */}
        <Card className="mb-8 bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Share This Destination
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DestinationTripShare destination={destination} />
          </CardContent>
        </Card>

        {/* Share Results Component */}
        <Card className="mb-8 bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-purple-600" />
              Collaborative Features
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ShareResults 
              searchData={searchData}
              searchResults={{ destinations: [destination] }}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}