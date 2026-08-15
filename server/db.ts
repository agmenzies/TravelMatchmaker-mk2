import 'dotenv/config';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from '../shared/schema';

// Create connection with retry logic
function createConnection() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is not set');
  }

  const sql = neon(process.env.DATABASE_URL);

  return drizzle(sql, { schema });
}

// Create database instance with error handling
export const db = createConnection();

// Helper function to execute queries with retry logic
export async function executeWithRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 1000
): Promise<T> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      console.error(`Database operation attempt ${attempt} failed:`, error.message);

      // Check if it's a connection error that we should retry
      const isRetryableError = 
        error.code === '57P01' || // admin command termination (Neon sleep)
        error.code === '08003' || // connection does not exist
        error.code === '08006' || // connection failure
        error.code === '08001' || // unable to connect
        error.code === 'ECONNRESET' || // connection reset
        error.code === 'ENOTFOUND' || // DNS issues
        error.message?.includes('terminating connection') ||
        error.message?.includes('connection') ||
        error.message?.includes('timeout') ||
        error.message?.includes('ECONNRESET') ||
        error.message?.includes('server closed the connection unexpectedly');

      if (!isRetryableError || attempt === maxRetries) {
        // If it's a connection error but we've exhausted retries, log but don't crash
        if (isRetryableError) {
          console.error('🚨 Database connection failed after all retries, but continuing...');
          throw new Error('Database temporarily unavailable');
        }
        throw error;
      }

      // Exponential backoff with jitter
      const jitter = Math.random() * 500; // 0-500ms jitter
      const backoffDelay = Math.min(delay * Math.pow(2, attempt - 1) + jitter, 10000); // Max 10s
      
      console.log(`🔄 Database connection issue detected (${error.code}), retrying in ${Math.round(backoffDelay)}ms...`);
      await new Promise(resolve => setTimeout(resolve, backoffDelay));
    }
  }

  throw new Error('Max retries exceeded');
}

// Wrapper to handle database operations with graceful degradation
export async function safeExecute<T>(
  operation: () => Promise<T>,
  fallback: T | (() => T) = null as T
): Promise<T> {
  try {
    return await executeWithRetry(operation);
  } catch (error: any) {
    console.error('🚨 Database operation failed permanently:', error.message);
    
    // Return fallback value for non-critical operations
    if (typeof fallback === 'function') {
      return (fallback as () => T)();
    }
    return fallback;
  }
}