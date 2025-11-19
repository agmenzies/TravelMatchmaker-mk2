import { SearchFormData, SearchResponse } from "./types";

export interface SavedSearch {
  id: string;
  title: string;
  searchData: SearchFormData;
  results?: SearchResponse;
  createdAt: Date;
  lastUsed: Date;
}

export interface SearchHistoryItem {
  id: string;
  searchData: SearchFormData;
  results?: SearchResponse;
  timestamp: Date;
}

const SEARCH_HISTORY_KEY = 'highflyve_search_history';
const SAVED_SEARCHES_KEY = 'highflyve_saved_searches';
const MAX_HISTORY_ITEMS = 20;
const MAX_SAVED_SEARCHES = 50;

// Search History Functions
export function getSearchHistory(): SearchHistoryItem[] {
  try {
    const stored = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!stored) return [];
    
    const history = JSON.parse(stored);
    return history.map((item: any) => ({
      ...item,
      timestamp: new Date(item.timestamp)
    }));
  } catch (error) {
    console.error('Error loading search history:', error);
    return [];
  }
}

export function addToSearchHistory(searchData: SearchFormData, results?: SearchResponse): void {
  try {
    const history = getSearchHistory();
    
    // Check if this exact search already exists
    const existingIndex = history.findIndex(item => 
      JSON.stringify(item.searchData) === JSON.stringify(searchData)
    );
    
    if (existingIndex !== -1) {
      // Update existing item timestamp
      history[existingIndex].timestamp = new Date();
      history[existingIndex].results = results;
    } else {
      // Add new item
      const newItem: SearchHistoryItem = {
        id: Date.now().toString(),
        searchData,
        results,
        timestamp: new Date()
      };
      history.unshift(newItem);
    }
    
    // Keep only the most recent items
    const trimmedHistory = history.slice(0, MAX_HISTORY_ITEMS);
    
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(trimmedHistory));
  } catch (error) {
    console.error('Error saving search history:', error);
  }
}

export function clearSearchHistory(): void {
  try {
    localStorage.removeItem(SEARCH_HISTORY_KEY);
  } catch (error) {
    console.error('Error clearing search history:', error);
  }
}

// Saved Searches Functions
export function getSavedSearches(): SavedSearch[] {
  try {
    const stored = localStorage.getItem(SAVED_SEARCHES_KEY);
    if (!stored) return [];
    
    const saved = JSON.parse(stored);
    return saved.map((item: any) => ({
      ...item,
      createdAt: new Date(item.createdAt),
      lastUsed: new Date(item.lastUsed)
    }));
  } catch (error) {
    console.error('Error loading saved searches:', error);
    return [];
  }
}

export function saveSearch(title: string, searchData: SearchFormData, results?: SearchResponse): string {
  try {
    const savedSearches = getSavedSearches();
    
    const newSearch: SavedSearch = {
      id: Date.now().toString(),
      title,
      searchData,
      results,
      createdAt: new Date(),
      lastUsed: new Date()
    };
    
    savedSearches.unshift(newSearch);
    
    // Keep only the most recent saves
    const trimmedSaves = savedSearches.slice(0, MAX_SAVED_SEARCHES);
    
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(trimmedSaves));
    
    return newSearch.id;
  } catch (error) {
    console.error('Error saving search:', error);
    throw error;
  }
}

export function updateSavedSearchUsage(id: string): void {
  try {
    const savedSearches = getSavedSearches();
    const searchIndex = savedSearches.findIndex(search => search.id === id);
    
    if (searchIndex !== -1) {
      savedSearches[searchIndex].lastUsed = new Date();
      localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(savedSearches));
    }
  } catch (error) {
    console.error('Error updating saved search usage:', error);
  }
}

export function deleteSavedSearch(id: string): void {
  try {
    const savedSearches = getSavedSearches();
    const filteredSearches = savedSearches.filter(search => search.id !== id);
    localStorage.setItem(SAVED_SEARCHES_KEY, JSON.stringify(filteredSearches));
  } catch (error) {
    console.error('Error deleting saved search:', error);
  }
}

// Cookie functions for cross-session persistence
export function setSearchCookie(searchData: SearchFormData): void {
  try {
    const cookieValue = encodeURIComponent(JSON.stringify(searchData));
    document.cookie = `highflyve_last_search=${cookieValue}; path=/; max-age=${7 * 24 * 60 * 60}`; // 7 days
  } catch (error) {
    console.error('Error setting search cookie:', error);
  }
}

export function getSearchCookie(): SearchFormData | null {
  try {
    const cookies = document.cookie.split(';');
    const searchCookie = cookies.find(cookie => cookie.trim().startsWith('highflyve_last_search='));
    
    if (!searchCookie) return null;
    
    const cookieValue = searchCookie.split('=')[1];
    return JSON.parse(decodeURIComponent(cookieValue));
  } catch (error) {
    console.error('Error getting search cookie:', error);
    return null;
  }
}