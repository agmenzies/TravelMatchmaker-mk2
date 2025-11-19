import { useQuery } from "@tanstack/react-query";

interface OAuthProvider {
  name: string;
  enabled: boolean;
  displayName: string;
  color: string;
  icon: string;
}

export function useAvailableProviders() {
  const { data: providers, isLoading } = useQuery({
    queryKey: ['/api/auth/providers'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/auth/providers');
        if (!response.ok) {
          // Fallback to default providers if endpoint doesn't exist
          return {
            google: { enabled: true, displayName: 'Google', color: 'bg-blue-600 hover:bg-blue-700' },
            facebook: { enabled: false, displayName: 'Facebook (coming soon)', color: 'bg-gray-300' },
            microsoft: { enabled: false, displayName: 'Microsoft (Setup Required)', color: 'bg-gray-300' }
          };
        }
        return await response.json();
      } catch (error) {
        // Fallback to default providers
        return {
          google: { enabled: true, displayName: 'Google', color: 'bg-blue-600 hover:bg-blue-700' },
          facebook: { enabled: false, displayName: 'Facebook (coming soon)', color: 'bg-gray-300' },
          microsoft: { enabled: false, displayName: 'Microsoft (Setup Required)', color: 'bg-gray-300' }
        };
      }
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: false
  });

  return {
    providers: providers || {},
    isLoading
  };
}