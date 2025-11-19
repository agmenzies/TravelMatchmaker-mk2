import { useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { SearchForm } from './search-form';
import { SearchLoadingAnimation } from './search-loading-animation';
import { EnhancedDestinationResults } from './enhanced-destination-results';
import { DestinationResultsWithMap } from './destination-results-with-map';
import { SearchTabs } from './search-tabs';
import { StageSpecificSharing } from './stage-specific-sharing';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { CheckCircle, Search, MapPin, ExternalLink, ArrowRight, Plane, Globe, User, LogOut, Copy, Check, MessageCircle, Mail, Smartphone } from 'lucide-react';
import { AuthHeader } from '@/components/auth-header';
import { persistentStorage, STORAGE_KEYS } from '@/lib/persistent-storage';
import { trackEvent } from '@/lib/analytics';
import { useEffect } from 'react';

interface SearchStep {
  id: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  completed: boolean;
}

interface ProgressiveSearchStepperProps {
  onSearchComplete?: (results: any) => void;
}

export function ProgressiveSearchStepper({ onSearchComplete }: ProgressiveSearchStepperProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [searchResults, setSearchResults] = useState<any>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [shareCode, setShareCode] = useState<string>("");
  const [isShared, setIsShared] = useState(false);
  const [copied, setCopied] = useState(false);
  const [voteLimit, setVoteLimit] = useState<number>(3); // Limit number of votes per user
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [lastSearchData, setLastSearchData] = useState<any>(null);
  const [searchStartTime, setSearchStartTime] = useState<number>(0);
  const [step3ViewMode, setStep3ViewMode] = useState<'list' | 'map' | 'split'>('list');
  const [allDestinations, setAllDestinations] = useState<any[]>([]);
  const [currentBatch, setCurrentBatch] = useState(1);
  const [totalBatches, setTotalBatches] = useState(1);
  const [hasMoreResults, setHasMoreResults] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const { toast } = useToast();

  // Auto-load persisted search results when component mounts
  useEffect(() => {
    const persistedResults = persistentStorage.get(STORAGE_KEYS.SEARCH_RESULTS);
    if (persistedResults) {
      console.log('✅ Auto-loading persisted search results');
      setSearchResults(persistedResults);
      setCurrentStep(3); // Jump to results step

      if (onSearchComplete) {
        onSearchComplete(persistedResults);
      }
    }
  }, [onSearchComplete]);

  const steps: SearchStep[] = [
    {
      id: 1,
      title: "Plan Your Journey",
      description: "Enter your departure cities, travel dates, and preferences",
      icon: <Search className="w-5 h-5" />,
      completed: currentStep > 1
    },
    {
      id: 2,
      title: "Finding Destinations",
      description: "We're searching for destinations accessible from all your departure points",
      icon: <Globe className="w-5 h-5" />,
      completed: currentStep > 2
    },
    {
      id: 3,
      title: "Choose Destination",
      description: "Review destinations on interactive map and vote with your group",
      icon: <MapPin className="w-5 h-5" />,
      completed: currentStep > 3
    },
    {
      id: 4,
      title: "Travel Commitments",
      description: "Track bookings and confirm travel plans",
      icon: <Plane className="w-5 h-5" />,
      completed: currentStep > 4
    }
  ];

  const handleSearchStart = () => {
    setIsSearching(true);
    setCurrentStep(2);
    setSearchStartTime(Date.now());
  };

  const handleBackToSearch = () => {
    setCurrentStep(1);
    setSearchResults(null);
    setIsSearching(false);
    setShareCode("");
    setIsShared(false);

    // Don't clear form state - it should persist
    toast({
      title: "Back to search",
      description: "Your previous search form has been preserved",
    });
  };

  const handleSearchComplete = async (results: any) => {
    // Check if this is a progressive search request
    if (results.progressiveSearch) {
      await handleProgressiveSearch(results.searchData);
      return;
    }
    // Store search data for pagination - ensure we have the original search params
    const searchData = results?.searchData || results?.originalSearchData || {};

    // Validate and clean search data
    const cleanedSearchData = {
      ...searchData,
      departureCities: searchData.departureCities?.map((city: any) => ({
        city: typeof city === 'string' ? city : (city.city || city.name || ''),
        adults: city.adults || 1,
        children: city.children || 0
      })) || []
    };

    setLastSearchData(cleanedSearchData);

    // Calculate pagination info
    const totalDestinations = results.totalResults || results.totalDestinations || results.destinations?.length || 0;
    const calculatedTotalPages = Math.ceil(totalDestinations / 20);
    setTotalPages(calculatedTotalPages);
    setCurrentPage(1);

    // Store search results in persistent storage with pagination data
    if (results) {
      const resultsWithPagination = {
        ...results,
        searchData: cleanedSearchData,
        originalSearchData: searchData,
        currentPage: 1,
        totalPages: calculatedTotalPages
      };
      persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, resultsWithPagination, 120); // 2 hours expiry
      console.log('✅ Stored search results in persistent storage with pagination data');
    }

    // Ensure minimum display time for search animation (12 seconds total)
    const minimumDisplayTime = 12000;
    const elapsedTime = Date.now() - searchStartTime;
    const remainingTime = Math.max(0, minimumDisplayTime - elapsedTime);

    setTimeout(() => {
      setSearchResults(results);
      setCurrentStep(3);
      setIsSearching(false);

      // Trigger onSearchComplete callback if provided
      if (onSearchComplete) {
        onSearchComplete(results);
      }
    }, remainingTime);
  };

  // Progressive loading function
  const loadMoreResults = async (searchData: any, batch: number) => {
    try {
      const response = await fetch('/api/search/multi-provider', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...searchData,
          directFlightsOnly: searchData.nonStop || false,
          maxResults: 20,
          prioritizeProvider: 'balanced',
          multiProvider: true, // Always enable multi-provider with route enumeration
          useRouteEnumeration: true // Explicitly request route enumeration
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Progressive search HTTP error:', response.status, errorText);
        throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
      }

      // Check if response is JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const responseText = await response.text();
        console.error('Non-JSON response received:', responseText);
        throw new Error('API returned non-JSON response');
      }

      const batchResults = await response.json();
      
      console.log('🔍 Frontend received API response:', {
        hasDestinations: !!batchResults.destinations,
        destinationsIsArray: Array.isArray(batchResults.destinations),
        destinationsLength: batchResults.destinations?.length || 0,
        keys: Object.keys(batchResults),
        sampleDestination: batchResults.destinations?.[0]
      });
      
      // Validate response structure
      if (!batchResults || typeof batchResults !== 'object') {
        console.error('Invalid response structure:', batchResults);
        throw new Error('Invalid response format from API');
      }

      return batchResults;
    } catch (error) {
      console.error('Error loading more results:', error);
      return null;
    }
  };

  // Enhanced search handler with progressive loading
  const handleProgressiveSearch = async (searchData: any) => {
    setIsSearching(true);
    setCurrentStep(2);
    setLastSearchData(searchData);
    setSearchStartTime(Date.now());
    setAllDestinations([]);
    setCurrentBatch(1);
    setLoadingProgress(10);

    try {
      // Load first batch immediately
      const firstBatch = await loadMoreResults(searchData, 1);

      if (firstBatch && typeof firstBatch === 'object') {
        // Handle both successful results and empty results (no overlapping destinations)
        console.log('🧪 Frontend checking destinations:', {
          hasDestinations: !!firstBatch.destinations,
          isArray: Array.isArray(firstBatch.destinations),
          length: firstBatch.destinations?.length || 0,
          condition: !!(firstBatch.destinations && Array.isArray(firstBatch.destinations) && firstBatch.destinations.length > 0)
        });
        
        if (firstBatch.destinations && Array.isArray(firstBatch.destinations) && firstBatch.destinations.length > 0) {
          setAllDestinations(firstBatch.destinations);
          setTotalBatches(firstBatch.totalBatches || 1);
          setHasMoreResults(firstBatch.hasMore || false);
          setLoadingProgress(30);

          // Create initial results object for step 3
          const initialResults = {
            destinations: firstBatch.destinations,
            totalResults: firstBatch.totalResults || firstBatch.destinations.length,
            searchTime: firstBatch.searchTime || 0,
            source: firstBatch.source || 'amadeus-authentic',
            searchData
          };

          // Move to step 3 with initial results
          setTimeout(() => {
            setSearchResults(initialResults);
            setIsSearching(false);
            setCurrentStep(3);
            persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, initialResults);

            if (onSearchComplete) {
              onSearchComplete(initialResults);
            }
          }, 1500);

          // Continue loading remaining batches in background
          if (firstBatch.hasMore && firstBatch.totalBatches > 1) {
            loadRemainingBatches(searchData, firstBatch.totalBatches);
          }
        } else {
          // No destinations found - create empty results object and move to step 3
          console.log('🚫 No overlapping destinations found - moving to constraint analysis');

          const emptyResults = {
            destinations: [],
            totalResults: 0,
            searchTime: firstBatch.searchTime || 0,
            source: firstBatch.source || 'amadeus-authentic',
            searchData,
            hasNoOverlap: true, // Flag to indicate we should show the NoOverlapHandler
            departureCities: searchData.departureCities || []
          };

          // Move to step 3 with empty results after minimum display time
          setTimeout(() => {
            setSearchResults(emptyResults);
            setIsSearching(false);
            setCurrentStep(3);
            persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, emptyResults);

            if (onSearchComplete) {
              onSearchComplete(emptyResults);
            }
          }, 2000); // Shorter timeout for empty results
        }
      } else {
        throw new Error('Invalid or empty response from search API');
      }
    } catch (error) {
      console.error('Progressive search error:', error);
      setIsSearching(false);
      setCurrentStep(1);

      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      
      toast({
        title: "Search failed",
        description: `Unable to complete search: ${errorMessage}. Please try again with different departure cities.`,
        variant: "destructive"
      });
    }
  };

  // Load remaining batches in background
  const loadRemainingBatches = async (searchData: any, totalBatches: number) => {
    for (let batch = 2; batch <= totalBatches; batch++) {
      try {
        const batchResults = await loadMoreResults(searchData, batch);

        if (batchResults && batchResults.destinations.length > 0) {
          setAllDestinations(prev => {
            const newDestinations = [...prev, ...batchResults.destinations];

            // Update search results with new destinations
            const updatedResults = {
              destinations: newDestinations,
              totalResults: batchResults.totalResults,
              searchTime: batchResults.searchTime,
              source: batchResults.source,
              searchData,
              loadedBatches: batch,
              totalBatches
            };

            setSearchResults(updatedResults);
            persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, updatedResults);

            return newDestinations;
          });

          setCurrentBatch(batch);
          setHasMoreResults(batchResults.hasMore);
          setLoadingProgress(Math.min(95, 30 + (batch / totalBatches) * 65));
        }
      } catch (error) {
        console.error(`Error loading batch ${batch}:`, error);
      }
    }

    setLoadingProgress(100);
    setHasMoreResults(false);
  };

  const handleLoadMore = async (page: number) => {
    if (!lastSearchData || isLoadingMore) return;

    setIsLoadingMore(true);
    setCurrentPage(page);

    // Scroll to top of results section smoothly
    const resultsSection = document.querySelector('[data-results-section]');
    if (resultsSection) {
      resultsSection.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }

    try {
      // Ensure departureCities is properly formatted
      const searchData = {
        ...lastSearchData,
        departureCities: lastSearchData.departureCities?.map((city: any) => ({
          city: typeof city === 'string' ? city : (city.city || city.name || ''),
          adults: city.adults || 1,
          children: city.children || 0
        })) || [],
        page,
        limit: 20
      };

      console.log('Loading more results with data:', searchData);

      const response = await fetch('/api/search/multi-provider', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...searchData,
          directFlightsOnly: searchData.nonStop || false,
          maxResults: 20,
          prioritizeProvider: 'balanced'
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Server error response:', errorText);
        throw new Error(`Search failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      // Add original search data to results for future pagination
      data.searchData = searchData;
      data.originalSearchData = lastSearchData;

      // Update search results with new page data
      setSearchResults(data);

      // Store updated results in persistent storage
      persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, data, 120);

    } catch (error) {
      console.error('Load more failed:', error);
      toast({
        title: "Load failed",
        description: "Unable to load more results. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleDestinationSelected = (destination: any) => {
    console.log('🎯 Destination selected:', destination);

    // Store destination details using persistent storage with timestamp
    const destinationData = {
      ...destination,
      searchData: searchResults?.searchData || searchResults?.originalSearchData,
      departureCities: searchResults?.departureCities || [],
      _timestamp: Date.now(),
      _version: 'v1.0'
    };

    // Store in persistent storage (survives cache clearing)
    persistentStorage.set(STORAGE_KEYS.SELECTED_DESTINATION, destinationData, 60); // 60 minutes expiry

    // Also store search data for booking links
    if (searchResults?.searchData || searchResults?.originalSearchData) {
      persistentStorage.set(STORAGE_KEYS.SEARCH_DATA, searchResults.searchData || searchResults.originalSearchData, 60);
    }

    console.log('✅ Stored destination:', destination.city?.name || destination.city);

    // Navigate to destination details page
    const cityName = typeof destination.city === 'string' ? destination.city : destination.city?.name;
    const cleanCityName = cityName?.split(',')[0].trim().toLowerCase().replace(/\s+/g, '-') || 'destination';

    // Use wouter navigation
    window.location.href = `/destination-details/${cleanCityName}`;
  };

  const handleBackToStep = (targetStep: number) => {
    // Implement navigation rules
    if (targetStep === 1 && currentStep === 3) {
      // Step 3 can go back to step 1 (skip step 2 search animation)
      setCurrentStep(1);
      setSearchResults(null);

      // Clear persistent storage when starting a new search
      persistentStorage.remove(STORAGE_KEYS.SEARCH_RESULTS);
      persistentStorage.remove(STORAGE_KEYS.SEARCH_DATA);
      persistentStorage.remove(STORAGE_KEYS.SELECTED_DESTINATION);
    } else if (targetStep === 3 && currentStep === 4) {
      // Step 4 can go back to step 3 only if no bookings made
      // TODO: Check if any bookings have been made
      setCurrentStep(3);
    }
  };

  const handleBookingRedirect = (destination: any) => {
    // This will be handled by the destination cards
    window.open(`https://www.trip.com/flights/booking?destination=${destination.city.name}`, '_blank');
  };

  const getStepProgress = () => {
    return ((currentStep - 1) / (steps.length - 1)) * 100;
  };

  const getCurrentStage = () => {
    if (currentStep === 3) return 'destination-voting';
    if (currentStep === 4) return 'travel-commitments';
    return 'planning';
  };

  const shareResultsMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/share', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 401) {
          throw new Error('Authentication required');
        }
        throw new Error(errorData.error || 'Failed to share results');
      }

      return response.json();
    },
    onSuccess: (data) => {
      setShareCode(data.shareCode);
      setCurrentStep(5);
      trackEvent('share_trip_success', 'collaboration', 'Trip shared successfully');

      toast({
        title: "Trip shared successfully! 🎉",
        description: "Your friends can now vote on destinations and help plan your trip.",
      });
    },
    onError: (error: any) => {
      console.error('Error sharing trip:', error);
      trackEvent('share_trip_error', 'collaboration', 'Trip sharing failed');

      // Handle authentication errors specifically
      if (error.message?.includes('Authentication required') || error.message?.includes('401')) {
        toast({
          title: "Sign in required 🔐",
          description: "You need to sign in to share trips with friends and create collaborative plans.",
          action: (
            <button
              onClick={() => window.location.href = "/api/auth/providers"}
              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm"
            >
              Sign In
            </button>
          )
        });
      } else {
        toast({
          title: "Failed to share trip",
          description: "There was an error sharing your trip. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  const handleShare = () => {
    if (isShared) {
      // Copy to clipboard
      const shareUrl = `${window.location.origin}/shared-results/${shareCode}`;
      navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);

      toast({
        title: "Link copied!",
        description: "Share URL has been copied to your clipboard",
      });
    } else {
      // Create share with correct data structure for /api/share endpoint
      const shareData = {
        title: "Travel Destinations",
        description: "Vote on destinations and track travel commitments together",
        initiatorName: "Travel Organizer",
        initiatorEmail: "organizer@example.com",
        searchData: searchResults?.searchData || searchResults?.originalSearchData || {},
        searchResults: searchResults || {},
        friends: [], // Empty friends array for now
        votingDeadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        voteLimit: voteLimit
      };

      shareResultsMutation.mutate(shareData);
    }
  };

  const handleCopyShareCode = async () => {
    if (!shareCode) return;

    try {
      await navigator.clipboard.writeText(`${window.location.origin}/shared-results/${shareCode}`);
      setCopied(true);
      toast({
        title: "Share link copied!",
        description: "The link has been copied to your clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy: ', err);
      toast({
        title: "Copy failed",
        description: "Unable to copy to clipboard. Please copy the URL manually.",
        variant: "destructive",
      });
    }
  };

  const handleSocialShare = (platform: string) => {
    if (!shareCode) return;

    const shareUrl = `${window.location.origin}/shared-results/${shareCode}`;
    const shareText = "Check out these travel destinations and help me choose where to go!";

    switch (platform) {
      case 'whatsapp':
        window.open(`https://wa.me/?text=${encodeURIComponent(shareText + '\n\n' + shareUrl)}`, '_blank');
        break;
      case 'sms':
        window.open(`sms:?body=${encodeURIComponent(shareText + '\n\n' + shareUrl)}`, '_blank');
        break;
      case 'email':
        const subject = encodeURIComponent('Help me choose our travel destination!');
        const body = encodeURIComponent(`Hi!\n\n${shareText}\n\nClick this link to view the destinations and vote:\n${shareUrl}\n\nThanks!`);
        window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
        break;
    }

    toast({
      title: "Share link opened!",
      description: `Opening ${platform} to share your travel plan.`,
    });
  };

  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* Compact Progress Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-4 rounded-t-xl">
        <div className="flex items-center justify-center mb-3">
          <Badge variant="secondary" className="bg-white/20 text-white border-white/30 text-sm">
            Step {currentStep} of {steps.length}
          </Badge>
        </div>

        <div className="bg-white/20 p-1.5 rounded-lg backdrop-blur-sm mb-3">
          <Progress
            value={getStepProgress()}
            className="h-2 bg-white/30"
            style={{
              '--progress-background': 'rgb(255 255 255 / 0.3)',
              '--progress-foreground': 'rgb(255 255 255 / 0.9)'
            } as React.CSSProperties}
          />
        </div>

        <div className="flex justify-between items-center">
          {steps.map((step, index) => {
            const isClickable = step.id === 1 && currentStep > 1; // Only make step 1 clickable when we're beyond it

            return (
              <div key={step.id} className="flex items-center">
                <div
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-500 ${
                    step.id === currentStep
                      ? 'bg-white text-blue-600 shadow-lg shadow-white/30 scale-105'
                      : step.completed
                      ? 'bg-green-400 text-white shadow-lg shadow-green-400/30'
                      : 'bg-white/20 text-white border-2 border-white/30'
                  } ${isClickable ? 'cursor-pointer hover:scale-110 hover:shadow-xl' : ''}`}
                  onClick={isClickable ? () => handleBackToStep(1) : undefined}
                  title={isClickable ? 'Click to start a new search' : undefined}
                >
                  {step.completed ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : (
                    <div className="w-4 h-4">{step.icon}</div>
                  )}
                  {/* Material Design Ripple Effect */}
                  {step.id === currentStep && (
                    <div className="absolute inset-0 rounded-full bg-white opacity-20 animate-ping" />
                  )}
                </div>
                <div
                  className={`hidden lg:block ml-2 ${isClickable ? 'cursor-pointer' : ''}`}
                  onClick={isClickable ? () => handleBackToStep(1) : undefined}
                  title={isClickable ? 'Click to start a new search' : undefined}
                >
                  <div className={`font-medium text-white text-sm ${isClickable ? 'hover:text-yellow-200 transition-colors' : ''}`}>
                    {step.title}
                  </div>
                  <div className="text-xs text-white/80 max-w-28 leading-tight">
                    {step.description}
                  </div>
                </div>
                {/* Step Connector */}
                {index < steps.length - 1 && (
                  <div className="hidden lg:block flex-1 mx-3">
                    <div className={`h-0.5 transition-all duration-500 ${
                      step.completed ? 'bg-green-400' : 'bg-white/30'
                    }`} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step Content */}
      <Card className="border-0 shadow-lg">
        <CardContent className="p-6">
          {currentStep === 1 && (
            <div className="space-y-4">
              <div className="text-center space-y-1 mb-3">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Where can we go?
                </h2>
                <p className="text-gray-600 dark:text-gray-300 text-base">
                  Enter your departure cities to find direct destinations
                </p>
              </div>
              <SearchForm onSearchStart={handleSearchStart} onSearchComplete={handleSearchComplete} />

              {/* Search Tabs at the bottom */}
              <div className="pt-4 border-t border-gray-200">
                <SearchTabs
                  onSearchSelect={async (searchData) => {
                    // Parse the search data and execute actual search
                    console.log('Selected search data:', searchData);

                    // Clean up city names to remove airport codes
                    const cleanedSearchData = {
                      ...searchData,
                      departureCities: searchData.departureCities?.map((city: any) => ({
                        ...city,
                        city: typeof city.city === 'string' ? city.city.split(' (')[0] : city.city
                      })) || []
                    };

                    console.log('Cleaned search data:', cleanedSearchData);

                    // Start search animation
                    handleSearchStart();

                    try {
                      // Execute actual search using set intersection endpoint
                      const response = await fetch('/api/search/multi-provider', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          ...cleanedSearchData,
                          directFlightsOnly: cleanedSearchData.nonStop || false,
                          maxResults: 20,
                          prioritizeProvider: 'balanced'
                        }),
                      });

                      if (!response.ok) {
                        throw new Error(`Search failed: ${response.statusText}`);
                      }

                      const results = await response.json();

                      // Add search data to results for sharing functionality
                      results.searchData = cleanedSearchData;

                      // Use handleSearchComplete which includes minimum timing
                      handleSearchComplete(results);

                    } catch (error) {
                      console.error('Search failed:', error);
                      // Show error and reset
                      setTimeout(() => {
                        setCurrentStep(1);
                        setIsSearching(false);
                      }, 2000);
                    }
                  }}
                />
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="text-center space-y-1 mb-3">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Searching for Your Perfect Destinations
                </h2>
                <p className="text-gray-600 dark:text-gray-300 text-base">
                  We're finding destinations with flights from all your departure cities
                </p>
              </div>
              <SearchLoadingAnimation
                showingAnimation={isSearching}
                progressData={{
                  currentBatch,
                  totalBatches,
                  loadedDestinations: allDestinations.length,
                  totalDestinations: totalBatches * 3
                }}
              />
            </div>
          )}

          {currentStep === 3 && searchResults && (
            <div className="space-y-6" data-results-section>
              {/* Enhanced Header with Flat Blue Background */}
              {/*
              <div className="bg-blue-600 rounded-2xl p-6 shadow-2xl">

                <div className="flex items-center justify-between">
                  <div className="text-center flex-1 space-y-2">
                    <h2 className="text-3xl font-bold text-white drop-shadow-lg">
                      Choose Your Destination
                    </h2>
                    <p className="text-blue-100 text-lg font-medium">
                      {searchResults.destinations?.length || 0} destinations found that are accessible from all your departure cities
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={handleBackToSearch}
                    className="shrink-0 bg-white/20 border-white/30 text-white hover:bg-white/30 backdrop-blur-sm"
                  >
                    Back to Search
                  </Button>
                </div>

              </div>
              */}
              {/* Single Sharing Section - Prominently Displayed */}
              {/*
              <Card className="bg-white/95 backdrop-blur-sm border-2 border-blue-300 shadow-2xl">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-blue-600 rounded-xl shadow-lg">
                        <ExternalLink className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold mb-1 text-gray-800">
                          Share with Friends & Get Votes
                        </h3>
                        <p className="text-gray-600 font-medium">
                          Let friends vote on destinations (max {voteLimit} votes per person)
                        </p>
                        {!isShared && (
                          <div className="mt-2">
                            <label className="text-sm text-gray-500">Vote limit per person:</label>
                            <select
                              value={voteLimit}
                              onChange={(e) => setVoteLimit(Number(e.target.value))}
                              className="ml-2 px-2 py-1 border rounded text-sm"
                            >
                              <option value={1}>1 vote</option>
                              <option value={2}>2 votes</option>
                              <option value={3}>3 votes</option>
                              <option value={5}>5 votes</option>
                              <option value={999}>Unlimited</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                    {!isShared ? (
                      <Button
                        onClick={handleShare}
                        disabled={shareResultsMutation.isPending}
                        className="bg-blue-600 text-white hover:bg-blue-700 font-semibold shadow-lg"
                      >
                        {shareResultsMutation.isPending ? (
                          <>Creating Share Link...</>
                        ) : (
                          <>
                            Share Results
                            <ArrowRight className="h-4 w-4 ml-2" />
                          </>
                        )}
                      </Button>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          onClick={handleCopyShareCode}
                          variant="outline"
                          size="sm"
                          className="bg-white border-blue-300 text-blue-700 hover:bg-blue-50"
                        >
                          {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                          {copied ? "Copied!" : "Copy Link"}
                        </Button>
                        <Button
                          onClick={() => handleSocialShare('whatsapp')}
                          variant="outline"
                          size="sm"
                          className="bg-green-50 border-green-300 text-green-700 hover:bg-green-100"
                        >
                          <MessageCircle className="h-4 w-4 mr-2" />
                          WhatsApp
                        </Button>
                        <Button
                          onClick={() => handleSocialShare('sms')}
                          variant="outline"
                          size="sm"
                          className="bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100"
                        >
                          <Smartphone className="h-4 w-4 mr-2" />
                          SMS
                        </Button>
                        <Button
                          onClick={() => handleSocialShare('email')}
                          variant="outline"
                          size="sm"
                          className="bg-blue-50 border-blue-300 text-blue-700 hover:bg-blue-100"
                        >
                          <Mail className="h-4 w-4 mr-2" />
                          Email
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card> */}

              <EnhancedDestinationResults
                searchResults={searchResults || {}}
                searchData={searchResults?.searchData || searchResults?.originalSearchData || {}}
                onBookingRedirect={handleBookingRedirect}
                onDestinationSelected={handleDestinationSelected}
                onShareComplete={onSearchComplete}
                onLoadMore={handleLoadMore}
                onRetrySearch={handleSearchComplete}
                currentPage={currentPage}
                totalPages={totalPages}
                isLoading={isLoadingMore}
              />
            </div>
          )}

          {currentStep === 4 && searchResults && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-center flex-1 space-y-1">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Travel Commitments
                  </h2>
                  <p className="text-gray-600 dark:text-gray-300 text-base">
                    Track booking confirmations and travel status
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => handleBackToStep(3)}
                  className="shrink-0"
                >
                  Back to Destinations
                </Button>
              </div>

              <Card className="bg-gradient-to-r from-blue-600 to-purple-600 text-white">
                <CardContent className="p-6">
                  <StageSpecificSharing
                    stage="travel-commitments"
                    searchData={searchResults.searchData}
                    searchResults={searchResults}
                    selectedDestination={searchResults.selectedDestination}
                    onShareComplete={onSearchComplete}
                  />
                </CardContent>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}