import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { EnhancedDestinationResults } from './enhanced-destination-results';
import { persistentStorage, STORAGE_KEYS } from '@/lib/persistent-storage';

export function SearchResultsLoader() {
  const [_, setLocation] = useLocation();
  const [searchResults, setSearchResults] = useState<any>(null);
  const [searchData, setSearchData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadPersistedResults = () => {
      console.log('🔍 Loading persisted search results...');
      
      const storedResults = persistentStorage.get(STORAGE_KEYS.SEARCH_RESULTS);
      const storedData = persistentStorage.get(STORAGE_KEYS.SEARCH_DATA);
      
      if (storedResults && storedData) {
        console.log('✅ Found persisted search results:', (storedResults as any)?.destinations?.length || 0, 'destinations');
        setSearchResults(storedResults);
        setSearchData(storedData);
      } else {
        console.log('❌ No persisted search results found');
      }
      
      setIsLoading(false);
    };

    // Load persisted results after a short delay to ensure storage is ready
    const timer = setTimeout(loadPersistedResults, 100);
    
    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!searchResults || !searchData) {
    return null; // Let the main app handle the empty state
  }

  return (
    <EnhancedDestinationResults
      searchResults={searchResults}
      destinations={searchResults.destinations}
      searchData={searchData}
      onDestinationSelected={(destination) => {
        // Store selected destination for details page
        persistentStorage.set(STORAGE_KEYS.SELECTED_DESTINATION, destination, 60);
        setLocation('/destination-details');
      }}
    />
  );
}