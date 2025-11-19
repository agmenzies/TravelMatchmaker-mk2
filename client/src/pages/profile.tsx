
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { User, Mail, Calendar, Settings, Shield, Activity, Search, MapPin } from "lucide-react";
import { Link } from "wouter";
import { TravelHeader } from "@/components/travel-header";
import { useQuery } from "@tanstack/react-query";

export default function Profile() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [isEditing, setIsEditing] = useState(false);

  // Fetch user statistics
  const { data: savedSearchesData, isLoading: savedSearchesLoading } = useQuery({
    queryKey: ['/api/saved-searches'],
    enabled: isAuthenticated
  });

  const { data: collaborativeTripsData, isLoading: tripsLoading } = useQuery({
    queryKey: ['/api/user/collaborative-trips'],
    enabled: isAuthenticated
  });

  const savedSearchesCount = Array.isArray(savedSearchesData) ? savedSearchesData.length : 0;
  const tripsPlannedCount = Array.isArray(collaborativeTripsData) ? collaborativeTripsData.length : 0;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
        <Card className="w-full max-w-md bg-white/95 backdrop-blur-sm border-white/20 shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl text-gray-900">Welcome Back</CardTitle>
            <CardDescription className="text-gray-600">
              Please sign in to access your profile
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button 
              onClick={() => window.location.href = "/api/auth/google"}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg"
            >
              Sign In with Google
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <TravelHeader />

      {/* Hero Section */}
      <div className="relative pt-24 pb-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            Your Profile
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Manage your account information and travel preferences
          </p>
        </div>
      </div>

      {/* Profile Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Profile Summary Card */}
          <div className="lg:col-span-1">
            <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-xl">
              <CardHeader className="text-center pb-4">
                <div className="flex justify-center mb-6">
                  <Avatar className="h-28 w-28 border-4 border-white shadow-lg">
                    <AvatarImage src={user?.profileImageUrl || undefined} alt={user?.firstName || "User"} />
                    <AvatarFallback className="text-3xl bg-gradient-to-br from-blue-500 to-purple-500 text-white">
                      {user?.firstName?.[0] || user?.email?.[0] || "U"}
                    </AvatarFallback>
                  </Avatar>
                </div>
                <CardTitle className="text-2xl text-gray-900">
                  {user?.firstName && user?.lastName 
                    ? `${user.firstName} ${user.lastName}`
                    : user?.firstName || "Traveler"}
                </CardTitle>
                <CardDescription className="text-gray-600 flex items-center justify-center gap-2">
                  <Mail className="h-4 w-4" />
                  {user?.email}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 gap-4 text-center">
                  <Link href="/search-history">
                    <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl cursor-pointer hover:from-blue-100 hover:to-blue-200 transition-all transform hover:scale-105">
                      <div className="text-3xl font-bold text-blue-600">
                        {savedSearchesLoading ? '...' : savedSearchesCount}
                      </div>
                      <div className="text-sm text-blue-800">Saved Searches</div>
                    </div>
                  </Link>
                  <Link href="/shared-itineraries">
                    <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl cursor-pointer hover:from-green-100 hover:to-green-200 transition-all transform hover:scale-105">
                      <div className="text-3xl font-bold text-green-600">
                        {tripsLoading ? '...' : tripsPlannedCount}
                      </div>
                      <div className="text-sm text-green-800">Trips Planned</div>
                    </div>
                  </Link>
                </div>
                
                <Separator />
                
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      Member since
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "Recently"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600 flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      Account Status
                    </span>
                    <Badge className="bg-green-100 text-green-800 hover:bg-green-200">
                      Verified
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Profile Information */}
            <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl text-gray-900">
                  <User className="h-5 w-5 text-blue-600" />
                  Profile Information
                </CardTitle>
                <CardDescription className="text-gray-600">
                  Manage your personal details and preferences
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-sm font-medium text-gray-700">
                      First Name
                    </Label>
                    <Input
                      id="firstName"
                      value={user?.firstName || ""}
                      disabled={!isEditing}
                      className="bg-white/80 border-gray-200 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName" className="text-sm font-medium text-gray-700">
                      Last Name
                    </Label>
                    <Input
                      id="lastName"
                      value={user?.lastName || ""}
                      disabled={!isEditing}
                      className="bg-white/80 border-gray-200 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                    Email Address
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={user?.email || ""}
                    disabled={true}
                    className="bg-gray-50 border-gray-200 text-gray-600"
                  />
                  <p className="text-xs text-gray-500">
                    Email is managed through your Google account and cannot be changed
                  </p>
                </div>

                <div className="flex gap-3 pt-4">
                  {isEditing ? (
                    <>
                      <Button 
                        onClick={() => setIsEditing(false)} 
                        variant="outline"
                        className="border-gray-300 text-gray-700 hover:bg-gray-50"
                      >
                        Cancel
                      </Button>
                      <Button 
                        onClick={() => setIsEditing(false)}
                        className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
                      >
                        Save Changes
                      </Button>
                    </>
                  ) : (
                    <Button 
                      onClick={() => setIsEditing(true)} 
                      variant="outline"
                      className="border-blue-300 text-blue-700 hover:bg-blue-50"
                    >
                      <Settings className="h-4 w-4 mr-2" />
                      Edit Profile
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl text-gray-900">
                  <Activity className="h-5 w-5 text-blue-600" />
                  Quick Actions
                </CardTitle>
                <CardDescription className="text-gray-600">
                  Access your travel history and plan new adventures
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Link href="/search-history" className="block">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start h-14 border-gray-200 hover:border-blue-300 hover:bg-blue-50 group"
                    >
                      <Search className="h-5 w-5 mr-3 text-blue-600 group-hover:text-blue-700" />
                      <div className="text-left">
                        <div className="font-medium text-gray-900">Search History</div>
                        <div className="text-sm text-gray-500">View past searches ({savedSearchesCount})</div>
                      </div>
                    </Button>
                  </Link>
                  <Link href="/" className="block">
                    <Button 
                      variant="outline" 
                      className="w-full justify-start h-14 border-gray-200 hover:border-green-300 hover:bg-green-50 group"
                    >
                      <MapPin className="h-5 w-5 mr-3 text-green-600 group-hover:text-green-700" />
                      <div className="text-left">
                        <div className="font-medium text-gray-900">Plan New Trip</div>
                        <div className="text-sm text-gray-500">Start searching destinations</div>
                      </div>
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Account Security */}
            <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl text-gray-900">
                  <Shield className="h-5 w-5 text-blue-600" />
                  Account Security
                </CardTitle>
                <CardDescription className="text-gray-600">
                  Your account security status and authentication details
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-green-50 rounded-xl border border-green-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <Shield className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium text-green-900">Google Authentication</p>
                        <p className="text-sm text-green-700">Secured with your Google account</p>
                      </div>
                    </div>
                    <Badge className="bg-green-100 text-green-800 hover:bg-green-200">
                      Active
                    </Badge>
                  </div>
                  
                  <div className="flex items-center justify-between p-4 bg-blue-50 rounded-xl border border-blue-200">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <User className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-blue-900">Account Verification</p>
                        <p className="text-sm text-blue-700">Your account is verified and secure</p>
                      </div>
                    </div>
                    <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-200">
                      Verified
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
