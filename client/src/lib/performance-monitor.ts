
export class PerformanceMonitor {
  private static metrics = {
    searchTimes: [] as number[],
    renderTimes: [] as number[],
    memoryUsage: [] as number[],
    cacheHitRate: 0,
    cacheSize: 0
  };
  
  static startTimer(operation: string): () => number {
    const startTime = performance.now();
    return () => {
      const duration = performance.now() - startTime;
      this.recordMetric(operation, duration);
      return duration;
    };
  }
  
  static recordMetric(operation: string, value: number): void {
    switch (operation) {
      case 'search':
        this.metrics.searchTimes.push(value);
        break;
      case 'render':
        this.metrics.renderTimes.push(value);
        break;
    }
    
    // Keep only last 100 measurements
    if (this.metrics.searchTimes.length > 100) {
      this.metrics.searchTimes.shift();
    }
    if (this.metrics.renderTimes.length > 100) {
      this.metrics.renderTimes.shift();
    }
  }
  
  static getMetrics(): any {
    return {
      avgSearchTime: this.calculateAverage(this.metrics.searchTimes),
      avgRenderTime: this.calculateAverage(this.metrics.renderTimes),
      p95SearchTime: this.calculatePercentile(this.metrics.searchTimes, 95),
      memoryUsage: (performance as any).memory?.usedJSHeapSize || 0
    };
  }
  
  private static calculateAverage(arr: number[]): number {
    return arr.length ? arr.reduce((sum, val) => sum + val, 0) / arr.length : 0;
  }
  
  private static calculatePercentile(arr: number[], percentile: number): number {
    if (!arr.length) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }
}
