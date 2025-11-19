import { z } from "zod";

// Hotel data interfaces
export interface HotelInfo {
  id: string;
  name: string;
  brand?: string;
  rating: number;
  pricePerNight: number;
  currency: string;
  available: boolean;
  amenities: string[];
  description?: string;
  address: string;
  photos: string[];
  coordinates?: {
    latitude: number;
    longitude: number;
  };
  reviewScore?: number;
  reviewCount?: number;
}

export interface HotelSearchParams {
  cityCode: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
  brands?: string[];
}

export interface HotelDataProvider {
  name: string;
  searchHotels(params: HotelSearchParams): Promise<HotelInfo[]>;
  getHotelDetails(hotelId: string): Promise<HotelInfo | null>;
}

// Hotelbeds API - Commercial hotel booking API
export class HotelbedsProvider implements HotelDataProvider {
  name = "Hotelbeds";
  private baseUrl = "https://api.test.hotelbeds.com";
  private apiKey: string;
  private secret: string;
  
  constructor(apiKey: string, secret: string) {
    this.apiKey = apiKey;
    this.secret = secret;
  }

  private generateSignature(timestamp: string): string {
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256');
    hash.update(this.apiKey + this.secret + timestamp);
    return hash.digest('hex');
  }

  async searchHotels(params: HotelSearchParams): Promise<HotelInfo[]> {
    try {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = this.generateSignature(timestamp);
      
      const response = await fetch(`${this.baseUrl}/hotel-api/1.0/hotels`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-key': this.apiKey,
          'X-Signature': signature,
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          stay: {
            checkIn: params.checkIn,
            checkOut: params.checkOut,
            shiftDays: 0
          },
          occupancies: [{
            rooms: params.rooms,
            adults: params.guests,
            children: 0
          }],
          destination: {
            code: params.cityCode,
            type: 'CITY'
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Hotelbeds API error: ${response.status}`);
      }

      const data = await response.json();
      return this.transformHotelbedsData(data);
    } catch (error) {
      console.error('Hotelbeds API error:', error);
      return [];
    }
  }

  private transformHotelbedsData(data: any): HotelInfo[] {
    if (!data.hotels || !Array.isArray(data.hotels.hotels)) {
      return [];
    }

    return data.hotels.hotels.map((hotel: any) => ({
      id: hotel.code.toString(),
      name: hotel.name,
      brand: hotel.chain?.name || '',
      rating: hotel.category || 0,
      pricePerNight: hotel.minRate || 0,
      currency: hotel.currency || 'USD',
      available: true,
      amenities: hotel.facilities?.map((f: any) => f.description) || [],
      description: hotel.description?.content || '',
      address: hotel.address || '',
      photos: hotel.images?.map((img: any) => img.path) || [],
      coordinates: hotel.coordinates ? {
        latitude: hotel.coordinates.latitude,
        longitude: hotel.coordinates.longitude
      } : undefined,
      reviewScore: hotel.ranking || 0,
      reviewCount: 0
    }));
  }

  async getHotelDetails(hotelId: string): Promise<HotelInfo | null> {
    try {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = this.generateSignature(timestamp);
      
      const response = await fetch(`${this.baseUrl}/hotel-content-api/1.0/hotels/${hotelId}`, {
        headers: {
          'Api-key': this.apiKey,
          'X-Signature': signature,
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Hotelbeds API error: ${response.status}`);
      }

      const data = await response.json();
      if (data.hotel) {
        return this.transformHotelbedsData({ hotels: { hotels: [data.hotel] } })[0];
      }
      return null;
    } catch (error) {
      console.error('Hotelbeds hotel details error:', error);
      return null;
    }
  }
}

// Booking.com API - Alternative hotel data provider
export class BookingComProvider implements HotelDataProvider {
  name = "Booking.com";
  private baseUrl = "https://distribution-xml.booking.com";
  private username: string;
  private password: string;
  
  constructor(username: string, password: string) {
    this.username = username;
    this.password = password;
  }

  async searchHotels(params: HotelSearchParams): Promise<HotelInfo[]> {
    try {
      const response = await fetch(`${this.baseUrl}/json/bookings.getHotelAvailability`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${Buffer.from(`${this.username}:${this.password}`).toString('base64')}`
        },
        body: JSON.stringify({
          city_ids: [params.cityCode],
          checkin: params.checkIn,
          checkout: params.checkOut,
          guests: params.guests
        })
      });

      if (!response.ok) {
        throw new Error(`Booking.com API error: ${response.status}`);
      }

      const data = await response.json();
      return this.transformBookingComData(data);
    } catch (error) {
      console.error('Booking.com API error:', error);
      return [];
    }
  }

  private transformBookingComData(data: any): HotelInfo[] {
    if (!data.result || !Array.isArray(data.result)) {
      return [];
    }

    return data.result.map((hotel: any) => ({
      id: hotel.hotel_id.toString(),
      name: hotel.hotel_name,
      brand: hotel.hotel_chain || '',
      rating: hotel.class || 0,
      pricePerNight: hotel.min_total_price || 0,
      currency: hotel.currency || 'USD',
      available: hotel.is_available || false,
      amenities: hotel.hotel_facilities || [],
      description: hotel.hotel_description || '',
      address: hotel.address || '',
      photos: hotel.hotel_photos?.map((photo: any) => photo.url_max300) || [],
      coordinates: hotel.location ? {
        latitude: hotel.location.latitude,
        longitude: hotel.location.longitude
      } : undefined,
      reviewScore: hotel.review_score || 0,
      reviewCount: hotel.review_nr || 0
    }));
  }

  async getHotelDetails(hotelId: string): Promise<HotelInfo | null> {
    try {
      const response = await fetch(`${this.baseUrl}/json/bookings.getHotelDescriptionTranslated`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${Buffer.from(`${this.username}:${this.password}`).toString('base64')}`
        },
        body: JSON.stringify({
          hotel_ids: [hotelId]
        })
      });

      if (!response.ok) {
        throw new Error(`Booking.com API error: ${response.status}`);
      }

      const data = await response.json();
      if (data.result && data.result.length > 0) {
        return this.transformBookingComData({ result: [data.result[0]] })[0];
      }
      return null;
    } catch (error) {
      console.error('Booking.com hotel details error:', error);
      return null;
    }
  }
}

// Google Hotels API - Alternative provider
export class GoogleHotelsProvider implements HotelDataProvider {
  name = "Google Hotels";
  private apiKey: string;
  
  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async searchHotels(params: HotelSearchParams): Promise<HotelInfo[]> {
    try {
      const response = await fetch(`https://maps.googleapis.com/maps/api/place/textsearch/json?query=hotels+in+${params.cityCode}&key=${this.apiKey}`, {
        headers: {
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Google Hotels API error: ${response.status}`);
      }

      const data = await response.json();
      return this.transformGoogleHotelsData(data, params);
    } catch (error) {
      console.error('Google Hotels API error:', error);
      return [];
    }
  }

  private transformGoogleHotelsData(data: any, params: HotelSearchParams): HotelInfo[] {
    if (!data.results || !Array.isArray(data.results)) {
      return [];
    }

    return data.results.map((hotel: any) => ({
      id: hotel.place_id,
      name: hotel.name,
      brand: '',
      rating: hotel.rating || 0,
      pricePerNight: hotel.price_level ? hotel.price_level * 50 : 100, // Estimate based on price level
      currency: 'USD',
      available: true,
      amenities: hotel.types || [],
      description: '',
      address: hotel.formatted_address || '',
      photos: hotel.photos?.map((photo: any) => 
        `https://maps.googleapis.com/maps/api/place/photo?maxwidth=400&photoreference=${photo.photo_reference}&key=${this.apiKey}`
      ) || [],
      coordinates: hotel.geometry?.location ? {
        latitude: hotel.geometry.location.lat,
        longitude: hotel.geometry.location.lng
      } : undefined,
      reviewScore: hotel.rating || 0,
      reviewCount: hotel.user_ratings_total || 0
    }));
  }

  async getHotelDetails(hotelId: string): Promise<HotelInfo | null> {
    try {
      const response = await fetch(`https://maps.googleapis.com/maps/api/place/details/json?place_id=${hotelId}&key=${this.apiKey}`, {
        headers: {
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        throw new Error(`Google Hotels API error: ${response.status}`);
      }

      const data = await response.json();
      if (data.result) {
        return this.transformGoogleHotelsData({ results: [data.result] }, { cityCode: '', checkIn: '', checkOut: '', guests: 2, rooms: 1 })[0];
      }
      return null;
    } catch (error) {
      console.error('Google Hotels hotel details error:', error);
      return null;
    }
  }
}

// Hotel Data Service - orchestrates different providers
export class HotelDataService {
  private providers: HotelDataProvider[] = [];

  constructor() {
    // Add hotel providers if API keys are available
    if (process.env.HOTELBEDS_API_KEY && process.env.HOTELBEDS_SECRET) {
      this.providers.push(new HotelbedsProvider(process.env.HOTELBEDS_API_KEY, process.env.HOTELBEDS_SECRET));
    }
    
    if (process.env.BOOKING_COM_USERNAME && process.env.BOOKING_COM_PASSWORD) {
      this.providers.push(new BookingComProvider(process.env.BOOKING_COM_USERNAME, process.env.BOOKING_COM_PASSWORD));
    }
    
    if (process.env.GOOGLE_HOTELS_API_KEY) {
      this.providers.push(new GoogleHotelsProvider(process.env.GOOGLE_HOTELS_API_KEY));
    }
  }

  async searchHotels(params: HotelSearchParams): Promise<HotelInfo[]> {
    const allHotels: HotelInfo[] = [];
    
    // Try each provider in order
    for (const provider of this.providers) {
      try {
        console.log(`Trying hotel data provider: ${provider.name}`);
        const hotels = await provider.searchHotels(params);
        
        if (hotels.length > 0) {
          console.log(`✓ Found ${hotels.length} hotels from ${provider.name}`);
          allHotels.push(...hotels);
        }
      } catch (error) {
        console.error(`Provider ${provider.name} failed:`, error);
      }
    }

    // Remove duplicates and sort by rating/price
    const uniqueHotels = this.removeDuplicateHotels(allHotels);
    return uniqueHotels.sort((a, b) => b.rating - a.rating || a.pricePerNight - b.pricePerNight);
  }

  async getHotelDetails(hotelId: string): Promise<HotelInfo | null> {
    for (const provider of this.providers) {
      try {
        const hotel = await provider.getHotelDetails(hotelId);
        if (hotel) {
          return hotel;
        }
      } catch (error) {
        console.error(`Provider ${provider.name} hotel details failed:`, error);
      }
    }
    return null;
  }

  private removeDuplicateHotels(hotels: HotelInfo[]): HotelInfo[] {
    const seen = new Set<string>();
    return hotels.filter(hotel => {
      const key = `${hotel.name.toLowerCase()}-${hotel.address.toLowerCase()}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  getAvailableProviders(): string[] {
    return this.providers.map(p => p.name);
  }
}

// Export singleton instance
export const hotelDataService = new HotelDataService();