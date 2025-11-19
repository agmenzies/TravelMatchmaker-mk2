import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, MapPin, Users, Clock, Share2, ArrowLeft } from 'lucide-react';
import { EnhancedDestinationResults } from '@/components/enhanced-destination-results';
import { SearchSummary } from '@/components/search-summary';
import { DestinationVoting } from '@/components/destination-voting';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';

interface SharedResultsPageProps {
  shareCode: string;
}

export function SharedResultsPage({ shareCode }: SharedResultsPageProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: sharedPlan, isLoading, error } = useQuery({
    queryKey: ['/api/search/shared', shareCode],
    queryFn: async () => {
      const response = await fetch(`/api/search/shared/${shareCode}`);
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Shared search not found');
        }
        if (response.status === 410) {
          throw new Error('Shared search has expired');
        }
        throw new Error('Failed to fetch shared search');
      }
      return response.json();
    },
    retry: false,
  });

  const handleBackToSearch = () => {
    setLocation('/');
  };

  const handleShareCode = () => {
    const shareUrl = `${window.location.origin}/shared/${shareCode}`;
    navigator.clipboard.writeText(shareUrl);
    toast({
      title: "Link copied!",
      description: "Share link has been copied to clipboard",
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600 dark:text-gray-400">Loading shared search...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-2xl mx-auto">
            <Card className="border-red-200 dark:border-red-800">
              <CardHeader>
                <CardTitle className="text-red-600 dark:text-red-400">
                  Search Not Found
                </CardTitle>
                <CardDescription>
                  {error.message || 'The shared search you are looking for could not be found.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    This could happen if:
                  </p>
                  <ul className="list-disc list-inside text-sm text-gray-600 dark:text-gray-400 space-y-1">
                    <li>The share code is incorrect</li>
                    <li>The shared search has expired (links expire after 7 days)</li>
                    <li>The shared search has been deleted</li>
                  </ul>
                  <Button onClick={handleBackToSearch} className="w-full">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Search
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (!sharedPlan) {
    return null;
  }

  const searchData = sharedPlan.searchData;
  const searchResults = sharedPlan.searchResults;
  const isExpired = sharedPlan.expiresAt && new Date(sharedPlan.expiresAt) < new Date();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <Button variant="outline" onClick={handleBackToSearch}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Search
            </Button>
            <Button variant="outline" onClick={handleShareCode}>
              <Share2 className="w-4 h-4 mr-2" />
              Copy Link
            </Button>
          </div>

          <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-2xl text-gray-900 dark:text-white">
                    {sharedPlan.title}
                  </CardTitle>
                  <CardDescription className="text-gray-600 dark:text-gray-300">
                    {sharedPlan.description}
                  </CardDescription>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant={isExpired ? "destructive" : "default"}>
                    {isExpired ? 'Expired' : 'Active'}
                  </Badge>
                  <Badge variant="outline">
                    Shared by {sharedPlan.createdBy}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    Departure: {format(new Date(searchData.departureDate), 'MMM dd, yyyy')}
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    {searchData.departureCities.length} departure cities
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-orange-600" />
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    Expires: {format(new Date(sharedPlan.expiresAt), 'MMM dd, yyyy')}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search Results */}
        <div className="space-y-6">
          <EnhancedDestinationResults
            searchResults={searchResults}
            searchData={searchData}
            shareCode={shareCode}
            isSharedView={true}
          />
        </div>

        {/* Voting Summary */}
        <div className="mt-8">
          <Card className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-xl text-gray-900 dark:text-white">
                Group Voting
              </CardTitle>
              <CardDescription>
                Vote on your favorite destinations and see what the group thinks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {searchResults.destinations?.map((destination: any, index: number) => (
                  <div key={index} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                          {destination.city.name}
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400">
                          {destination.city.country}
                        </p>
                      </div>
                    </div>
                    <DestinationVoting
                      shareCode={shareCode}
                      destination={destination}
                      isCreator={false}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}