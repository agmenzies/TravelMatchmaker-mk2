/**
 * Currency validation and normalization service
 * Ensures consistent currency handling across the application
 */

export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  decimalPlaces: number;
  isValid: boolean;
}

// Valid ISO 4217 currency codes with their details
const VALID_CURRENCIES: { [code: string]: CurrencyInfo } = {
  'USD': { code: 'USD', symbol: '$', name: 'US Dollar', decimalPlaces: 2, isValid: true },
  'EUR': { code: 'EUR', symbol: '€', name: 'Euro', decimalPlaces: 2, isValid: true },
  'GBP': { code: 'GBP', symbol: '£', name: 'British Pound', decimalPlaces: 2, isValid: true },
  'JPY': { code: 'JPY', symbol: '¥', name: 'Japanese Yen', decimalPlaces: 0, isValid: true },
  'CAD': { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', decimalPlaces: 2, isValid: true },
  'AUD': { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', decimalPlaces: 2, isValid: true },
  'CHF': { code: 'CHF', symbol: '₣', name: 'Swiss Franc', decimalPlaces: 2, isValid: true },
  'CNY': { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', decimalPlaces: 2, isValid: true },
  'SGD': { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', decimalPlaces: 2, isValid: true },
  'HKD': { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', decimalPlaces: 2, isValid: true },
  'NOK': { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', decimalPlaces: 2, isValid: true },
  'SEK': { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', decimalPlaces: 2, isValid: true },
  'DKK': { code: 'DKK', symbol: 'kr', name: 'Danish Krone', decimalPlaces: 2, isValid: true },
  'PLN': { code: 'PLN', symbol: 'zł', name: 'Polish Złoty', decimalPlaces: 2, isValid: true },
  'CZK': { code: 'CZK', symbol: 'Kč', name: 'Czech Koruna', decimalPlaces: 2, isValid: true },
  'HUF': { code: 'HUF', symbol: 'Ft', name: 'Hungarian Forint', decimalPlaces: 0, isValid: true },
  'RUB': { code: 'RUB', symbol: '₽', name: 'Russian Ruble', decimalPlaces: 2, isValid: true },
  'TRY': { code: 'TRY', symbol: '₺', name: 'Turkish Lira', decimalPlaces: 2, isValid: true },
  'AED': { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', decimalPlaces: 2, isValid: true },
  'SAR': { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', decimalPlaces: 2, isValid: true },
  'QAR': { code: 'QAR', symbol: '﷼', name: 'Qatari Riyal', decimalPlaces: 2, isValid: true },
  'KWD': { code: 'KWD', symbol: 'د.ك', name: 'Kuwaiti Dinar', decimalPlaces: 3, isValid: true },
  'BHD': { code: 'BHD', symbol: '.د.ب', name: 'Bahraini Dinar', decimalPlaces: 3, isValid: true },
  'OMR': { code: 'OMR', symbol: '﷼', name: 'Omani Rial', decimalPlaces: 3, isValid: true },
  'ILS': { code: 'ILS', symbol: '₪', name: 'Israeli Shekel', decimalPlaces: 2, isValid: true },
  'EGP': { code: 'EGP', symbol: '£', name: 'Egyptian Pound', decimalPlaces: 2, isValid: true },
  'ZAR': { code: 'ZAR', symbol: 'R', name: 'South African Rand', decimalPlaces: 2, isValid: true },
  'THB': { code: 'THB', symbol: '฿', name: 'Thai Baht', decimalPlaces: 2, isValid: true },
  'MYR': { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', decimalPlaces: 2, isValid: true },
  'IDR': { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', decimalPlaces: 0, isValid: true },
  'PHP': { code: 'PHP', symbol: '₱', name: 'Philippine Peso', decimalPlaces: 2, isValid: true },
  'VND': { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', decimalPlaces: 0, isValid: true },
  'KRW': { code: 'KRW', symbol: '₩', name: 'South Korean Won', decimalPlaces: 0, isValid: true },
  'TWD': { code: 'TWD', symbol: 'NT$', name: 'Taiwan Dollar', decimalPlaces: 0, isValid: true },
  'INR': { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimalPlaces: 2, isValid: true },
  'PKR': { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', decimalPlaces: 2, isValid: true },
  'LKR': { code: 'LKR', symbol: '₨', name: 'Sri Lankan Rupee', decimalPlaces: 2, isValid: true },
  'BDT': { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', decimalPlaces: 2, isValid: true },
  'NPR': { code: 'NPR', symbol: '₨', name: 'Nepalese Rupee', decimalPlaces: 2, isValid: true },
  'MVR': { code: 'MVR', symbol: 'Rf', name: 'Maldivian Rufiyaa', decimalPlaces: 2, isValid: true },
  'BRL': { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', decimalPlaces: 2, isValid: true },
  'ARS': { code: 'ARS', symbol: '$', name: 'Argentine Peso', decimalPlaces: 2, isValid: true },
  'CLP': { code: 'CLP', symbol: '$', name: 'Chilean Peso', decimalPlaces: 0, isValid: true },
  'COP': { code: 'COP', symbol: '$', name: 'Colombian Peso', decimalPlaces: 0, isValid: true },
  'PEN': { code: 'PEN', symbol: 'S/', name: 'Peruvian Sol', decimalPlaces: 2, isValid: true },
  'UYU': { code: 'UYU', symbol: '$U', name: 'Uruguayan Peso', decimalPlaces: 2, isValid: true },
  'PYG': { code: 'PYG', symbol: '₲', name: 'Paraguayan Guaraní', decimalPlaces: 0, isValid: true },
  'BOB': { code: 'BOB', symbol: 'Bs', name: 'Bolivian Boliviano', decimalPlaces: 2, isValid: true },
  'VES': { code: 'VES', symbol: 'Bs.S', name: 'Venezuelan Bolívar', decimalPlaces: 2, isValid: true },
  'MXN': { code: 'MXN', symbol: '$', name: 'Mexican Peso', decimalPlaces: 2, isValid: true },
  'NZD': { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', decimalPlaces: 2, isValid: true }
};

/**
 * Validates if a currency code is valid ISO 4217
 */
export function isValidCurrency(currencyCode: string): boolean {
  return currencyCode && VALID_CURRENCIES.hasOwnProperty(currencyCode.toUpperCase());
}

/**
 * Gets currency information for a given currency code
 */
export function getCurrencyInfo(currencyCode: string): CurrencyInfo | null {
  const upperCode = currencyCode?.toUpperCase();
  return VALID_CURRENCIES[upperCode] || null;
}

/**
 * Formats a price with the appropriate currency symbol and decimal places
 */
export function formatPrice(amount: number | string, currencyCode: string): string {
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  
  if (isNaN(numAmount)) {
    return 'Invalid price';
  }

  const currencyInfo = getCurrencyInfo(currencyCode);
  if (!currencyInfo) {
    return `${numAmount.toFixed(2)} ${currencyCode}`;
  }

  const formattedAmount = numAmount.toFixed(currencyInfo.decimalPlaces);
  
  // Handle different currency symbol positions
  switch (currencyCode.toUpperCase()) {
    case 'EUR':
    case 'SEK':
    case 'NOK':
    case 'DKK':
      return `${formattedAmount} ${currencyInfo.symbol}`;
    default:
      return `${currencyInfo.symbol}${formattedAmount}`;
  }
}

/**
 * Validates price is within reasonable bounds for flight pricing
 */
export function validateFlightPrice(price: number | string, currencyCode: string): {
  isValid: boolean;
  normalizedPrice: number;
  error?: string;
} {
  const numPrice = typeof price === 'string' ? parseFloat(price) : price;
  
  if (isNaN(numPrice)) {
    return { isValid: false, normalizedPrice: 0, error: 'Invalid price format' };
  }

  if (!isValidCurrency(currencyCode)) {
    return { isValid: false, normalizedPrice: numPrice, error: 'Invalid currency code' };
  }

  // Define reasonable price bounds per currency (approximate minimums and maximums)
  const currencyBounds: { [code: string]: { min: number; max: number } } = {
    'USD': { min: 50, max: 15000 },
    'EUR': { min: 45, max: 13500 },
    'GBP': { min: 40, max: 12000 },
    'JPY': { min: 5500, max: 1650000 },
    'CAD': { min: 65, max: 19500 },
    'AUD': { min: 70, max: 21000 },
    'CHF': { min: 45, max: 13500 },
    'CNY': { min: 320, max: 96000 },
    'SGD': { min: 70, max: 21000 },
    'HKD': { min: 390, max: 117000 },
    'AED': { min: 185, max: 55500 },
    'SAR': { min: 190, max: 57000 },
    'THB': { min: 1600, max: 480000 },
    'MYR': { min: 210, max: 63000 },
    'IDR': { min: 750000, max: 225000000 },
    'KRW': { min: 60000, max: 18000000 },
    'INR': { min: 4000, max: 1200000 },
    'BRL': { min: 250, max: 75000 },
    'MXN': { min: 950, max: 285000 }
  };

  const bounds = currencyBounds[currencyCode.toUpperCase()];
  if (bounds) {
    if (numPrice < bounds.min) {
      return { isValid: false, normalizedPrice: numPrice, error: `Price too low for ${currencyCode}` };
    }
    if (numPrice > bounds.max) {
      return { isValid: false, normalizedPrice: numPrice, error: `Price too high for ${currencyCode}` };
    }
  }

  return { isValid: true, normalizedPrice: numPrice };
}

/**
 * Gets a default currency code based on country
 */
export function getCurrencyByCountry(country: string): string {
  const countryToCurrency: { [country: string]: string } = {
    'United States': 'USD',
    'USA': 'USD',
    'Canada': 'CAD',
    'United Kingdom': 'GBP',
    'UK': 'GBP',
    'Germany': 'EUR',
    'France': 'EUR',
    'Spain': 'EUR',
    'Italy': 'EUR',
    'Netherlands': 'EUR',
    'Belgium': 'EUR',
    'Austria': 'EUR',
    'Portugal': 'EUR',
    'Ireland': 'EUR',
    'Finland': 'EUR',
    'Greece': 'EUR',
    'Luxembourg': 'EUR',
    'Japan': 'JPY',
    'China': 'CNY',
    'South Korea': 'KRW',
    'Singapore': 'SGD',
    'Hong Kong': 'HKD',
    'Australia': 'AUD',
    'New Zealand': 'NZD',
    'Switzerland': 'CHF',
    'Norway': 'NOK',
    'Sweden': 'SEK',
    'Denmark': 'DKK',
    'Poland': 'PLN',
    'Czech Republic': 'CZK',
    'Hungary': 'HUF',
    'Russia': 'RUB',
    'Turkey': 'TRY',
    'UAE': 'AED',
    'United Arab Emirates': 'AED',
    'Saudi Arabia': 'SAR',
    'Qatar': 'QAR',
    'Kuwait': 'KWD',
    'Israel': 'ILS',
    'South Africa': 'ZAR',
    'Thailand': 'THB',
    'Malaysia': 'MYR',
    'Indonesia': 'IDR',
    'Philippines': 'PHP',
    'Vietnam': 'VND',
    'India': 'INR',
    'Brazil': 'BRL',
    'Argentina': 'ARS',
    'Chile': 'CLP',
    'Mexico': 'MXN'
  };

  return countryToCurrency[country] || 'USD';
}