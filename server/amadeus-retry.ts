/**
 * Amadeus API retry and circuit breaker utilities
 * Implements exponential backoff and circuit breaker pattern for 429/5xx errors
 */

interface RetryOptions {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  jitterMax: number;
  timeoutMs: number;
}

interface CircuitBreakerState {
  failures: number;
  lastFailureTime: number;
  state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
}

const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 8000,  // 8 seconds
  jitterMax: 500,  // Up to 500ms jitter
  timeoutMs: 30000 // 30 second timeout
};

// Circuit breaker state per endpoint
const circuitBreakerState = new Map<string, CircuitBreakerState>();

export class AmadeusRetryService {
  private static getCircuitBreakerKey(endpoint: string): string {
    return `amadeus:${endpoint}`;
  }

  private static getCircuitBreakerState(endpoint: string): CircuitBreakerState {
    const key = this.getCircuitBreakerKey(endpoint);
    if (!circuitBreakerState.has(key)) {
      circuitBreakerState.set(key, {
        failures: 0,
        lastFailureTime: 0,
        state: 'CLOSED'
      });
    }
    return circuitBreakerState.get(key)!;
  }

  private static updateCircuitBreaker(endpoint: string, success: boolean): void {
    const state = this.getCircuitBreakerState(endpoint);
    
    if (success) {
      state.failures = 0;
      state.state = 'CLOSED';
    } else {
      state.failures++;
      state.lastFailureTime = Date.now();
      
      if (state.failures >= 5) {
        state.state = 'OPEN';
        console.warn(`🚨 Circuit breaker opened for ${endpoint} after ${state.failures} failures`);
      }
    }
  }

  private static canAttemptCall(endpoint: string): boolean {
    const state = this.getCircuitBreakerState(endpoint);
    
    if (state.state === 'CLOSED') {
      return true;
    }
    
    if (state.state === 'OPEN') {
      // Check if enough time has passed to try half-open
      const timeSinceFailure = Date.now() - state.lastFailureTime;
      if (timeSinceFailure > 60000) { // 1 minute cooldown
        state.state = 'HALF_OPEN';
        console.log(`🔄 Circuit breaker half-open for ${endpoint}, attempting recovery`);
        return true;
      }
      return false;
    }
    
    // HALF_OPEN - allow one attempt
    return true;
  }

  public static async withRetry<T>(
    operation: () => Promise<T>,
    endpoint: string,
    options: Partial<RetryOptions> = {}
  ): Promise<T> {
    const opts = { ...DEFAULT_RETRY_OPTIONS, ...options };
    
    // Check circuit breaker
    if (!this.canAttemptCall(endpoint)) {
      throw new Error(`Circuit breaker open for ${endpoint}. Service temporarily unavailable.`);
    }

    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
      try {
        // Add timeout wrapper
        const result = await Promise.race([
          operation(),
          new Promise<never>((_, reject) => 
            setTimeout(() => reject(new Error('Operation timeout')), opts.timeoutMs)
          )
        ]);
        
        // Success - update circuit breaker
        this.updateCircuitBreaker(endpoint, true);
        return result;
        
      } catch (error: any) {
        lastError = error;
        
        // Check if this is a retryable error
        const isRetryable = this.isRetryableError(error);
        const isLastAttempt = attempt === opts.maxRetries;
        
        if (!isRetryable || isLastAttempt) {
          // Update circuit breaker on final failure
          this.updateCircuitBreaker(endpoint, false);
          throw error;
        }
        
        // Calculate delay with exponential backoff and jitter
        const delay = Math.min(
          opts.baseDelay * Math.pow(2, attempt),
          opts.maxDelay
        ) + Math.random() * opts.jitterMax;
        
        console.warn(`🔄 Retrying ${endpoint} after ${delay}ms (attempt ${attempt + 1}/${opts.maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    this.updateCircuitBreaker(endpoint, false);
    throw lastError!;
  }

  private static isRetryableError(error: any): boolean {
    // Retry on rate limits (429) and server errors (5xx)
    if (error?.response?.statusCode) {
      const statusCode = error.response.statusCode;
      return statusCode === 429 || (statusCode >= 500 && statusCode < 600);
    }
    
    // Retry on timeout errors
    if (error?.message?.includes('timeout')) {
      return true;
    }
    
    // Retry on network errors
    if (error?.code === 'ECONNRESET' || error?.code === 'ETIMEDOUT') {
      return true;
    }
    
    return false;
  }

  public static getCircuitBreakerStatus(): Record<string, CircuitBreakerState> {
    const status: Record<string, CircuitBreakerState> = {};
    circuitBreakerState.forEach((state, key) => {
      status[key] = { ...state };
    });
    return status;
  }

  public static resetCircuitBreaker(endpoint?: string): void {
    if (endpoint) {
      const key = this.getCircuitBreakerKey(endpoint);
      circuitBreakerState.delete(key);
      console.log(`🔄 Reset circuit breaker for ${endpoint}`);
    } else {
      circuitBreakerState.clear();
      console.log('🔄 Reset all circuit breakers');
    }
  }
}