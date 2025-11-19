/**
 * Optimized Query Client Configuration
 * Enhanced with intelligent caching, request deduplication, and performance monitoring
 */

import { QueryClient, QueryFunction, QueryKey } from "@tanstack/react-query";

// Enhanced error handling with structured error responses
async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    let errorMessage: string;
    let errorDetails: any = null;
    
    try {
      const text = await res.text();
      if (text) {
        try {
          errorDetails = JSON.parse(text);
          errorMessage = errorDetails.message || errorDetails.error || text;
        } catch {
          errorMessage = text;
        }
      } else {
        errorMessage = res.statusText;
      }
    } catch {
      errorMessage = res.statusText;
    }
    
    const error = new Error(`${res.status}: ${errorMessage}`);
    (error as any).status = res.status;
    (error as any).details = errorDetails;
    throw error;
  }
}

// Request deduplication cache
const requestCache = new Map<string, Promise<Response>>();

// Enhanced API request with automatic deduplication and retry logic
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown,
  options: { 
    dedupe?: boolean;
    timeout?: number;
    retries?: number;
  } = {}
): Promise<Response> {
  const { dedupe = true, timeout = 30000, retries = 1 } = options;
  
  // Create cache key for deduplication
  const cacheKey = dedupe ? `${method}:${url}:${JSON.stringify(data)}` : null;
  
  // Return existing request if deduplication is enabled
  if (cacheKey && requestCache.has(cacheKey)) {
    return requestCache.get(cacheKey)!;
  }
  
  const makeRequest = async (): Promise<Response> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    
    try {
      const res = await fetch(url, {
        method,
        headers: data ? { "Content-Type": "application/json" } : {},
        body: data ? JSON.stringify(data) : undefined,
        credentials: "include",
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      await throwIfResNotOk(res);
      return res;
    } catch (error) {
      clearTimeout(timeoutId);
      
      // Remove from cache on error
      if (cacheKey) {
        requestCache.delete(cacheKey);
      }
      
      throw error;
    }
  };
  
  // Execute with retry logic
  let lastError: Error;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const requestPromise = makeRequest();
      
      // Cache the promise for deduplication
      if (cacheKey) {
        requestCache.set(cacheKey, requestPromise);
        
        // Cleanup cache after completion
        requestPromise.finally(() => {
          setTimeout(() => requestCache.delete(cacheKey), 1000);
        });
      }
      
      return await requestPromise;
    } catch (error) {
      lastError = error as Error;
      
      // Don't retry on client errors (4xx)
      if ((error as any).status >= 400 && (error as any).status < 500) {
        break;
      }
      
      // Wait before retry (exponential backoff)
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
      }
    }
  }
  
  throw lastError!;
}

// Intelligent query function with caching strategies
type UnauthorizedBehavior = "returnNull" | "throw";

export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
  cacheStrategy?: 'standard' | 'aggressive' | 'minimal';
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior, cacheStrategy = 'standard' }) =>
  async ({ queryKey, signal }) => {
    const url = queryKey.join("/") as string;
    
    // Determine cache headers based on strategy
    const headers: HeadersInit = { credentials: "include" };
    
    switch (cacheStrategy) {
      case 'aggressive':
        headers['Cache-Control'] = 'max-age=300'; // 5 minutes
        break;
      case 'minimal':
        headers['Cache-Control'] = 'no-cache';
        break;
      default:
        // Standard - let browser decide
        break;
    }
    
    const res = await fetch(url, {
      credentials: "include",
      headers,
      signal
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

// Performance monitoring utilities
class QueryPerformanceMonitor {
  private metrics = new Map<string, {
    count: number;
    totalTime: number;
    avgTime: number;
    lastUpdate: number;
  }>();
  
  recordQuery(queryKey: QueryKey, duration: number) {
    const key = Array.isArray(queryKey) ? queryKey.join('/') : String(queryKey);
    const existing = this.metrics.get(key) || { count: 0, totalTime: 0, avgTime: 0, lastUpdate: 0 };
    
    existing.count++;
    existing.totalTime += duration;
    existing.avgTime = existing.totalTime / existing.count;
    existing.lastUpdate = Date.now();
    
    this.metrics.set(key, existing);
  }
  
  getSlowQueries(threshold: number = 1000): Array<{ key: string; avgTime: number; count: number }> {
    return Array.from(this.metrics.entries())
      .filter(([, metrics]) => metrics.avgTime > threshold)
      .map(([key, metrics]) => ({ key, avgTime: metrics.avgTime, count: metrics.count }))
      .sort((a, b) => b.avgTime - a.avgTime);
  }
  
  clear() {
    this.metrics.clear();
  }
}

const performanceMonitor = new QueryPerformanceMonitor();

// Optimized Query Client with intelligent defaults
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw", cacheStrategy: 'standard' }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      retry: (failureCount, error: any) => {
        // Don't retry on 4xx errors (client errors)
        if (error?.status >= 400 && error?.status < 500) {
          return false;
        }
        // Retry up to 2 times for server errors
        return failureCount < 2;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
    mutations: {
      retry: (failureCount, error: any) => {
        // Don't retry mutations on client errors
        if (error?.status >= 400 && error?.status < 500) {
          return false;
        }
        // Only retry once for mutations
        return failureCount < 1;
      },
      retryDelay: 1000,
    },
  },
});

// Add performance monitoring
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'observerResultsUpdated') {
    const query = event.query;
    if (query.state.dataUpdatedAt > 0) {
      const duration = query.state.dataUpdatedAt - (query.state.fetchFailureCount > 0 ? 0 : query.state.dataUpdatedAt);
      if (duration > 0) {
        performanceMonitor.recordQuery(query.queryKey, duration);
      }
    }
  }
});

// Export utilities for debugging
export const queryUtils = {
  getSlowQueries: () => performanceMonitor.getSlowQueries(),
  clearMetrics: () => performanceMonitor.clear(),
  getCacheStats: () => ({
    queries: queryClient.getQueryCache().getAll().length,
    mutations: queryClient.getMutationCache().getAll().length
  }),
  clearCache: () => queryClient.clear()
};

// Development helpers
if (process.env.NODE_ENV === 'development') {
  (window as any).queryUtils = queryUtils;
  (window as any).queryClient = queryClient;
}