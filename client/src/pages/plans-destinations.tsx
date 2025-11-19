import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MapPin, Calendar, Users, Clock, CheckCircle, XCircle, PlusCircle, LogIn } from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'wouter';
import { AppHeader } from '@/components/app-header';
import { MultiAuthSignIn } from '@/components/multi-auth-signin';

interface CollaborativePlan {
  id: number;
  shareCode: string;
  title: string;
  description: string;
  status: string;
  votingDeadline: string;
  votingClosedAt: string;
  destinationSelectedAt: string;
  selectedDestination: any;
  searchData: any;
  createdAt: string;
  ownerUserId: string;
  _count: {
    votes: number;
    members: number;
  };
}

function getPlanStatusBadge(status: string) {
  switch (status) {
    case 'active':
    case 'voting_open':
      return <Badge variant="secondary" className="bg-blue-100 text-blue-800">Open Planning</Badge>;
    case 'voting_closed':
      return <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">Currently Booking</Badge>;
    case 'destination_selected':
      return <Badge variant="secondary" className="bg-green-100 text-green-800">Past Booking</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function PlanCard({ plan }: { plan: CollaborativePlan }) {
  const { toast } = useToast();
  const [searchData, setSearchData] = useState<any>(null);

  useEffect(() => {
    if (plan.searchData) {
      try {
        const parsed = typeof plan.searchData === 'string' ? JSON.parse(plan.searchData) : plan.searchData;
        setSearchData(parsed);
      } catch (error) {
        console.error('Error parsing search data:', error);
      }
    }
  }, [plan.searchData]);

  const handleCopyShareCode = () => {
    navigator.clipboard.writeText(plan.shareCode);
    toast({
      title: "Share code copied",
      description: "Trip share code has been copied to clipboard",
    });
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex justify-between items-start">
          <div>
            <CardTitle className="text-lg">{plan.title}</CardTitle>
            <CardDescription>{plan.description}</CardDescription>
          </div>
          {getPlanStatusBadge(plan.status)}
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Search criteria */}
          {searchData && (
            <div className="bg-gray-50 rounded-lg p-3">
              <h4 className="font-medium text-sm mb-2">Search Criteria</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                {searchData.departureCities && (
                  <div className="flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-gray-500" />
                    <span>From: {searchData.departureCities.join(', ')}</span>
                  </div>
                )}
                {searchData.departureDate && (
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-gray-500" />
                    <span>Depart: {format(new Date(searchData.departureDate), 'MMM d, yyyy')}</span>
                  </div>
                )}
                {searchData.returnDate && (
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-gray-500" />
                    <span>Return: {format(new Date(searchData.returnDate), 'MMM d, yyyy')}</span>
                  </div>
                )}
                {searchData.travelers && (
                  <div className="flex items-center gap-1">
                    <Users className="h-3 w-3 text-gray-500" />
                    <span>{searchData.travelers} travelers</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Plan statistics */}
          <div className="flex justify-between items-center text-sm text-gray-600">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                {plan._count.members} members
              </span>
              <span className="flex items-center gap-1">
                <CheckCircle className="h-4 w-4" />
                {plan._count.votes} votes
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              Created {format(new Date(plan.createdAt), 'MMM d, yyyy')}
            </div>
          </div>

          {/* Status-specific information */}
          {plan.status === 'voting_closed' && plan.votingClosedAt && (
            <div className="bg-yellow-50 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                Voting closed on {format(new Date(plan.votingClosedAt), 'MMM d, yyyy')} - 
                Ready for destination selection
              </p>
            </div>
          )}

          {plan.status === 'destination_selected' && plan.selectedDestination && (
            <div className="bg-green-50 rounded-lg p-3">
              <p className="text-sm text-green-800">
                <strong>Selected destination:</strong> {plan.selectedDestination.name || 'Selected'}
              </p>
              {plan.destinationSelectedAt && (
                <p className="text-xs text-green-600 mt-1">
                  Selected on {format(new Date(plan.destinationSelectedAt), 'MMM d, yyyy')}
                </p>
              )}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-2">
            <Button
              asChild
              variant="outline"
              className="flex-1"
            >
              <Link href={`/manage-plan/${plan.shareCode}`}>
                Manage Plan
              </Link>
            </Button>
            <Button
              onClick={handleCopyShareCode}
              variant="outline"
              size="sm"
            >
              Copy Share Code
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function PlansDestinations() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: plans, isLoading, error } = useQuery({
    queryKey: ['/api/user/collaborative-plans'],
    retry: 1,
    enabled: isAuthenticated,
  });

  // Show authentication required message if not authenticated
  if (!authLoading && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <AppHeader title="Plans & Destinations" />
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <LogIn className="h-16 w-16 text-blue-500 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Sign In Required</h2>
              <p className="text-gray-600 mb-6">
                You need to sign in to view and manage your collaborative travel plans.
              </p>
              <MultiAuthSignIn 
                title="Sign In Required"
                description="Access your collaborative travel plans and destinations"
                className="shadow-none border-0"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <AppHeader title="Plans & Destinations" />
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading your travel plans...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <AppHeader title="Plans & Destinations" />
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <p className="text-gray-600">Failed to load travel plans. Please try again.</p>
              <Button 
                onClick={() => window.location.reload()}
                className="mt-4 bg-blue-600 hover:bg-blue-700 text-white"
              >
                Try Again
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const plansList = plans || [];

  // Organize plans by status
  const currentlyBooking = plansList.filter((plan: CollaborativePlan) => 
    plan.status === 'voting_closed'
  );
  const openPlanning = plansList.filter((plan: CollaborativePlan) => 
    plan.status === 'active' || plan.status === 'voting_open'
  );
  const pastBookings = plansList.filter((plan: CollaborativePlan) => 
    plan.status === 'destination_selected'
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <AppHeader title="Plans & Destinations" />
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Plans & Destinations</h1>
            <p className="text-gray-600">Manage your collaborative travel plans and track bookings</p>
            {user && (
              <p className="text-sm text-gray-500 mt-2">
                Welcome back, {user.firstName || user.email}!
              </p>
            )}
          </div>

          {/* Create new plan button */}
          <div className="mb-8">
            <Button
              asChild
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Link href="/">
                <PlusCircle className="h-4 w-4 mr-2" />
                Create New Trip
              </Link>
            </Button>
          </div>

          {/* Plans sections */}
          <Tabs defaultValue="currently-booking" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="currently-booking">
                Currently Booking ({currentlyBooking.length})
              </TabsTrigger>
              <TabsTrigger value="open-planning">
                Open Planning ({openPlanning.length})
              </TabsTrigger>
              <TabsTrigger value="past-bookings">
                Past Bookings ({pastBookings.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="currently-booking" className="space-y-4">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Currently Booking</h3>
                <p className="text-sm text-gray-600">
                  Plans with closed voting, ready for destination selection and booking
                </p>
              </div>
              
              {currentlyBooking.length === 0 ? (
                <Card className="text-center p-8">
                  <CardContent>
                    <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No plans currently in booking phase</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {currentlyBooking.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="open-planning" className="space-y-4">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Open Planning</h3>
                <p className="text-sm text-gray-600">
                  Active trips with open voting where friends can still vote on destinations
                </p>
              </div>
              
              {openPlanning.length === 0 ? (
                <Card className="text-center p-8">
                  <CardContent>
                    <MapPin className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No trips currently in planning phase</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {openPlanning.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="past-bookings" className="space-y-4">
              <div className="mb-4">
                <h3 className="text-lg font-semibold text-gray-900">Past Bookings</h3>
                <p className="text-sm text-gray-600">
                  Completed trips with finalized destinations and bookings
                </p>
              </div>
              
              {pastBookings.length === 0 ? (
                <Card className="text-center p-8">
                  <CardContent>
                    <CheckCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No completed bookings yet</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {pastBookings.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}