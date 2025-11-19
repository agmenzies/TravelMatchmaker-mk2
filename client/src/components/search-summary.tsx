import { format } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, Clock } from "lucide-react";

interface SearchSummaryProps {
  searchData: {
    departureCities: Array<{
      city: string;
      adults: number;
      children: number;
    }>;
    departureDate: string;
    returnDate?: string;
    hotelBrands?: string[];
    friendTags?: Array<{
      name: string;
      email: string;
    }>;
  };
  resultsCount?: number;
}

export function SearchSummary({ searchData, resultsCount }: SearchSummaryProps) {
  const totalTravelers = searchData.departureCities.reduce(
    (sum, city) => sum + city.adults + city.children,
    0
  );

  return (
    <Card className="mb-6 bg-gradient-to-r from-green-50 to-blue-50 border-green-200 shadow-lg">
      <CardContent className="p-6">
        <div className="text-center mb-4">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Your Search Results</h2>
          <p className="text-lg text-gray-700">
            {resultsCount || 0} destinations found • {searchData.departureCities.length} departure {searchData.departureCities.length === 1 ? 'city' : 'cities'} • {format(new Date(searchData.departureDate), "MMM d, yyyy")} • {totalTravelers} travelers
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-blue-600" />
            <div>
              <p className="text-sm text-gray-600">From</p>
              <p className="font-medium">
                {searchData.departureCities.map(city => city.city).join(", ")}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-green-600" />
            <div>
              <p className="text-sm text-gray-600">Travel Date</p>
              <p className="font-medium">
                {format(new Date(searchData.departureDate), "MMM d, yyyy")}
                {searchData.returnDate && (
                  <span className="text-gray-500">
                    {" - "}
                    {format(new Date(searchData.returnDate), "MMM d, yyyy")}
                  </span>
                )}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-purple-600" />
            <div>
              <p className="text-sm text-gray-600">Travelers</p>
              <p className="font-medium">{totalTravelers} people</p>
            </div>
          </div>
          
          {searchData.hotelBrands && searchData.hotelBrands.length > 0 && (
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-600" />
              <div>
                <p className="text-sm text-gray-600">Hotel Brands</p>
                <div className="flex flex-wrap gap-1">
                  {searchData.hotelBrands.map((brand, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {brand}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        
        {searchData.friendTags && searchData.friendTags.length > 0 && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <p className="text-sm text-gray-600 mb-2">Tagged Friends</p>
            <div className="flex flex-wrap gap-2">
              {searchData.friendTags.map((friend, index) => (
                <Badge key={index} variant="outline" className="text-xs">
                  {friend.name}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}