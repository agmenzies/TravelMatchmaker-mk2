import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, MousePointer, CheckCircle, Clock, MapPin } from "lucide-react";

interface FlightBookingAnalyticsProps {
  shareCode: string;
}

interface BookingStats {
  shareCode: string;
  totalClicks: number;
  confirmedBookings: number;
  pendingBookings: number;
  destinationStats: Record<string, { clicks: number; confirmed: number; pending: number }>;
  recentClicks: any[];
}

export function FlightBookingAnalytics({ shareCode }: FlightBookingAnalyticsProps) {
  const { data: bookingStats, isLoading } = useQuery<BookingStats>({
    queryKey: [`/api/flights/booking-stats/${shareCode}`],
    enabled: !!shareCode,
    refetchInterval: 10000, // Refresh every 10 seconds
  });

  if (isLoading) {
    return (
      <Card className="bg-white shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Users className="h-5 w-5 text-blue-600" />
            <span>Flight Booking Activity</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!bookingStats || bookingStats.totalClicks === 0) {
    return (
      <Card className="bg-white shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Users className="h-5 w-5 text-blue-600" />
            <span>Flight Booking Activity</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">No flight booking activity yet. Start clicking on flight options to track interest!</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-white shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Users className="h-5 w-5 text-blue-600" />
          <span>Flight Booking Activity</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary Statistics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="flex items-center justify-center mb-1">
              <MousePointer className="h-4 w-4 text-blue-600 mr-1" />
              <span className="text-2xl font-bold text-blue-600">{bookingStats.totalClicks}</span>
            </div>
            <p className="text-sm text-gray-600">Total Clicks</p>
          </div>
          
          <div className="text-center">
            <div className="flex items-center justify-center mb-1">
              <CheckCircle className="h-4 w-4 text-green-600 mr-1" />
              <span className="text-2xl font-bold text-green-600">{bookingStats.confirmedBookings}</span>
            </div>
            <p className="text-sm text-gray-600">Confirmed</p>
          </div>
          
          <div className="text-center">
            <div className="flex items-center justify-center mb-1">
              <Clock className="h-4 w-4 text-yellow-600 mr-1" />
              <span className="text-2xl font-bold text-yellow-600">{bookingStats.pendingBookings}</span>
            </div>
            <p className="text-sm text-gray-600">Pending</p>
          </div>
          
          <div className="text-center">
            <div className="flex items-center justify-center mb-1">
              <MapPin className="h-4 w-4 text-purple-600 mr-1" />
              <span className="text-2xl font-bold text-purple-600">{Object.keys(bookingStats.destinationStats).length}</span>
            </div>
            <p className="text-sm text-gray-600">Destinations</p>
          </div>
        </div>

        {/* Destination Breakdown */}
        <div>
          <h4 className="font-semibold mb-3 flex items-center">
            <MapPin className="h-4 w-4 mr-2" />
            Destinations Interest
          </h4>
          <div className="space-y-2">
            {Object.entries(bookingStats.destinationStats).map(([destination, stats]) => (
              <div key={destination} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <span className="font-medium">{destination}</span>
                  <Badge variant="outline" className="text-xs">
                    {stats.clicks} clicks
                  </Badge>
                </div>
                <div className="flex items-center space-x-2">
                  {stats.confirmed > 0 && (
                    <Badge variant="default" className="bg-green-100 text-green-800 text-xs">
                      {stats.confirmed} confirmed
                    </Badge>
                  )}
                  {stats.pending > 0 && (
                    <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 text-xs">
                      {stats.pending} pending
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        {bookingStats.recentClicks.length > 0 && (
          <div>
            <h4 className="font-semibold mb-3 flex items-center">
              <Clock className="h-4 w-4 mr-2" />
              Recent Activity
            </h4>
            <div className="space-y-2">
              {bookingStats.recentClicks.slice(0, 5).map((click, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium">{click.bookerName}</span>
                    <span className="text-xs text-gray-500">clicked</span>
                    <span className="text-sm">{click.flightDetails?.destination || 'Unknown'}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {click.bookingConfirmed ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <Clock className="h-4 w-4 text-yellow-600" />
                    )}
                    <span className="text-xs text-gray-500">
                      {new Date(click.clickedAt).toLocaleTimeString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}