export interface CitySearchResult {
  id: number | string;
  name: string;
  country: string;
  code: string;
  iataCode?: string; // Add IATA code for better compatibility
  thumbnailUrl?: string;
  latitude?: number | null;
  longitude?: number | null;
  airports: {
    id: number | string;
    code: string;
    name: string;
    type?: string;
    cityId?: number;
    latitude?: number | null;
    longitude?: number | null;
  }[];
  address?: {
    cityName?: string;
    countryName?: string;
  };
  source?: string; // Track data source
}

export interface DepartureCityData {
  city: string;
  iata?: string; // Add IATA code for accurate resolution
  adults: number;
  children: number;
}

export interface FriendTag {
  name: string;
  email: string;
}

export interface SearchFormData {
  departureCities: DepartureCityData[];
  departureDate: string;
  returnDate?: string; // Optional return date
  preferredTime: string;
  hotelBrands: string[];
  friendTags?: FriendTag[]; // Optional friend tags
}

export interface DestinationResult {
  city: {
    id: number;
    name: string;
    country: string;
    code: string;
    thumbnailUrl?: string;
  };
  airports: {
    id: number;
    code: string;
    name: string;
    type: string;
  }[];
  hotels: {
    id: number;
    brand: string;
    name: string;
    rating: number;
    pricePerNight: string;
    available: boolean;
  }[];
  flights: {
    from: string;
    price: number;
    duration: string;
  }[];
  hotelBrands: string[];
}

export interface CountryGroup {
  country: string;
  destinations: DestinationResult[];
  count: number;
}

export interface SearchResponse {
  destinationsByCountry: CountryGroup[];
  destinations: DestinationResult[]; // Maintained for backward compatibility
  totalResults: number;
  matchingHotelBrands?: number;
  additionalDestinations?: number;
  shareCode?: string;
  collaborativeMode?: boolean;
  friendsTagged?: number;
}
