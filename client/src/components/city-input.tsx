
import { useState, useEffect, useRef, useMemo } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, Plane } from "lucide-react";
import { CitySearchResult } from "@/lib/types";

interface CityInputProps {
  value: string;
  onValueChange: (value: string) => void;
  onRemove: () => void;
  placeholder?: string;
  canRemove?: boolean;
  isDuplicate?: boolean;
}

// Priority mapping for major cities with multiple airports
const CITY_AIRPORT_PRIORITY: { [key: string]: string } = {
  'London': 'LHR',
  'New York': 'JFK', 
  'Paris': 'CDG',
  'Tokyo': 'NRT',
  'Milan': 'MXP',
  'Berlin': 'BER',
  'Chicago': 'ORD',
  'Los Angeles': 'LAX',
  'Washington': 'DCA',
  'Rome': 'FCO',
  'Barcelona': 'BCN',
  'Madrid': 'MAD',
  'Amsterdam': 'AMS',
  'Frankfurt': 'FRA',
  'Munich': 'MUC',
  'Vienna': 'VIE',
  'Zurich': 'ZUR'
};

function stripDiacritics(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function CityInput({ 
  value, 
  onValueChange, 
  onRemove, 
  placeholder = "Enter departure city...", 
  canRemove = true,
  isDuplicate = false
}: CityInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState<CitySearchResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  const doSearch = useMemo(() => {
    let t: any;
    return (raw: string) => {
      clearTimeout(t);
      t = setTimeout(async () => {
        controllerRef.current?.abort();
        const q = stripDiacritics(raw.trim());
        if (q.length < 2) { 
          setResults([]); 
          return; 
        }
        setLoading(true);
        try {
          const ctrl = new AbortController();
          controllerRef.current = ctrl;
          const searchQuery = encodeURIComponent(q.trim());
          const res = await fetch(`/api/cities/search?q=${searchQuery}`, { signal: ctrl.signal });
          if (!res.ok) {
            console.error('City search failed:', res.status);
            setResults([]);
            return;
          }
          const data = await res.json();
          const cities = data.cities || [];
          
          // Enhanced to capture IATA codes properly
          const processedCities = cities.map((city: any) => ({
            ...city,
            iataCode: city.code || city.iataCode,
            airports: city.airports?.map((airport: any) => ({
              ...airport,
              code: airport.code
            })) || []
          }));
          
          console.log(`🔍 Raw search results for "${q}":`, cities);
          
          // Process and deduplicate results
          const finalResults = processSearchResults(processedCities);
          console.log(`🔍 Processed search results for "${q}":`, finalResults);
          setResults(finalResults);
        } catch (error) { 
          if (error.name !== 'AbortError') {
            console.error('Search error:', error);
          }
        }
        finally { 
          setLoading(false); 
        }
      }, 250); // debounce 250ms
    };
  }, []);

  useEffect(() => {
    if (value && typeof value === 'string') {
      // Extract city code from value if it exists
      const match = value.match(/\(([^)]+)\)$/);
      if (match) {
        const code = match[1].split(',')[0].trim();
        setQuery(value.replace(/\s*\([^)]+\)$/, ''));
        // Find city by code in search results
        if (results.length > 0) {
          const city = results.find((c: any) => c.iataCode === code);
          if (city) {
            const formattedCity: CitySearchResult = {
              id: city.id || `${city.iataCode}-${city.name}`,
              name: city.name,
              country: city.address?.countryName || '',
              code: city.iataCode,
              airports: [{ code: city.iataCode, name: city.name }],
              thumbnailUrl: undefined
            };
            setSelectedCity(formattedCity);
          }
        }
      } else {
        setQuery(value);
      }
    }
  }, [value, results]);

  const handleInputChange = (newValue: string) => {
    setQuery(newValue);
    setSelectedCity(null);
    onValueChange(newValue);
    doSearch(newValue);
  };

  // Deduplicate and prioritize cities
  const processSearchResults = (rawResults: any[]) => {
    const cityMap = new Map<string, any>();
    
    rawResults.forEach((city: any) => {
      const cityKey = `${city.name.toLowerCase()}-${city.country?.toLowerCase() || ''}`;
      const existing = cityMap.get(cityKey);
      
      if (!existing) {
        // First entry for this city
        cityMap.set(cityKey, {
          ...city,
          primaryCode: city.code,
          alternativeCodes: []
        });
      } else {
        // Additional airport for existing city
        if (!existing.alternativeCodes.includes(city.code)) {
          existing.alternativeCodes.push(city.code);
        }
        
        // Check if this should be the primary airport
        const cityName = city.name;
        const priorityCode = CITY_AIRPORT_PRIORITY[cityName];
        
        if (priorityCode && city.code === priorityCode) {
          existing.primaryCode = city.code;
          existing.code = city.code;
        }
      }
    });
    
    return Array.from(cityMap.values());
  };

  const handleCitySelect = (city: any) => {
    // Use primary airport code for Amadeus API
    const primaryCode = city.primaryCode || city.code;
    
    const formattedCity: CitySearchResult = {
      id: city.id || `${primaryCode}-${city.name}`,
      name: city.name,
      country: city.country || '',
      code: primaryCode,
      airports: [
        { code: primaryCode, name: city.name, isPrimary: true },
        ...(city.alternativeCodes || []).map((code: string) => ({
          code,
          name: `${city.name} ${code}`,
          isPrimary: false
        }))
      ],
      thumbnailUrl: city.thumbnailUrl
    };
    
    const displayValue = `${city.name}, ${city.country} (${primaryCode})`;
    setSelectedCity(formattedCity);
    setQuery(`${city.name}, ${city.country}`);
    onValueChange(displayValue);
    setIsOpen(false);
  };

  const handleInputFocus = () => {
    setIsOpen(true);
  };

  const handleInputBlur = () => {
    // Delay hiding to allow for clicks on dropdown items
    setTimeout(() => setIsOpen(false), 200);
  };

  return (
    <div className="relative">
      <div className="flex items-center space-x-3">
        {selectedCity?.thumbnailUrl && (
          <img
            src={selectedCity.thumbnailUrl}
            alt={`${selectedCity.name} thumbnail`}
            className="w-16 h-10 rounded-lg object-cover shadow-sm city-thumbnail"
            onError={(e) => {
              // Hide image on error
              e.currentTarget.style.display = 'none';
            }}
          />
        )}
        <div className="flex-1 relative">
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => handleInputChange(e.target.value)}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            placeholder={placeholder}
            autoComplete="off"
            className={`w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
              isDuplicate 
                ? 'border-red-500 bg-red-50 focus:ring-red-500 focus:border-red-500' 
                : 'border-gray-300'
            }`}
          />
          {isDuplicate && (
            <div className="absolute top-full left-0 mt-1 text-xs text-red-600 bg-red-50 px-2 py-1 rounded border border-red-200">
              This city is already selected
            </div>
          )}
          
          {/* Autocomplete Dropdown */}
          {isOpen && (query.length >= 2 || results.length > 0) && (
            <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-lg shadow-lg mt-1 z-50 max-h-48 overflow-y-auto">
              {loading ? (
                <div className="p-3 text-sm text-gray-500">Searching...</div>
              ) : results.length > 0 ? (
                <div className="p-2 space-y-1">
                  {results.map((city: any) => (
                    <div
                      key={city.id || `${city.primaryCode || city.code}-${city.name}`}
                      onClick={() => handleCitySelect(city)}
                      className="flex items-center space-x-3 p-2 hover:bg-gray-50 rounded cursor-pointer"
                    >
                      <Plane className="h-4 w-4 text-gray-400" />
                      <div className="flex-1">
                        <div className="font-medium">{city.name}, {city.country}</div>
                        <div className="text-sm text-gray-500">
                          {city.primaryCode || city.code}
                          {city.alternativeCodes && city.alternativeCodes.length > 0 && (
                            <span className="text-xs text-gray-400 ml-2">
                              +{city.alternativeCodes.length} more
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : query.length >= 2 ? (
                <div className="p-3 text-sm text-gray-500">No cities found</div>
              ) : null}
            </div>
          )}
        </div>
        
        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRemove}
            className="text-red-500 hover:text-red-700 p-2"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
