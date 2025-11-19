import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
}

interface CurrencyResponse {
  city: string;
  currency: CurrencyInfo;
  cached: boolean;
}

interface BatchCurrencyResponse {
  currencies: { [cityName: string]: CurrencyInfo };
  count: number;
}

/**
 * Hook to get currency information for a single city
 */
export function useCurrency(cityName: string | undefined) {
  return useQuery({
    queryKey: ['currency', cityName],
    queryFn: async (): Promise<CurrencyResponse> => {
      if (!cityName) {
        throw new Error('City name is required');
      }
      
      // Clean city name (remove country and airport codes)
      const cleanCityName = cityName.split(',')[0].trim();
      
      return apiRequest(`/api/currency/${encodeURIComponent(cleanCityName)}`);
    },
    enabled: !!cityName,
    staleTime: 24 * 60 * 60 * 1000, // 24 hours - currencies don't change often
    gcTime: 7 * 24 * 60 * 60 * 1000, // 7 days
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to get currency information for multiple cities at once
 */
export function useBatchCurrency(cityNames: string[]) {
  return useQuery({
    queryKey: ['currencies', 'batch', cityNames.sort()],
    queryFn: async (): Promise<BatchCurrencyResponse> => {
      if (!cityNames || cityNames.length === 0) {
        return { currencies: {}, count: 0 };
      }
      
      // Clean city names (remove country and airport codes)
      const cleanCityNames = cityNames.map(city => city.split(',')[0].trim());
      
      return apiRequest('/api/currencies/batch', {
        method: 'POST',
        body: JSON.stringify({ cities: cleanCityNames }),
        headers: {
          'Content-Type': 'application/json',
        },
      });
    },
    enabled: cityNames.length > 0,
    staleTime: 24 * 60 * 60 * 1000, // 24 hours
    gcTime: 7 * 24 * 60 * 60 * 1000, // 7 days
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

/**
 * Utility function to get currency symbol from cached data
 */
export function getCurrencySymbolFromCache(
  currencies: { [cityName: string]: CurrencyInfo } | undefined,
  cityName: string,
  fallback: string = '$'
): string {
  if (!currencies || !cityName) {
    return fallback;
  }
  
  const cleanCityName = cityName.split(',')[0].trim();
  const currency = currencies[cleanCityName];
  
  return currency?.symbol || fallback;
}

/**
 * Utility function to extract departure city name from various formats
 */
export function extractCityName(cityInput: string): string {
  if (!cityInput) return '';
  
  // Handle formats like:
  // "London, UK (LHR, LGW)" -> "London"
  // "New York" -> "New York"
  // "Edinburgh" -> "Edinburgh"
  return cityInput.split(',')[0].trim();
}