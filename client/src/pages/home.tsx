import { SearchForm } from '@/components/search-form';
import { BackgroundSlideshow } from '@/components/background-slideshow';
import PWAInstallPrompt from '@/components/pwa-install-prompt';
import { SearchLoadingAnimation } from '@/components/search-loading-animation';
import { ProgressiveSearchStepper } from '@/components/progressive-search-stepper';
import { SearchResultsLoader } from '@/components/search-results-loader';
import { SearchCriteriaDisplay } from '@/components/search-criteria-display';
import { DestinationResultsWithMap } from '@/components/destination-results-with-map';
// Logo is now served from public directory


import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { persistentStorage, STORAGE_KEYS } from '@/lib/persistent-storage';

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [showingAnimation, setShowingAnimation] = useState(false);
  const [showHero, setShowHero] = useState(() => {
    // Check if hero was already hidden in this session
    return !sessionStorage.getItem('heroHidden');
  });

  const [searchResults, setSearchResults] = useState<any>(null);
  const [lastSearchData, setLastSearchData] = useState<any>(null);
  const [location, setLocation] = useLocation();
  const [useProgressiveFlow, setUseProgressiveFlow] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null); // State for error messages
  const [searchData, setSearchData] = useState<any>(null); // State to hold current search data


  // Check for persisted search results on component mount
  useEffect(() => {
    const persistedResults = persistentStorage.get(STORAGE_KEYS.SEARCH_RESULTS);
    const persistedData = persistentStorage.get(STORAGE_KEYS.SEARCH_DATA);

    if (persistedResults && persistedData) {
      console.log('✅ Found persisted search results on home page load');
      setSearchResults(persistedResults);
      setLastSearchData(persistedData);
      setShowHero(false); // Hide hero if we have results
      sessionStorage.setItem('heroHidden', 'true');
    }
  }, []);

  // Auto-hide hero after 10 seconds
  useEffect(() => {
    if (showHero) {
      const timer = setTimeout(() => {
        setShowHero(false);
        sessionStorage.setItem('heroHidden', 'true');
      }, 10000);

      return () => clearTimeout(timer);
    }
  }, [showHero]);

  const handleSearch = async (searchData: any) => {
    console.log('🔍 Starting optimized search with data:', searchData);

    try {
      setIsSearching(true);
      setSearchResults(null);
      setError(null);

      // Show immediate feedback to user
      console.log('⚡ Search initiated - processing request...');

      const startTime = Date.now();

      const response = await fetch('/api/search/multi-provider', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache'
        },
        body: JSON.stringify({
          ...searchData,
          optimize: true, // Request optimized response
          progressiveLoad: true,
          directFlightsOnly: searchData.nonStop || false,
          maxResults: 20,
          prioritizeProvider: 'balanced'
        }),
      });

      if (!response.ok) {
        let errorMessage = 'Search failed';
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        } catch (parseError) {
          console.error('Failed to parse error response:', parseError);
          errorMessage = `Search failed: ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      let data;
      try {
        const responseText = await response.text();
        if (!responseText) {
          throw new Error('No response from search API');
        }
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('Failed to parse search response:', parseError);
        throw new Error('Invalid response from search API');
      }

      const searchTime = Date.now() - startTime;

      console.log(`✅ Search completed in ${searchTime}ms:`, {
        destinations: data.destinations?.length || 0,
        cached: data.performance?.cached || false,
        serverTime: data.searchTime || 0
      });

      // Validate response structure
      if (!data.destinations || !Array.isArray(data.destinations)) {
        throw new Error('Invalid search results format');
      }

      setSearchResults(data);
      setSearchData(searchData);

      // Persist search results
      persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, data);
      persistentStorage.set(STORAGE_KEYS.SEARCH_DATA, searchData);

      // Analytics tracking
      if (data.performance) {
        console.log('📊 Search performance:', data.performance);
      }

    } catch (error) {
      console.error('❌ Search failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Search failed';
      setError(errorMessage);
    } finally {
      setIsSearching(false);
    }
  };

  const handleLoadMore = async (page: number) => {
    if (lastSearchData) {
      await handleSearch(lastSearchData, page);
    }
  };



  return (
    <div className="min-h-screen relative">
      {/* Background */}
      <div className="absolute inset-0 z-0">
        <BackgroundSlideshow />
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Main Content */}
        <div className="container mx-auto px-4 pt-8 pb-16">
          <div className="max-w-4xl mx-auto">
            {/* Hero Section */}
            {showHero && (
              <div className={`text-center mb-12 bg-gradient-to-r from-flyve-navy/90 to-flyve-teal/90 backdrop-blur-sm p-8 rounded-xl shadow-2xl relative overflow-hidden transition-all duration-[1500ms] ease-out ${
                showHero ? 'opacity-100 transform translate-y-0 scale-100' : 'opacity-0 transform -translate-y-12 scale-95'
              }`}>
                <div className="relative z-10">
                  <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 drop-shadow-lg">
                    Plan Your Next Adventure
                  </h1>
                  <p className="text-xl text-white/90 mb-6 drop-shadow-md">
                    Discover amazing destinations with friends and family
                  </p>
                  <div className="flex justify-center space-x-4 text-white/80">
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl">✈️</span>
                      <span>Flights</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl">🏨</span>
                      <span>Hotels</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="text-2xl">👥</span>
                      <span>Collaborate</span>
                    </div>
                  </div>
                </div>

                {/* Animated background elements */}
                <div className="absolute inset-0 overflow-hidden">
                  <div className="absolute top-4 left-4 w-16 h-16 bg-white/10 rounded-full animate-pulse" />
                  <div className="absolute bottom-4 right-4 w-20 h-20 bg-white/10 rounded-full animate-pulse delay-1000" />
                  <div className="absolute top-1/2 left-1/4 w-12 h-12 bg-white/10 rounded-full animate-pulse delay-500" />
                </div>
              </div>
            )}
            {/* Progressive Search Stepper */}
            {useProgressiveFlow && (
              <div className="bg-white/95 backdrop-blur-sm rounded-xl shadow-xl">
                <ProgressiveSearchStepper onSearchComplete={setSearchResults} />
              </div>
            )}

            {/* Fallback: Traditional Search Flow */}
            {!useProgressiveFlow && (
              <>
                {/* Search Form */}
                {!loading && !showingAnimation && !searchResults && (
                  <div className="bg-white/95 backdrop-blur-sm rounded-xl p-8 shadow-xl">
                    <SearchForm onSearch={handleSearch} />
                  </div>
                )}

                {/* Loading Animation */}
                {showingAnimation && (
                  <div className="bg-white/95 backdrop-blur-sm rounded-xl p-8 shadow-xl">
                    <SearchLoadingAnimation showingAnimation={showingAnimation} />
                  </div>
                )}
              </>
            )}
          </div>
        </div>



        {/* PWA Install Prompt */}
        <PWAInstallPrompt />
      </div>
    </div>
  );
}