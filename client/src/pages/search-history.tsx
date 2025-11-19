import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUserSearchHistory } from "@/hooks/useUserSearchHistory";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  History, 
  Search, 
  Calendar, 
  MapPin, 
  Users, 
  Trash2, 
  Star,
  Clock,
  Filter,
  ChevronDown
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { TravelHeader } from "@/components/travel-header";
import { MultiAuthSignIn } from "@/components/multi-auth-signin";
import { formatDistanceToNow } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function SearchHistory() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { searchHistory, isLoading: isHistoryLoading, deleteSearch } = useUserSearchHistory();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<"all" | "favorites">("all");

  if (isLoading || isHistoryLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <TravelHeader />
        <div className="flex items-center justify-center min-h-[50vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-md mx-auto">
            <Card className="shadow-xl">
              <CardHeader className="text-center">
                <CardTitle className="text-2xl text-gray-900">Sign In Required</CardTitle>
                <CardDescription className="text-gray-600">
                  Please sign in with Google to view your search history and saved searches
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <MultiAuthSignIn 
                  title="Sign In Required"
                  description="Access your search history and saved searches"
                  className="shadow-none"
                />
                
                <div className="text-center">
                  <Link href="/">
                    <Button variant="outline" className="w-full">
                      Back to Search
                    </Button>
                  </Link>
                </div>
                
                <div className="text-sm text-gray-500 text-center">
                  Your search history is automatically saved when you're signed in, allowing you to:
                  <ul className="mt-2 space-y-1">
                    <li>• View your past searches</li>
                    <li>• Save favorite searches</li>
                    <li>• Access search history across devices</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // Filter and search history with better error handling
  const filteredHistory = Array.isArray(searchHistory) ? searchHistory.filter((item: any) => {
    try {
      const matchesSearch = !searchQuery || 
        item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.searchData && typeof item.searchData === 'string' && item.searchData.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesFilter = selectedFilter === "all" || 
        (selectedFilter === "favorites" && item.isFavorite);

      return matchesSearch && matchesFilter;
    } catch (error) {
      console.error('Error filtering search history item:', error);
      return false;
    }
  }) : [];

  console.log('Search history raw data:', searchHistory);
  console.log('Filtered history:', filteredHistory);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <TravelHeader />

      {/* Search History Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Travel Management</h1>
          <p className="text-gray-600">
            Manage your collaborative trips and travel history
          </p>
        </div>

        {/* Search and Filter Bar */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search your history..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant={selectedFilter === "all" ? "default" : "outline"}
                  onClick={() => setSelectedFilter("all")}
                  size="sm"
                >
                  <Filter className="h-4 w-4 mr-2" />
                  All
                </Button>
                <Button
                  variant={selectedFilter === "favorites" ? "default" : "outline"}
                  onClick={() => setSelectedFilter("favorites")}
                  size="sm"
                >
                  <Star className="h-4 w-4 mr-2" />
                  Favorites
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Navigation with Submenu */}
        <div className="mb-6">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <div className="flex items-center gap-4">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Shared Trips
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <DropdownMenuItem onClick={() => window.location.href = '/shared-itineraries'}>
                    <Users className="h-4 w-4 mr-2" />
                    <span>Shared Trips</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <History className="h-4 w-4 mr-2" />
                    <span className="font-medium">Search History</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              
              <div className="text-sm text-gray-600">
                Your personal search history and saved searches
              </div>
            </div>
          </div>
        </div>

        {/* Debug Information */}
        <Card className="mb-6 bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <div className="text-sm text-blue-800">
              <strong>Debug Info:</strong> Found {Array.isArray(searchHistory) ? searchHistory.length : 0} total searches, 
              {filteredHistory.length} after filtering. Authentication: {isAuthenticated ? 'Yes' : 'No'}
            </div>
          </CardContent>
        </Card>

        {/* Search History List */}
        <div className="space-y-4">
          {filteredHistory.length === 0 && !isHistoryLoading ? (
            <Card>
              <CardContent className="text-center py-12">
                <History className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {searchQuery ? "No matching searches found" : "No search history yet"}
                </h3>
                <p className="text-gray-500 mb-4">
                  {searchQuery 
                    ? "Try adjusting your search terms or filters" 
                    : "Start searching for destinations to build your travel history"}
                </p>
                
                {!searchQuery && (
                  <div className="bg-blue-50 p-4 rounded-lg mb-4 text-sm text-blue-800">
                    <p className="font-medium">Your search history will include:</p>
                    <ul className="mt-2 space-y-1 text-left">
                      <li>• Departure cities and dates</li>
                      <li>• Hotel preferences</li>
                      <li>• Collaborative trip details</li>
                      <li>• Results and destinations found</li>
                    </ul>
                  </div>
                )}
                
                <Link href="/">
                  <Button>
                    <Search className="h-4 w-4 mr-2" />
                    Start Searching
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            filteredHistory.map((item: any) => (
              <Card key={item.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {item.isFavorite && (
                          <Star className="h-4 w-4 text-yellow-500 fill-current" />
                        )}
                        <CardTitle className="text-lg">
                          {item.title || "Travel Search"}
                        </CardTitle>
                      </div>
                      <CardDescription className="flex items-center gap-4">
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          Search saved
                        </span>
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteSearch(item.id)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-medium text-gray-700 mb-1">Search Details</p>
                      <div className="text-sm text-gray-600">
                        {item.searchData ? (
                          (() => {
                            try {
                              let data = item.searchData;
                              
                              // Parse JSON if it's a string
                              if (typeof data === 'string') {
                                data = JSON.parse(data);
                              }
                              
                              return (
                                <div className="space-y-1">
                                  {data.departureCities && (
                                    <div>
                                      From: {Array.isArray(data.departureCities) 
                                        ? data.departureCities.map((city: any) => 
                                            typeof city === 'string' ? city : city.city || city.name || String(city)
                                          ).join(', ')
                                        : String(data.departureCities)
                                      }
                                    </div>
                                  )}
                                  {(data.departureDate || data.startDate) && (
                                    <div>
                                      Date: {new Date(data.departureDate || data.startDate).toLocaleDateString()}
                                    </div>
                                  )}
                                  {data.tripLength && (
                                    <div>Duration: {data.tripLength} days</div>
                                  )}
                                  {data.returnDate && (
                                    <div>Return: {new Date(data.returnDate).toLocaleDateString()}</div>
                                  )}
                                </div>
                              );
                            } catch (error) {
                              console.error('Error parsing search data:', error);
                              return <div>Search completed - {JSON.stringify(item.searchData).substring(0, 100)}...</div>;
                            }
                          })()
                        ) : (
                          <div>No search data available</div>
                        )}
                      </div>
                    </div>

                    <Separator />

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="h-4 w-4" />
                          {item.isFavorite ? 'Favorite' : 'Regular search'}
                        </span>
                      </div>
                      <Button variant="outline" size="sm">
                        <Search className="h-4 w-4 mr-2" />
                        Search Again
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Summary Stats */}
        {filteredHistory.length > 0 && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle className="text-lg">Search Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-blue-600">
                    {filteredHistory.length}
                  </div>
                  <div className="text-sm text-gray-500">Total Searches</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-600">
                    {filteredHistory.filter((item: any) => item.isFavorite).length}
                  </div>
                  <div className="text-sm text-gray-500">Saved Favorites</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-600">
                    {filteredHistory.reduce((sum: number, item: any) => sum + (item.resultsCount || 0), 0)}
                  </div>
                  <div className="text-sm text-gray-500">Total Results Found</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}