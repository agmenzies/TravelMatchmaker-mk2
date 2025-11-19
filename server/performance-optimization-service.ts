/**
 * Performance Optimization Service
 * Consolidates all performance monitoring and optimization features
 */

import { amadeusCache } from './amadeus-cache';
import { optimizedDbService } from './optimized-database-service';

interface PerformanceMetrics {
  // API Performance
  apiCallDuration: number[];
  cacheHitRate: number;
  parallelRequestCount: number;
  
  // Database Performance
  queryDuration: number[];
  connectionPoolStats: any;
  
  // Memory Performance
  memoryUsage: number;
  cacheSize: number;
  
  // Overall Performance
  averageResponseTime: number;
  throughputPerMinute: number;
  errorRate: number;
}

class PerformanceOptimizationService {
  private metrics: PerformanceMetrics = {
    apiCallDuration: [],
    cacheHitRate: 0,
    parallelRequestCount: 0,
    queryDuration: [],
    connectionPoolStats: {},
    memoryUsage: 0,
    cacheSize: 0,
    averageResponseTime: 0,
    throughputPerMinute: 0,
    errorRate: 0
  };

  private requestCounts = {
    total: 0,
    errors: 0,
    lastMinute: 0,
    lastMinuteTimestamp: Date.now()
  };

  /**
   * Record API call performance
   */
  recordApiCall(duration: number, wasFromCache: boolean = false) {
    this.metrics.apiCallDuration.push(duration);
    
    // Keep only last 100 measurements
    if (this.metrics.apiCallDuration.length > 100) {
      this.metrics.apiCallDuration.shift();
    }
    
    // Update cache hit rate
    const totalCalls = this.metrics.apiCallDuration.length;
    const cachedCalls = wasFromCache ? 1 : 0;
    this.metrics.cacheHitRate = (this.metrics.cacheHitRate * (totalCalls - 1) + cachedCalls) / totalCalls;
    
    this.updateThroughput();
  }

  /**
   * Record parallel request execution
   */
  recordParallelExecution(requestCount: number, totalDuration: number) {
    this.metrics.parallelRequestCount = requestCount;
    
    // Calculate efficiency gain from parallelization
    const sequentialEstimate = this.getAverageApiDuration() * requestCount;
    const efficiency = sequentialEstimate > 0 ? (sequentialEstimate - totalDuration) / sequentialEstimate : 0;
    
    console.log(`🚀 Parallel execution: ${requestCount} requests in ${totalDuration}ms (${Math.round(efficiency * 100)}% faster than sequential)`);
  }

  /**
   * Record database query performance
   */
  recordDatabaseQuery(duration: number) {
    this.metrics.queryDuration.push(duration);
    
    // Keep only last 100 measurements
    if (this.metrics.queryDuration.length > 100) {
      this.metrics.queryDuration.shift();
    }
  }

  /**
   * Record request completion
   */
  recordRequest(success: boolean = true) {
    this.requestCounts.total++;
    if (!success) {
      this.requestCounts.errors++;
    }
    
    this.updateThroughput();
    this.updateErrorRate();
  }

  /**
   * Get current performance summary
   */
  getPerformanceSummary(): PerformanceMetrics {
    this.updateCurrentMetrics();
    return { ...this.metrics };
  }

  /**
   * Get optimization recommendations
   */
  getOptimizationRecommendations(): string[] {
    const recommendations: string[] = [];
    
    // API Performance recommendations
    if (this.metrics.cacheHitRate < 0.7) {
      recommendations.push('Consider increasing cache TTL or improving cache key strategies');
    }
    
    if (this.getAverageApiDuration() > 2000) {
      recommendations.push('API calls are slow - consider request optimization or alternative endpoints');
    }

    // Database recommendations
    if (this.getAverageDatabaseDuration() > 500) {
      recommendations.push('Database queries are slow - consider adding indexes or query optimization');
    }

    // Memory recommendations
    if (this.metrics.cacheSize > 100) { // MB
      recommendations.push('Cache size is large - consider more aggressive cleanup policies');
    }

    // Error rate recommendations
    if (this.metrics.errorRate > 0.05) { // 5%
      recommendations.push('High error rate detected - investigate failed requests');
    }

    return recommendations;
  }

  /**
   * Optimize system performance based on current metrics
   */
  async optimizeSystem(): Promise<void> {
    console.log('🔧 Starting system optimization...');
    
    const summary = this.getPerformanceSummary();
    
    // Clean up caches if they're too large
    if (summary.cacheSize > 50) { // MB
      console.log('🗑️ Cleaning up large caches...');
      amadeusCache.cleanup();
      optimizedDbService.clearCache();
    }

    // Optimize database if queries are slow
    if (this.getAverageDatabaseDuration() > 1000) {
      console.log('🗄️ Running database optimization...');
      await optimizedDbService.optimizeDatabase();
    }

    // Force garbage collection if available
    if (global.gc && this.metrics.memoryUsage > 500) { // MB
      console.log('🗑️ Running garbage collection...');
      global.gc();
    }

    console.log('✅ System optimization completed');
  }

  /**
   * Generate performance report
   */
  generateReport(): string {
    const summary = this.getPerformanceSummary();
    const recommendations = this.getOptimizationRecommendations();
    
    return `
# Performance Report - ${new Date().toISOString()}

## API Performance
- Average call duration: ${this.getAverageApiDuration()}ms
- Cache hit rate: ${Math.round(summary.cacheHitRate * 100)}%
- Parallel requests: ${summary.parallelRequestCount}

## Database Performance  
- Average query duration: ${this.getAverageDatabaseDuration()}ms
- Connection pool: ${JSON.stringify(summary.connectionPoolStats)}

## System Performance
- Memory usage: ${summary.memoryUsage}MB
- Cache size: ${summary.cacheSize}MB
- Throughput: ${summary.throughputPerMinute} req/min
- Error rate: ${Math.round(summary.errorRate * 100)}%

## Recommendations
${recommendations.map(r => `- ${r}`).join('\n')}
    `.trim();
  }

  // Private helper methods
  private updateCurrentMetrics() {
    // Update memory usage
    if (process.memoryUsage) {
      this.metrics.memoryUsage = process.memoryUsage().heapUsed / 1024 / 1024; // MB
    }

    // Update cache size
    this.metrics.cacheSize = 0; // Would need cache size from various services
    
    // Update average response time
    if (this.metrics.apiCallDuration.length > 0) {
      this.metrics.averageResponseTime = this.metrics.apiCallDuration.reduce((a, b) => a + b) / this.metrics.apiCallDuration.length;
    }

    // Update connection pool stats
    this.metrics.connectionPoolStats = optimizedDbService.getConnectionStats();
  }

  private updateThroughput() {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    
    if (now - this.requestCounts.lastMinuteTimestamp > 60000) {
      this.requestCounts.lastMinute = 0;
      this.requestCounts.lastMinuteTimestamp = now;
    }
    
    this.requestCounts.lastMinute++;
    this.metrics.throughputPerMinute = this.requestCounts.lastMinute;
  }

  private updateErrorRate() {
    this.metrics.errorRate = this.requestCounts.total > 0 
      ? this.requestCounts.errors / this.requestCounts.total 
      : 0;
  }

  private getAverageApiDuration(): number {
    return this.metrics.apiCallDuration.length > 0
      ? this.metrics.apiCallDuration.reduce((a, b) => a + b) / this.metrics.apiCallDuration.length
      : 0;
  }

  private getAverageDatabaseDuration(): number {
    return this.metrics.queryDuration.length > 0
      ? this.metrics.queryDuration.reduce((a, b) => a + b) / this.metrics.queryDuration.length
      : 0;
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.metrics = {
      apiCallDuration: [],
      cacheHitRate: 0,
      parallelRequestCount: 0,
      queryDuration: [],
      connectionPoolStats: {},
      memoryUsage: 0,
      cacheSize: 0,
      averageResponseTime: 0,
      throughputPerMinute: 0,
      errorRate: 0
    };
    
    this.requestCounts = {
      total: 0,
      errors: 0,
      lastMinute: 0,
      lastMinuteTimestamp: Date.now()
    };
  }
}

// Export singleton instance
export const performanceService = new PerformanceOptimizationService();

// Auto-optimization scheduling (runs every 10 minutes in production)
if (process.env.NODE_ENV === 'production') {
  setInterval(() => {
    performanceService.optimizeSystem().catch(console.error);
  }, 10 * 60 * 1000);
}

// Development utilities
if (process.env.NODE_ENV === 'development') {
  (global as any).performanceService = performanceService;
}