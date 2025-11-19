import { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Plane, MapPin, Clock, Star, ExternalLink, Users, Calendar, Share2, X, ArrowRight, Map, List, Filter } from 'lucide-react';
import { useBatchCurrency, getCurrencySymbolFromCache, extractCityName } from '@/hooks/use-currency';
import { StageSpecificSharing } from './stage-specific-sharing';
import { format } from 'date-fns';
import { persistentStorage, STORAGE_KEYS } from '@/lib/persistent-storage';
import { Pagination } from './pagination';
import { DestinationCard } from './destination-card';
import { DestinationResultsWithMap } from './destination-results-with-map';
import { NoOverlapHandler } from '../../../archive/legacy-components/NoOverlapHandler';
import { SimpleMapVisual } from './simple-map-visual';
import { LeafletMapVisual } from './leaflet-map-visual';
import { MercatorMapVisual } from './mercator-map-visual';
import { InteractiveMercatorMap } from './interactive-mercator-map';
import { LazyMap } from './lazy-map';
import { CurrencyAwareDestinationCard } from './currency-aware-destination-card';
import { CompactDestinationCard } from './compact-destination-card';
import { CollapsibleShareSection } from './collapsible-share-section';
import { HeroImageCard, MinimalSmartCard, FeedStyleCard, HorizontalCompactCard } from './destination-card-layouts';

interface EnhancedDestinationResultsProps {
  searchResults?: any;
  destinations?: any[];
  searchData?: any;
  shareCode?: string;
  isSharedView?: boolean;
  onBookingRedirect?: (destination: any) => void;
  onShareComplete?: (shareCode: string) => void;
  onDestinationSelected?: (destination: any) => void;
  onLoadMore?: (page: number) => void;
  onRetrySearch?: (newDepartureCities: any[], departureDate: string, returnDate?: string) => void;
  currentPage?: number;
  totalPages?: number;
  isLoading?: boolean;
}

// Helper function to format flight duration - round to nearest hour
function formatFlightDuration(duration: string | number): string {
  let totalMinutes = 0;

  if (typeof duration === 'number') {
    totalMinutes = duration;
  } else if (typeof duration === 'string') {
    // Handle various formats: "2h 30m", "150", "2.5", "PT2H30M"
    if (duration.includes('h') && duration.includes('m')) {
      const hoursMatch = duration.match(/(\d+)h/);
      const minutesMatch = duration.match(/(\d+)m/);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
      const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
      totalMinutes = hours * 60 + minutes;
    } else if (duration.startsWith('PT')) {
      // Handle ISO 8601 duration format (PT2H30M)
      const hoursMatch = duration.match(/(\d+)H/);
      const minutesMatch = duration.match(/(\d+)M/);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 0;
      const minutes = minutesMatch ? parseInt(minutesMatch[1]) : 0;
      totalMinutes = hours * 60 + minutes;
    } else {
      // Handle numeric string (assume minutes)
      const parsed = parseInt(duration);
      if (!isNaN(parsed)) {
        totalMinutes = parsed;
      }
    }
  }

  if (totalMinutes === 0) {
    return 'N/A';
  }

  // Round to nearest hour
  const hours = Math.round(totalMinutes / 60);
  return hours === 1 ? '1 hour' : `${hours} hours`;
}

// Enhanced currency mapping with proper symbols (fallback only)
function getCurrencySymbol(currency: string): string {
  const symbols: { [key: string]: string } = {
    'USD': '$', 'EUR': '€', 'GBP': '£', 'JPY': '¥', 'CAD': 'C$',
    'AUD': 'A$', 'CHF': 'Fr', 'CNY': '¥', 'INR': '₹', 'KRW': '₩',
    'SGD': 'S$', 'HKD': 'HK$', 'NZD': 'NZ$', 'SEK': 'kr', 'NOK': 'kr',
    'DKK': 'kr', 'PLN': 'zł', 'CZK': 'Kč', 'HUF': 'Ft', 'RON': 'lei',
    'BGN': 'лв', 'HRK': 'kn', 'RSD': 'дин', 'RUB': '₽', 'TRY': '₺',
    'ILS': '₪', 'AED': 'د.إ', 'SAR': '﷼', 'QAR': 'ر.ق', 'KWD': 'د.ك',
    'BHD': 'د.ب', 'OMR': 'ر.ع', 'JOD': 'د.أ', 'LBP': 'ل.ل', 'EGP': 'ج.م',
    'MAD': 'د.م', 'TND': 'د.ت', 'DZD': 'د.ج', 'LYD': 'د.ل', 'ZAR': 'R',
    'NGN': '₦', 'KES': 'Ksh', 'UGX': 'USh', 'TZS': 'TSh', 'ETB': 'Br',
    'GHS': '₵', 'XOF': 'CFA', 'XAF': 'FCFA', 'MXN': '$', 'BRL': 'R$',
    'ARS': '$', 'CLP': '$', 'COP': '$', 'PEN': 'S/', 'UYU': '$U',
    'BOB': 'Bs', 'VES': 'Bs', 'PYG': '₲', 'THB': '฿', 'VND': '₫',
    'IDR': 'Rp', 'MYR': 'RM', 'PHP': '₱', 'KHR': '៛', 'LAK': '₭',
    'MMK': 'K', 'BDT': '৳', 'PKR': '₨', 'LKR': '₨', 'NPR': '₨',
    'AFN': '؋', 'IRR': '﷼', 'IQD': 'ع.د', 'SYP': '£', 'YER': '﷼',
    'UZS': 'so\'m', 'KZT': '₸', 'KGS': 'с', 'TJS': 'SM', 'TMT': 'T',
    'AZN': '₼', 'GEL': '₾', 'AMD': '֏', 'MDL': 'L', 'UAH': '₴',
    'BYN': 'Br', 'LTL': 'Lt', 'LVL': 'Ls', 'EEK': 'kr', 'MKD': 'ден',
    'ALL': 'L', 'BAM': 'KM', 'MNT': '₮', 'KPW': '₩',
    'TWD': 'NT$', 'MOP': 'MOP$', 'BND': 'B$', 'FJD': 'FJ$',
    'TOP': 'T$', 'WST': 'WS$', 'VUV': 'VT', 'PGK': 'K', 'SBD': 'SI$',
    'NCX': 'F', 'XPF': 'F'
  };
  return symbols[currency] || currency;
}

// Enhanced country-to-currency mapping
function getCurrencyForCountry(country: string): string {
  const countryToCurrency: { [key: string]: string } = {
    // Europe
    'United Kingdom': 'GBP', 'UK': 'GBP', 'England': 'GBP', 'Scotland': 'GBP', 'Wales': 'GBP', 'Northern Ireland': 'GBP',
    'Germany': 'EUR', 'France': 'EUR', 'Italy': 'EUR', 'Spain': 'EUR', 'Netherlands': 'EUR', 'Belgium': 'EUR',
    'Austria': 'EUR', 'Portugal': 'EUR', 'Greece': 'EUR', 'Ireland': 'EUR', 'Finland': 'EUR', 'Luxembourg': 'EUR',
    'Slovenia': 'EUR', 'Slovakia': 'EUR', 'Estonia': 'EUR', 'Latvia': 'EUR', 'Lithuania': 'EUR', 'Malta': 'EUR',
    'Cyprus': 'EUR', 'Switzerland': 'CHF', 'Norway': 'NOK', 'Sweden': 'SEK', 'Denmark': 'DKK', 'Iceland': 'ISK',
    'Poland': 'PLN', 'Czech Republic': 'CZK', 'Hungary': 'HUF', 'Romania': 'RON', 'Bulgaria': 'BGN',
    'Croatia': 'HRK', 'Serbia': 'RSD', 'Bosnia and Herzegovina': 'BAM', 'Montenegro': 'EUR', 'Albania': 'ALL',
    'North Macedonia': 'MKD', 'Moldova': 'MDL', 'Ukraine': 'UAH', 'Belarus': 'BYN', 'Russia': 'RUB',
    'Turkey': 'TRY', 'Georgia': 'GEL', 'Armenia': 'AMD', 'Azerbaijan': 'AZN',

    // North America
    'United States': 'USD', 'USA': 'USD', 'US': 'USD', 'America': 'USD',
    'Canada': 'CAD', 'Mexico': 'MXN',

    // Asia
    'China': 'CNY', 'Japan': 'JPY', 'India': 'INR', 'South Korea': 'KRW', 'Singapore': 'SGD',
    'Hong Kong': 'HKD', 'Taiwan': 'TWD', 'Thailand': 'THB', 'Vietnam': 'VND', 'Indonesia': 'IDR',
    'Malaysia': 'MYR', 'Philippines': 'PHP', 'Bangladesh': 'BDT', 'Pakistan': 'PKR', 'Sri Lanka': 'LKR',
    'Nepal': 'NPR', 'Myanmar': 'MMK', 'Cambodia': 'KHR', 'Laos': 'LAK', 'Mongolia': 'MNT',
    'Kazakhstan': 'KZT', 'Uzbekistan': 'UZS', 'Kyrgyzstan': 'KGS', 'Tajikistan': 'TJS', 'Turkmenistan': 'TMT',
    'Afghanistan': 'AFN', 'Iran': 'IRR', 'Iraq': 'IQD', 'Syria': 'SYP', 'Yemen': 'YER',

    // Middle East
    'Israel': 'ILS', 'Palestine': 'ILS', 'Jordan': 'JOD', 'Lebanon': 'LBP', 'Kuwait': 'KWD',
    'Saudi Arabia': 'SAR', 'UAE': 'AED', 'United Arab Emirates': 'AED', 'Qatar': 'QAR',
    'Bahrain': 'BHD', 'Oman': 'OMR',

    // Africa
    'South Africa': 'ZAR', 'Nigeria': 'NGN', 'Kenya': 'KES', 'Uganda': 'UGX', 'Tanzania': 'TZS',
    'Ethiopia': 'ETB', 'Ghana': 'GHS', 'Egypt': 'EGP', 'Morocco': 'MAD', 'Tunisia': 'TND',
    'Algeria': 'DZD', 'Libya': 'LYD',

    // Oceania
    'Australia': 'AUD', 'New Zealand': 'NZD', 'Fiji': 'FJD', 'Papua New Guinea': 'PGK',
    'Solomon Islands': 'SBD', 'Vanuatu': 'VUV', 'Tonga': 'TOP', 'Samoa': 'WST',

    // South America
    'Brazil': 'BRL', 'Argentina': 'ARS', 'Chile': 'CLP', 'Colombia': 'COP', 'Peru': 'PEN',
    'Uruguay': 'UYU', 'Bolivia': 'BOB', 'Venezuela': 'VES', 'Paraguay': 'PYG',
    'Ecuador': 'USD', 'Guyana': 'GYD', 'Suriname': 'SRD', 'French Guiana': 'EUR'
  };
  return countryToCurrency[country] || 'USD';
}

// Enhanced departure city currency mapping
function getCurrencySymbolForDeparture(departureCity: string): string {
  const cityToCurrency: { [key: string]: string } = {
    // UK Cities
    'London': '£', 'Edinburgh': '£', 'Manchester': '£', 'Birmingham': '£', 'Glasgow': '£',
    'Bristol': '£', 'Newcastle': '£', 'Belfast': '£', 'Liverpool': '£', 'Cardiff': '£',
    'Leeds': '£', 'Sheffield': '£', 'Nottingham': '£', 'Leicester': '£', 'Coventry': '£',

    // US Cities
    'New York': '$', 'Los Angeles': '$', 'Chicago': '$', 'Houston': '$', 'Phoenix': '$',
    'Philadelphia': '$', 'San Antonio': '$', 'San Diego': '$', 'Dallas': '$', 'San Jose': '$',
    'Austin': '$', 'Jacksonville': '$', 'Fort Worth': '$', 'Columbus': '$', 'Charlotte': '$',
    'San Francisco': '$', 'Indianapolis': '$', 'Seattle': '$', 'Denver': '$', 'Washington': '$',
    'Boston': '$', 'Nashville': '$', 'Baltimore': '$', 'Oklahoma City': '$', 'Louisville': '$',
    'Portland': '$', 'Las Vegas': '$', 'Memphis': '$', 'Detroit': '$', 'Milwaukee': '$',
    'Miami': '$', 'Atlanta': '$', 'Tampa': '$', 'Orlando': '$', 'Minneapolis': '$',

    // Canadian Cities
    'Toronto': 'C$', 'Montreal': 'C$', 'Vancouver': 'C$', 'Calgary': 'C$', 'Edmonton': 'C$',
    'Ottawa': 'C$', 'Winnipeg': 'C$', 'Quebec City': 'C$', 'Hamilton': 'C$', 'London, ON': 'C$',

    // European Cities
    'Paris': '€', 'Berlin': '€', 'Madrid': '€', 'Rome': '€', 'Amsterdam': '€', 'Vienna': '€',
    'Brussels': '€', 'Lisbon': '€', 'Athens': '€', 'Dublin': '€', 'Helsinki': '€', 'Luxembourg': '€',
    'Barcelona': '€', 'Milan': '€', 'Munich': '€', 'Hamburg': '€', 'Prague': 'Kč', 'Budapest': 'Ft',
    'Warsaw': 'zł', 'Stockholm': 'kr', 'Copenhagen': 'kr', 'Oslo': 'kr', 'Zurich': 'Fr',
    'Geneva': 'Fr', 'Bern': 'Fr', 'Basel': 'Fr',

    // Asian Cities
    'Tokyo': '¥', 'Osaka': '¥', 'Beijing': '¥', 'Shanghai': '¥', 'Hong Kong': 'HK$',
    'Singapore': 'S$', 'Seoul': '₩', 'Bangkok': '฿', 'Kuala Lumpur': 'RM', 'Manila': '₱',
    'Jakarta': 'Rp', 'Ho Chi Minh City': '₫', 'Hanoi': '₫', 'Mumbai': '₹', 'Delhi': '₹',
    'Bangalore': '₹', 'Chennai': '₹', 'Kolkata': '₹', 'Hyderabad': '₹', 'Pune': '₹',
    'Taipei': 'NT$', 'Macau': 'MOP$',

    // Middle Eastern Cities
    'Dubai': 'د.إ', 'Abu Dhabi': 'د.إ', 'Doha': 'ر.ق', 'Kuwait City': 'د.ك', 'Riyadh': '﷼',
    'Jeddah': '﷼', 'Tel Aviv': '₪', 'Jerusalem': '₪', 'Amman': 'د.أ', 'Beirut': 'ل.ل',
    'Cairo': 'ج.م', 'Casablanca': 'د.م', 'Tunis': 'د.ت', 'Algiers': 'د.ج',

    // African Cities
    'Cape Town': 'R', 'Johannesburg': 'R', 'Lagos': '₦', 'Nairobi': 'Ksh', 'Kampala': 'USh',
    'Dar es Salaam': 'TSh', 'Addis Ababa': 'Br', 'Accra': '₵',

    // Oceanian Cities
    'Sydney': 'A$', 'Melbourne': 'A$', 'Brisbane': 'A$', 'Perth': 'A$', 'Adelaide': 'A$',
    'Auckland': 'NZ$', 'Wellington': 'NZ$', 'Christchurch': 'NZ$', 'Suva': 'FJ$',

    // South American Cities
    'São Paulo': 'R$', 'Rio de Janeiro': 'R$', 'Buenos Aires': '$', 'Santiago': '$',
    'Bogotá': '$', 'Lima': 'S/', 'Montevideo': '$U', 'La Paz': 'Bs', 'Asunción': '₲',
    'Caracas': 'Bs', 'Quito': '$', 'Georgetown': 'GY$', 'Paramaribo': 'SRD'
  };

  // First try exact city match
  if (cityToCurrency[departureCity]) {
    return cityToCurrency[departureCity];
  }

  // Then try to extract city name from "City, Country" format
  const cityName = departureCity.split(',')[0].trim();
  if (cityToCurrency[cityName]) {
    return cityToCurrency[cityName];
  }

  // Default to USD if not found
  return '$';
}

// Enhanced price formatting with proper currency symbols
function formatPrice(price: string, currency: string): string {
  const numPrice = parseFloat(price);
  if (isNaN(numPrice)) return price;

  const symbol = getCurrencySymbol(currency);
  return `${symbol}${Math.round(numPrice)}`;
}

// Enhanced departure time formatting
function formatDepartureTime(timeString: string): string {
  if (!timeString) return '';

  try {
    const date = new Date(timeString);
    if (isNaN(date.getTime())) return timeString;

    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  } catch {
    return timeString;
  }
}



export function EnhancedDestinationResults({ 
  searchResults, 
  destinations: propDestinations,
  searchData, 
  shareCode, 
  isSharedView = false, 
  onBookingRedirect, 
  onShareComplete,
  onDestinationSelected,
  onLoadMore,
  onRetrySearch,
  currentPage = 1,
  totalPages = 1,
  isLoading = false
}: EnhancedDestinationResultsProps) {
  const [selectedStartingPoint, setSelectedStartingPoint] = useState<string>('all');
  const [isShareExpanded, setIsShareExpanded] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map' | 'split'>('list');
  const [selectedMapDestination, setSelectedMapDestination] = useState<string | null>(null);
  const [cardLayout, setCardLayout] = useState<'hero' | 'minimal' | 'feed' | 'horizontal'>('hero');

  // Use hero layout for list view, compact for split mode
  const activeCardLayout = viewMode === 'split' ? 'horizontal' : cardLayout;
  const destinationListRef = useRef<HTMLDivElement>(null);
  
  // Get all departure cities for currency lookup
  const departureCities = searchData?.departureCities?.map((city: any) => 
    typeof city === 'string' ? city : city.city
  ) || [];
  
  // Fetch currencies for all departure cities
  const { data: currencyData, isLoading: currencyLoading } = useBatchCurrency(departureCities);

  const destinations = propDestinations || searchResults?.destinations || [];

  // Handle map destination selection to scroll to corresponding list item
  const handleMapDestinationSelect = useCallback((destinationName: string) => {
    console.log(`🎯 handleMapDestinationSelect called with: ${destinationName}`);
    setSelectedMapDestination(destinationName);
    
    // Find the destination index and scroll to it
    const destinationIndex = destinations.findIndex((dest: any) => 
      dest.city?.name === destinationName || 
      dest.city?.displayName === destinationName ||
      dest.destination?.name === destinationName
    );
    
    console.log(`🎯 Found destination index: ${destinationIndex} for ${destinationName}`);
    console.log(`🎯 Available destinations:`, destinations.map((d: any) => d.city?.name || d.destination?.name));
    
    if (destinationIndex !== -1 && destinationListRef.current) {
      // Calculate scroll position - each destination card is approximately 200px high
      const scrollPosition = destinationIndex * 200;
      destinationListRef.current.scrollTo({
        top: scrollPosition,
        behavior: 'smooth'
      });
      
      console.log(`🗺️ Scrolling to destination ${destinationName} at index ${destinationIndex}, scrollTop: ${scrollPosition}`);
    } else {
      console.log(`❌ Could not scroll: destinationIndex=${destinationIndex}, ref=${!!destinationListRef.current}`);
    }
  }, [destinations]);

  // Store search results in persistent storage when they're available
  useEffect(() => {
    if (searchResults && destinations && searchData) {
      const searchResultsData = {
        destinations,
        searchData,
        _timestamp: Date.now(),
        _version: 'v1.0'
      };

      persistentStorage.set(STORAGE_KEYS.SEARCH_RESULTS, searchResultsData, 120); // 2 hours expiry
      persistentStorage.set(STORAGE_KEYS.SEARCH_DATA, searchData, 120);

      console.log('✅ Stored search results in persistent storage');
    }
  }, [searchResults, destinations, searchData]);

  // Safe access to departure cities with fallback (keeping original variable for compatibility)
  const originalDepartureCities = searchResults?.departureCities || searchData?.departureCities || [];

  if (!destinations || destinations.length === 0) {
    // Check if this is a no overlap scenario vs general empty state
    const hasNoOverlap = searchResults?.hasNoOverlap || false;
    const searchDepartureCities = searchResults?.departureCities || searchData?.departureCities || [];
    
    if (hasNoOverlap && searchDepartureCities.length > 0) {
      // Show NoOverlapHandler for constraint analysis and retry functionality
      return (
        <NoOverlapHandler
          departureCities={searchDepartureCities}
          onRetrySearch={onRetrySearch}
          searchData={searchData}
        />
      );
    }
    
    // Default empty state for other scenarios
    return (
      <div className="text-center py-12">
        <div className="bg-white rounded-xl shadow-lg p-8 border border-gray-200">
          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <MapPin className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No destinations found</h3>
          <p className="text-gray-600">Try adjusting your search criteria or departure cities</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Clean Header Layout */}
      <div className="space-y-4 mb-6">
        {/* Main Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg p-6 text-white shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex-1">
              <h2 className="text-3xl font-bold text-white drop-shadow-lg">
                Choose Your Destination
              </h2>
              <p className="text-blue-100 text-sm md:text-base mb-3">
                <strong>{destinations.length} destinations found</strong> that are accessible from all your departure cities
              </p>
              <div className="flex flex-wrap items-center gap-4 text-blue-100 text-sm">
                {searchData?.departureDate && (
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {format(new Date(searchData.departureDate), "MMM d, yyyy")}
                  </div>
                )}
                {searchData?.departureCities && (
                  <div className="flex items-center gap-1">
                    <Users className="w-4 h-4" />
                    {searchData.departureCities.reduce((sum: number, city: any) => sum + (city.adults || 0) + (city.children || 0), 0)} travelers
                  </div>
                )}
                {searchData?.returnDate && (
                  <div className="flex items-center gap-1">
                    <ArrowRight className="w-4 h-4" />
                    Return {format(new Date(searchData.returnDate), "MMM d")}
                  </div>
                )}
              </div>
            </div>
            <div className="lg:text-right">
              <Button
                variant="outline"
                size="sm"
                className="bg-white/20 border-white/30 text-white hover:bg-white/30"
                onClick={() => window.history.back()}
              >
                <ArrowRight className="w-4 h-4 mr-2 rotate-180" />
                Back to Search
              </Button>
            </div>
          </div>
        </div>

        {/* Collapsible Sharing Section */}
        {!isSharedView && (
          <CollapsibleShareSection 
            searchData={searchData}
            destinations={destinations}
            searchResults={searchResults}
            onShareComplete={onShareComplete}
          />
        )}
      </div>

      {/* View Controls */}
      <div className="flex items-center justify-between bg-white/95 backdrop-blur-sm rounded-lg p-3 shadow-sm border border-gray-200 mb-6">
        <div className="flex items-center gap-4">
          <div className="flex items-center space-x-1 bg-gray-100 rounded-lg p-1">
            <Button
              variant={viewMode === 'list' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 text-xs rounded-md transition-all ${
                viewMode === 'list' 
                  ? 'bg-blue-600 text-white shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <List className="w-3 h-3 mr-1" />
              List
            </Button>
            <Button
              variant={viewMode === 'split' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('split')}
              className={`px-3 py-1.5 text-xs rounded-md transition-all ${
                viewMode === 'split' 
                  ? 'bg-blue-600 text-white shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Filter className="w-3 h-3 mr-1" />
              Split
            </Button>
            <Button
              variant={viewMode === 'map' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('map')}
              className={`px-3 py-1.5 text-xs rounded-md transition-all ${
                viewMode === 'map' 
                  ? 'bg-blue-600 text-white shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Map className="w-3 h-3 mr-1" />
              Map
            </Button>
          </div>
          
          {departureCities.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Show flights from:</span>
              <Select value={selectedStartingPoint} onValueChange={setSelectedStartingPoint}>
                <SelectTrigger className="w-36 h-8 text-xs">
                  <SelectValue placeholder="All cities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All cities</SelectItem>
                  {departureCities.map((city: any, index: number) => (
                    <SelectItem key={index} value={city.city}>
                      {city.city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">
            {destinations.length} results
          </span>
        </div>
      </div>

      {/* Map or List View */}
      {viewMode === 'map' && (
        <div className="bg-white rounded-lg shadow-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Interactive Flight Map</h3>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span>Powered by</span>
              <span className="font-medium text-blue-600">OpenStreetMap</span>
            </div>
          </div>
          <InteractiveMercatorMap
            destinations={destinations}
            departureCities={departureCities}
            showAnimations={true}
            onDestinationSelect={handleMapDestinationSelect}
          />
        </div>
      )}

      {viewMode === 'split' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-gray-900">Destinations</h3>
            <div 
              ref={destinationListRef}
              className="space-y-6 max-h-[600px] overflow-y-auto pr-2"
            >
              {destinations.map((destination: any, index: number) => {
                const isHighlighted = selectedMapDestination && (
                  destination.city?.name === selectedMapDestination ||
                  destination.city?.displayName === selectedMapDestination ||
                  destination.destination?.name === selectedMapDestination
                );
                
                return (
                  <div 
                    key={index}
                    className={`transition-all duration-300 ${
                      isHighlighted ? 'ring-2 ring-blue-500 rounded-lg' : ''
                    }`}
                  >
                    <HorizontalCompactCard
                      destination={destination}
                      onViewDetails={onDestinationSelected}
                      currencyData={currencyData} 
                    />
                  </div>
                );
              })}
            </div>
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Flight Route Map</h3>
            <LazyMap 
              destinations={destinations}
              departureCities={departureCities}
              showAnimations={true}
              onDestinationSelect={handleMapDestinationSelect}
              className="w-full h-[400px]"
            />
          </div>
        </div>
      )}

      {/* Enhanced Destination Cards for List View */}
      {viewMode === 'list' && (
        <div className="space-y-4">


          {/* Dynamic Grid Layout Based on Card Type */}
          <div className={`${
            activeCardLayout === 'hero' ? 'grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3' :
            activeCardLayout === 'minimal' ? 'grid gap-4 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' :
            activeCardLayout === 'feed' ? 'grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5' :
            'space-y-3'
          }`}>
            {destinations.map((destination: any, index: number) => {
              const CardComponent = 
                activeCardLayout === 'hero' ? HeroImageCard :
                activeCardLayout === 'minimal' ? MinimalSmartCard :
                activeCardLayout === 'feed' ? FeedStyleCard :
                HorizontalCompactCard;

              return (
                <CardComponent
                  key={index}
                  destination={destination}
                  onViewDetails={onDestinationSelected}
                  currencyData={currencyData} 
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default EnhancedDestinationResults;
