/**
 * Enhanced Data Service
 * Provides access to enhanced database tables for configuration data
 */

import { db } from "./db";
import { enhancedAirports, cityImages, hotelBrands, currencies } from "@shared/schema";
import { eq, and, desc, asc } from "drizzle-orm";

export class EnhancedDataService {
  
  /**
   * Get all active city images for background slideshow
   */
  async getCityImages() {
    try {
      const images = await db
        .select()
        .from(cityImages)
        .where(eq(cityImages.isActive, true))
        .orderBy(asc(cityImages.displayOrder));
      
      return images;
    } catch (error) {
      console.error("Failed to get city images:", error);
      return [];
    }
  }

  /**
   * Get enhanced airport data by city name
   */
  async getAirportByCity(cityName: string) {
    try {
      const airport = await db
        .select()
        .from(enhancedAirports)
        .where(eq(enhancedAirports.cityName, cityName))
        .limit(1);
      
      return airport[0] || null;
    } catch (error) {
      console.error(`Failed to get airport for ${cityName}:`, error);
      return null;
    }
  }

  /**
   * Search airports by city or country name
   */
  async searchAirports(query: string) {
    try {
      const airports = await db
        .select()
        .from(enhancedAirports)
        .where(
          and(
            eq(enhancedAirports.isPrimaryCity, true)
          )
        )
        .orderBy(asc(enhancedAirports.cityName));
      
      // Filter by query on the client side for now (could use SQL LIKE in production)
      const filtered = airports.filter(airport => 
        airport.cityName.toLowerCase().includes(query.toLowerCase()) ||
        airport.countryName.toLowerCase().includes(query.toLowerCase()) ||
        airport.iataCode?.toLowerCase().includes(query.toLowerCase())
      );
      
      return filtered;
    } catch (error) {
      console.error(`Failed to search airports for "${query}":`, error);
      return [];
    }
  }

  /**
   * Get all active hotel brands
   */
  async getHotelBrands() {
    try {
      const brands = await db
        .select()
        .from(hotelBrands)
        .where(eq(hotelBrands.isActive, true))
        .orderBy(asc(hotelBrands.displayOrder));
      
      return brands;
    } catch (error) {
      console.error("Failed to get hotel brands:", error);
      return [];
    }
  }

  /**
   * Get hotel brands by tier
   */
  async getHotelBrandsByTier(tier: string) {
    try {
      const brands = await db
        .select()
        .from(hotelBrands)
        .where(
          and(
            eq(hotelBrands.isActive, true),
            eq(hotelBrands.tier, tier)
          )
        )
        .orderBy(asc(hotelBrands.displayOrder));
      
      return brands;
    } catch (error) {
      console.error(`Failed to get hotel brands for tier ${tier}:`, error);
      return [];
    }
  }

  /**
   * Get all active currencies
   */
  async getCurrencies() {
    try {
      const currencyList = await db
        .select()
        .from(currencies)
        .where(eq(currencies.isActive, true))
        .orderBy(asc(currencies.code));
      
      return currencyList;
    } catch (error) {
      console.error("Failed to get currencies:", error);
      return [];
    }
  }

  /**
   * Get exchange rate for a specific currency
   */
  async getExchangeRate(currencyCode: string) {
    try {
      const currency = await db
        .select()
        .from(currencies)
        .where(
          and(
            eq(currencies.code, currencyCode),
            eq(currencies.isActive, true)
          )
        )
        .limit(1);
      
      return currency[0]?.exchangeRateToUSD || 1.0;
    } catch (error) {
      console.error(`Failed to get exchange rate for ${currencyCode}:`, error);
      return 1.0;
    }
  }

  /**
   * Get comprehensive configuration data for frontend
   */
  async getConfigurationData() {
    try {
      const [images, brands, currencyList, airports] = await Promise.all([
        this.getCityImages(),
        this.getHotelBrands(),
        this.getCurrencies(),
        this.searchAirports("") // Get all airports
      ]);

      return {
        cityImages: images,
        hotelBrands: brands,
        currencies: currencyList,
        airports: airports,
        stats: {
          totalImages: images.length,
          totalBrands: brands.length,
          totalCurrencies: currencyList.length,
          totalAirports: airports.length
        }
      };
    } catch (error) {
      console.error("Failed to get configuration data:", error);
      return {
        cityImages: [],
        hotelBrands: [],
        currencies: [],
        airports: [],
        stats: { totalImages: 0, totalBrands: 0, totalCurrencies: 0, totalAirports: 0 }
      };
    }
  }
}

export const enhancedDataService = new EnhancedDataService();