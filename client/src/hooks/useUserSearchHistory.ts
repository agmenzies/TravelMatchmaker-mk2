import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "./useAuth";
import type { UserSearchHistory, InsertUserSearchHistory } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export function useUserSearchHistory() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/user/search-history"],
    queryFn: async () => {
      try {
        const response = await apiRequest("GET", "/api/user/search-history");
        console.log('Search history API response:', response);
        return await response.json();
      } catch (error) {
        console.error('Search history API error:', error);
        throw error;
      }
    },
    enabled: isAuthenticated,
    retry: 1,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const searchHistory = data || [];

  const saveSearchMutation = useMutation({
    mutationFn: async (searchData: Omit<InsertUserSearchHistory, "userId">) => {
      if (!isAuthenticated) {
        throw new Error("Must be authenticated to save search history");
      }
      const response = await apiRequest("POST", "/api/user/search-history", searchData);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/search-history"] });
      toast({
        title: "Search saved",
        description: "Your search has been saved to your history",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error saving search",
        description: error.message || "Failed to save search",
        variant: "destructive",
      });
    },
  });

  const deleteSearchMutation = useMutation({
    mutationFn: async (searchId: number) => {
      const response = await apiRequest("DELETE", `/api/user/search-history/${searchId}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/search-history"] });
      toast({
        title: "Search deleted",
        description: "Search has been removed from your history",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error deleting search",
        description: error.message || "Failed to delete search",
        variant: "destructive",
      });
    },
  });

  const saveSearch = (data: { searchData: any; searchResults: any; title: string; isFavorite: boolean }) => {
    if (!isAuthenticated) {
      return;
    }
    
    const searchHistoryData = {
      searchData: data.searchData,
      searchResults: data.searchResults,
      title: data.title,
      isFavorite: data.isFavorite
    };
    
    saveSearchMutation.mutate(searchHistoryData);
  };

  const deleteSearch = (searchId: number) => {
    deleteSearchMutation.mutate(searchId);
  };

  return {
    searchHistory,
    isLoading,
    saveSearch,
    deleteSearch,
    isSaving: saveSearchMutation.isPending,
    isDeleting: deleteSearchMutation.isPending,
  };
}