import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getCurrency(cityName: string): string {
  const currencyMap: { [key: string]: string } = {
    // Europe - Euro
    "Paris": "€", "Barcelona": "€", "Amsterdam": "€", "Rome": "€", "Madrid": "€", 
    "Berlin": "€", "Vienna": "€", "Brussels": "€", "Frankfurt": "€", "Munich": "€", 
    "Milan": "€", "Athens": "€", "Lisbon": "€", "Dublin": "€", "Helsinki": "€", 
    "Stockholm": "€", "Copenhagen": "€", "Oslo": "€", "Prague": "€", "Warsaw": "€", 
    "Budapest": "€", "Florence": "€", "Lyon": "€", "Marseille": "€", "Nice": "€", 
    "Venice": "€", "Zurich": "CHF",

    // UK - British Pound
    "London": "£", "Edinburgh": "£",

    // North America
    "New York": "$", "Los Angeles": "$", "Chicago": "$", "Miami": "$", "San Francisco": "$",
    "Toronto": "C$", "Vancouver": "C$", "Montreal": "C$", "Calgary": "C$",

    // Asia
    "Tokyo": "¥", "Osaka": "¥", "Seoul": "₩", "Beijing": "¥", "Shanghai": "¥", 
    "Hong Kong": "HK$", "Singapore": "S$", "Bangkok": "฿", "Kuala Lumpur": "RM", 
    "Mumbai": "₹", "Delhi": "₹", "Dubai": "AED",

    // Oceania
    "Sydney": "A$", "Melbourne": "A$", "Auckland": "NZ$",
  };
  return currencyMap[cityName] || "$";
}

/**
 * Generate a shareable search URL with pre-filled form data
 * @param cities - Array of departure city names
 * @param departureDate - Departure date (YYYY-MM-DD format or Date object)
 * @param returnDate - Optional return date (YYYY-MM-DD format or Date object)
 * @param baseUrl - Optional base URL (defaults to current origin)
 * @returns Complete shareable URL
 */
export function generateShareableSearchUrl(
  cities: string[],
  departureDate: string | Date,
  returnDate?: string | Date,
  baseUrl?: string
): string {
  const params = new URLSearchParams();
  
  // Add cities as comma-separated values
  const citiesString = cities.map(city => encodeURIComponent(city.trim())).join(',');
  params.append('cities', citiesString);
  
  // Add departure date
  const depDate = typeof departureDate === 'string' ? departureDate : departureDate.toISOString().split('T')[0];
  params.append('departureDate', depDate);
  
  // Add return date if provided
  if (returnDate) {
    const retDate = typeof returnDate === 'string' ? returnDate : returnDate.toISOString().split('T')[0];
    params.append('returnDate', retDate);
  }
  
  const base = baseUrl || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/?${params.toString()}`;
}
