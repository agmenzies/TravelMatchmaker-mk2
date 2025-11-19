import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Clock, Star, Search, MapPin, Calendar, Users, Bookmark, Plus, Edit2, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';

interface SearchTabsProps {
  onSearchSelect: (searchData: any) => void;
  className?: string;
}

interface SavedSearch {
  id: number;
  title: string;
  searchData: any;
  createdAt: string;
  updatedAt: string;
}

interface RecentSearch {
  id: number;
  searchData: any;
  createdAt: string;
  title?: string;
}

export function SearchTabs({ onSearchSelect, className = '' }: SearchTabsProps) {
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [selectedSearch, setSelectedSearch] = useState<any>(null);
  const [saveTitle, setSaveTitle] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch recent searches
  const { data: recentSearches = [], isLoading: recentLoading } = useQuery({
    queryKey: ['/api/search-history/recent'],
    retry: false,
  });

  // Fetch saved searches
  const { data: savedSearches = [], isLoading: savedLoading } = useQuery({
    queryKey: ['/api/saved-searches'],
    retry: false,
  });

  // Save search mutation
  const saveSearchMutation = useMutation({
    mutationFn: async (data: { title: string; searchData: any }) => {
      return await apiRequest('/api/saved-searches', {
        method: 'POST',
        body: data,
      });
    },
    onSuccess: () => {
      toast({
        title: "Search saved",
        description: "Your search has been saved successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/saved-searches'] });
      setSaveDialogOpen(false);
      setSaveTitle('');
    },
    onError: (error) => {
      toast({
        title: "Error saving search",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Delete saved search mutation
  const deleteSavedSearchMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest(`/api/saved-searches/${id}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      toast({
        title: "Search deleted",
        description: "Your saved search has been removed",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/saved-searches'] });
    },
    onError: (error) => {
      toast({
        title: "Error deleting search",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSearchSelect = (searchData: any) => {
    onSearchSelect(searchData);
  };

  const handleSaveSearch = (searchData: any) => {
    setSelectedSearch(searchData);
    setSaveDialogOpen(true);
  };

  const handleConfirmSave = () => {
    if (!saveTitle.trim()) {
      toast({
        title: "Title required",
        description: "Please enter a title for your saved search",
        variant: "destructive",
      });
      return;
    }

    saveSearchMutation.mutate({
      title: saveTitle.trim(),
      searchData: selectedSearch,
    });
  };

  const formatSearchSummary = (searchData: any) => {
    if (!searchData) return '';
    
    const cities = searchData.departureCities?.map((city: any) => 
      typeof city === 'string' ? city : city.city
    ).join(', ') || '';
    
    const date = searchData.departureDate ? format(new Date(searchData.departureDate), 'MMM d, yyyy') : '';
    const travelers = searchData.departureCities?.reduce((sum: number, city: any) => 
      sum + (city.adults || 0) + (city.children || 0), 0
    ) || 0;
    
    return `${cities} • ${date} • ${travelers} travelers`;
  };

  const RecentSearchCard = ({ search }: { search: RecentSearch }) => (
    <Card className="hover:shadow-md transition-shadow duration-200 cursor-pointer group">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0" onClick={() => handleSearchSelect(search.searchData)}>
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-gray-500 flex-shrink-0" />
              <span className="text-sm text-gray-500">
                {format(new Date(search.createdAt), 'MMM d, h:mm a')}
              </span>
            </div>
            <p className="text-sm font-medium text-gray-900 truncate mb-1">
              {formatSearchSummary(search.searchData)}
            </p>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <MapPin className="w-3 h-3" />
              <span>{search.searchData.departureCities?.length || 0} cities</span>
            </div>
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                handleSaveSearch(search.searchData);
              }}
              className="h-8 w-8 p-0"
            >
              <Bookmark className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const SavedSearchCard = ({ search }: { search: SavedSearch }) => (
    <Card className="hover:shadow-md transition-shadow duration-200 cursor-pointer group">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0" onClick={() => handleSearchSelect(search.searchData)}>
            <div className="flex items-center gap-2 mb-2">
              <Star className="w-4 h-4 text-yellow-500 flex-shrink-0" />
              <span className="text-sm font-semibold text-gray-900 truncate">
                {search.title}
              </span>
            </div>
            <p className="text-sm text-gray-600 truncate mb-1">
              {formatSearchSummary(search.searchData)}
            </p>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <Calendar className="w-3 h-3" />
              <span>Saved {format(new Date(search.createdAt), 'MMM d, yyyy')}</span>
            </div>
          </div>
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                deleteSavedSearchMutation.mutate(search.id);
              }}
              className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className={`bg-white rounded-xl border border-gray-200 shadow-sm ${className}`}>
      <Tabs defaultValue="recent" className="w-full">
        <div className="border-b border-gray-200">
          <TabsList className="grid w-full grid-cols-2 bg-transparent p-1">
            <TabsTrigger value="recent" className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Recent Searches
            </TabsTrigger>
            <TabsTrigger value="saved" className="flex items-center gap-2">
              <Star className="w-4 h-4" />
              Saved Searches
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="recent" className="p-4 space-y-3">
          {recentLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
              <p className="text-sm text-gray-500 mt-2">Loading recent searches...</p>
            </div>
          ) : recentSearches.length > 0 ? (
            <div className="space-y-2">
              {recentSearches.slice(0, 5).map((search: RecentSearch) => (
                <RecentSearchCard key={search.id} search={search} />
              ))}
              {recentSearches.length > 5 && (
                <div className="text-center pt-2">
                  <Button variant="ghost" size="sm" className="text-blue-600">
                    View all {recentSearches.length} searches
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              <Search className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-sm text-gray-500">No recent searches</p>
              <p className="text-xs text-gray-400 mt-1">Your recent searches will appear here</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="saved" className="p-4 space-y-3">
          {savedLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
              <p className="text-sm text-gray-500 mt-2">Loading saved searches...</p>
            </div>
          ) : savedSearches.length > 0 ? (
            <div className="space-y-2">
              {savedSearches.map((search: SavedSearch) => (
                <SavedSearchCard key={search.id} search={search} />
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Star className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-sm text-gray-500">No saved searches</p>
              <p className="text-xs text-gray-400 mt-1">Save your favorite searches for quick access</p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Save Search Dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Save Search</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label htmlFor="save-title" className="text-sm font-medium">
                Search Title
              </label>
              <Input
                id="save-title"
                value={saveTitle}
                onChange={(e) => setSaveTitle(e.target.value)}
                placeholder="Enter a title for this search..."
                className="w-full"
              />
            </div>
            {selectedSearch && (
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-600">
                  {formatSearchSummary(selectedSearch)}
                </p>
              </div>
            )}
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => setSaveDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmSave}
              disabled={saveSearchMutation.isPending}
            >
              {saveSearchMutation.isPending ? 'Saving...' : 'Save Search'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}