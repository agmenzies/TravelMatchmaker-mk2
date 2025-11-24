/**
 * Amadeus API Configuration with explicit environment handling
 * Replaces domain-based inference with explicit AMADEUS_ENV
 */

export type AmadeusEnvironment = 'production' | 'test';

export interface AmadeusCredentials {
  clientId: string;
  clientSecret: string;
  hostname: 'production' | 'test';
  environment: AmadeusEnvironment;
}

export class AmadeusConfig {
  private static instance: AmadeusConfig;
  private credentials: AmadeusCredentials;

  private constructor() {
    this.credentials = this.loadCredentials();
  }

  public static getInstance(): AmadeusConfig {
    if (!AmadeusConfig.instance) {
      AmadeusConfig.instance = new AmadeusConfig();
    }
    return AmadeusConfig.instance;
  }

  private loadCredentials(): AmadeusCredentials {
    // Explicit environment setting takes priority
    const explicitEnv = process.env.AMADEUS_ENV as AmadeusEnvironment;
    
    let environment: AmadeusEnvironment;
    let clientId: string;
    let clientSecret: string;
    let hostname: 'production' | 'test';

    if (explicitEnv === 'production') {
      environment = 'production';
      hostname = 'production';
      clientId = process.env.AMADEUS_PROD_CLIENT_ID || process.env.AMADEUS_CLIENT_ID || '';
      clientSecret = process.env.AMADEUS_PROD_CLIENT_SECRET || process.env.AMADEUS_CLIENT_SECRET || '';
    } else if (explicitEnv === 'test') {
      environment = 'test';
      hostname = 'test';
      clientId = process.env.AMADEUS_TEST_CLIENT_ID || process.env.AMADEUS_PROD_CLIENT_ID || process.env.AMADEUS_CLIENT_ID || '';
      clientSecret = process.env.AMADEUS_TEST_CLIENT_SECRET || process.env.AMADEUS_PROD_CLIENT_SECRET || process.env.AMADEUS_CLIENT_SECRET || '';
    } else {
      // Fallback to domain-based detection for backward compatibility
      const domain = process.env.REPLIT_DOMAIN || 'workspace';
      const isProductionDomain = domain.includes('highflyve.com') || domain.includes('beta.highflyve.com');
      
      if (isProductionDomain) {
        environment = 'production';
        hostname = 'production';
        clientId = process.env.AMADEUS_PROD_CLIENT_ID || process.env.AMADEUS_CLIENT_ID || '';
        clientSecret = process.env.AMADEUS_PROD_CLIENT_SECRET || process.env.AMADEUS_CLIENT_SECRET || '';
      } else {
        environment = 'test';
        hostname = 'test';
        clientId = process.env.AMADEUS_TEST_CLIENT_ID || process.env.AMADEUS_PROD_CLIENT_ID || process.env.AMADEUS_CLIENT_ID || '';
        clientSecret = process.env.AMADEUS_TEST_CLIENT_SECRET || process.env.AMADEUS_PROD_CLIENT_SECRET || process.env.AMADEUS_CLIENT_SECRET || '';
      }
    }

    if (!clientId || !clientSecret) {
      console.warn(`⚠️ Missing Amadeus credentials for ${environment} environment`);
    }

    console.log(`🔧 Amadeus Config: ${environment.toUpperCase()} (hostname: ${hostname})`);
    return {
      clientId,
      clientSecret,
      hostname,
      environment
    };
  }

  public getCredentials(): AmadeusCredentials {
    return { ...this.credentials };
  }

  /**
   * Get credentials for a specific environment (production or test)
   * Used for dynamic API switching based on request context
   */
  public getCredentialsForEnvironment(environment: AmadeusEnvironment): AmadeusCredentials {
    let clientId: string;
    let clientSecret: string;
    let hostname: 'production' | 'test';

    if (environment === 'production') {
      hostname = 'production';
      clientId = process.env.AMADEUS_PROD_CLIENT_ID || process.env.AMADEUS_CLIENT_ID || '';
      clientSecret = process.env.AMADEUS_PROD_CLIENT_SECRET || process.env.AMADEUS_CLIENT_SECRET || '';
    } else {
      hostname = 'test';
      clientId = process.env.AMADEUS_TEST_CLIENT_ID || process.env.AMADEUS_PROD_CLIENT_ID || process.env.AMADEUS_CLIENT_ID || '';
      clientSecret = process.env.AMADEUS_TEST_CLIENT_SECRET || process.env.AMADEUS_PROD_CLIENT_SECRET || process.env.AMADEUS_CLIENT_SECRET || '';
    }

    if (!clientId || !clientSecret) {
      console.warn(`⚠️ Missing Amadeus credentials for ${environment} environment`);
    }

    return {
      clientId,
      clientSecret,
      hostname,
      environment
    };
  }

  public isProduction(): boolean {
    return this.credentials.environment === 'production';
  }

  public getEnvironment(): AmadeusEnvironment {
    return this.credentials.environment;
  }

  public getApiEndpoint(): string {
    return this.credentials.hostname === 'production' 
      ? 'https://api.amadeus.com'
      : 'https://test.amadeus.com';
  }

  // Force refresh credentials (useful for testing or config changes)
  public refreshCredentials(): void {
    this.credentials = this.loadCredentials();
  }
}