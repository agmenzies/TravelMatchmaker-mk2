/**
 * Enhanced Data Migration Service
 * Migrates hard-coded configuration data from files to database tables
 */

import { db } from "./db";
import { enhancedAirports, cityImages, hotelBrands, currencies } from "@shared/schema";
import { AIRPORT_MAPPINGS } from "./airport-code-mapping";
import { eq } from "drizzle-orm";

export class EnhancedDataMigrationService {
  
  /**
   * Migrate airport mapping data from hard-coded file to enhanced_airports table
   */
  async migrateAirportMappings() {
    console.log("🛫 Starting airport mappings migration...");
    
    let migratedCount = 0;
    let skippedCount = 0;
    
    for (const [cityKey, mapping] of Object.entries(AIRPORT_MAPPINGS)) {
      try {
        // Check if this airport already exists
        const existing = await db
          .select()
          .from(enhancedAirports)
          .where(eq(enhancedAirports.cityName, mapping.city))
          .limit(1);
        
        if (existing.length === 0) {
          await db.insert(enhancedAirports).values({
            cityName: mapping.city,
            countryName: mapping.country,
            iataCode: mapping.iataCode,
            cityCode: mapping.cityCode,
            timeZone: mapping.timeZone,
            latitude: mapping.coordinates.latitude.toString(),
            longitude: mapping.coordinates.longitude.toString(),
            isMainAirport: true,
            isPrimaryCity: true,
            dataSource: "manual"
          });
          migratedCount++;
          console.log(`✅ Migrated: ${mapping.city}, ${mapping.country} (${mapping.iataCode})`);
        } else {
          skippedCount++;
          console.log(`⏭️ Skipped: ${mapping.city} (already exists)`);
        }
      } catch (error) {
        console.error(`❌ Failed to migrate ${mapping.city}:`, error);
      }
    }
    
    console.log(`🎉 Airport mappings migration completed! Migrated: ${migratedCount}, Skipped: ${skippedCount}`);
    return { migrated: migratedCount, skipped: skippedCount };
  }

  /**
   * Migrate background slideshow images to city_images table
   */
  async migrateCityImages() {
    console.log("🖼️ Starting city images migration...");
    
    const backgroundImages = [
      {
        cityName: "Santorini",
        countryName: "Greece",
        imageUrl: "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1920&h=1080&fit=crop",
        altText: "Beautiful white-washed buildings overlooking the Aegean Sea in Santorini",
        landmarkName: "Oia Village",
        displayOrder: 1
      },
      {
        cityName: "Dubai",
        countryName: "United Arab Emirates", 
        imageUrl: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1920&h=1080&fit=crop",
        altText: "Dubai skyline featuring the Burj Khalifa and modern architecture",
        landmarkName: "Burj Khalifa",
        displayOrder: 2
      },
      {
        cityName: "Maldives",
        countryName: "Maldives",
        imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&h=1080&fit=crop",
        altText: "Crystal clear turquoise waters and overwater bungalows in the Maldives",
        landmarkName: "Overwater Villas",
        displayOrder: 3
      },
      {
        cityName: "Tokyo",
        countryName: "Japan",
        imageUrl: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1920&h=1080&fit=crop",
        altText: "Tokyo cityscape with Mount Fuji visible in the distance",
        landmarkName: "Tokyo Skyline",
        displayOrder: 4
      },
      {
        cityName: "Paris",
        countryName: "France",
        imageUrl: "https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=1920&h=1080&fit=crop",
        altText: "The iconic Eiffel Tower illuminated at dusk in Paris",
        landmarkName: "Eiffel Tower",
        displayOrder: 5
      },
      {
        cityName: "New York",
        countryName: "United States",
        imageUrl: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1920&h=1080&fit=crop",
        altText: "Manhattan skyline with iconic skyscrapers and Central Park",
        landmarkName: "Manhattan Skyline",
        displayOrder: 6
      }
    ];

    let migratedCount = 0;
    let skippedCount = 0;

    for (const image of backgroundImages) {
      try {
        // Check if this image already exists
        const existing = await db
          .select()
          .from(cityImages)
          .where(eq(cityImages.cityName, image.cityName))
          .limit(1);
        
        if (existing.length === 0) {
          await db.insert(cityImages).values(image);
          migratedCount++;
          console.log(`✅ Migrated: ${image.cityName} - ${image.landmarkName}`);
        } else {
          skippedCount++;
          console.log(`⏭️ Skipped: ${image.cityName} (already exists)`);
        }
      } catch (error) {
        console.error(`❌ Failed to migrate ${image.cityName}:`, error);
      }
    }

    console.log(`🎉 City images migration completed! Migrated: ${migratedCount}, Skipped: ${skippedCount}`);
    return { migrated: migratedCount, skipped: skippedCount };
  }

  /**
   * Migrate hotel brand data to hotel_brands table
   */
  async migrateHotelBrands() {
    console.log("🏨 Starting hotel brands migration...");
    
    const hotelBrandData = [
      {
        name: "Marriott",
        brandCode: "MAR",
        tier: "premium",
        parentCompany: "Marriott International",
        websiteUrl: "https://www.marriott.com",
        regions: ["North America", "Europe", "Asia Pacific", "Middle East"],
        displayOrder: 1
      },
      {
        name: "Hilton",
        brandCode: "HIL",
        tier: "premium", 
        parentCompany: "Hilton Worldwide",
        websiteUrl: "https://www.hilton.com",
        regions: ["North America", "Europe", "Asia Pacific", "Middle East"],
        displayOrder: 2
      },
      {
        name: "IHG",
        brandCode: "IHG",
        tier: "premium",
        parentCompany: "InterContinental Hotels Group",
        websiteUrl: "https://www.ihg.com",
        regions: ["North America", "Europe", "Asia Pacific", "Middle East"],
        displayOrder: 3
      },
      {
        name: "Hyatt",
        brandCode: "HYA",
        tier: "luxury",
        parentCompany: "Hyatt Hotels Corporation",
        websiteUrl: "https://www.hyatt.com",
        regions: ["North America", "Europe", "Asia Pacific"],
        displayOrder: 4
      },
      {
        name: "AccorHotels",
        brandCode: "ACC",
        tier: "standard",
        parentCompany: "Accor",
        websiteUrl: "https://www.accor.com",
        regions: ["Europe", "Asia Pacific", "Middle East", "Africa"],
        displayOrder: 5
      },
      {
        name: "Best Western",
        brandCode: "BWI",
        tier: "standard",
        parentCompany: "Best Western Hotels & Resorts",
        websiteUrl: "https://www.bestwestern.com",
        regions: ["North America", "Europe", "Asia Pacific"],
        displayOrder: 6
      }
    ];

    let migratedCount = 0;
    let skippedCount = 0;

    for (const brand of hotelBrandData) {
      try {
        // Check if this brand already exists
        const existing = await db
          .select()
          .from(hotelBrands)
          .where(eq(hotelBrands.name, brand.name))
          .limit(1);
        
        if (existing.length === 0) {
          await db.insert(hotelBrands).values(brand);
          migratedCount++;
          console.log(`✅ Migrated: ${brand.name} (${brand.tier})`);
        } else {
          skippedCount++;
          console.log(`⏭️ Skipped: ${brand.name} (already exists)`);
        }
      } catch (error) {
        console.error(`❌ Failed to migrate ${brand.name}:`, error);
      }
    }

    console.log(`🎉 Hotel brands migration completed! Migrated: ${migratedCount}, Skipped: ${skippedCount}`);
    return { migrated: migratedCount, skipped: skippedCount };
  }

  /**
   * Migrate currency data to currencies table
   */
  async migrateCurrencies() {
    console.log("💰 Starting currencies migration...");
    
    const currencyData = [
      { code: "USD", name: "US Dollar", symbol: "$", exchangeRateToUSD: "1.000000" },
      { code: "EUR", name: "Euro", symbol: "€", exchangeRateToUSD: "1.080000" },
      { code: "GBP", name: "British Pound", symbol: "£", exchangeRateToUSD: "1.250000" },
      { code: "JPY", name: "Japanese Yen", symbol: "¥", exchangeRateToUSD: "0.007000" },
      { code: "CAD", name: "Canadian Dollar", symbol: "C$", exchangeRateToUSD: "0.740000" },
      { code: "AUD", name: "Australian Dollar", symbol: "A$", exchangeRateToUSD: "0.650000" },
      { code: "CHF", name: "Swiss Franc", symbol: "CHF", exchangeRateToUSD: "1.100000" },
      { code: "CNY", name: "Chinese Yuan", symbol: "¥", exchangeRateToUSD: "0.140000" },
      { code: "AED", name: "UAE Dirham", symbol: "د.إ", exchangeRateToUSD: "0.272000" },
      { code: "SGD", name: "Singapore Dollar", symbol: "S$", exchangeRateToUSD: "0.740000" }
    ];

    let migratedCount = 0;
    let skippedCount = 0;

    for (const currency of currencyData) {
      try {
        // Check if this currency already exists
        const existing = await db
          .select()
          .from(currencies)
          .where(eq(currencies.code, currency.code))
          .limit(1);
        
        if (existing.length === 0) {
          await db.insert(currencies).values(currency);
          migratedCount++;
          console.log(`✅ Migrated: ${currency.code} - ${currency.name}`);
        } else {
          skippedCount++;
          console.log(`⏭️ Skipped: ${currency.code} (already exists)`);
        }
      } catch (error) {
        console.error(`❌ Failed to migrate ${currency.code}:`, error);
      }
    }

    console.log(`🎉 Currencies migration completed! Migrated: ${migratedCount}, Skipped: ${skippedCount}`);
    return { migrated: migratedCount, skipped: skippedCount };
  }

  /**
   * Run all migrations
   */
  async migrateAll() {
    console.log("🚀 Starting enhanced data migration...");
    
    const results = {
      airports: await this.migrateAirportMappings(),
      cityImages: await this.migrateCityImages(),
      hotelBrands: await this.migrateHotelBrands(),
      currencies: await this.migrateCurrencies()
    };

    const totalMigrated = Object.values(results).reduce((sum, result) => sum + result.migrated, 0);
    const totalSkipped = Object.values(results).reduce((sum, result) => sum + result.skipped, 0);

    console.log(`🎉 Enhanced data migration completed!`);
    console.log(`📊 Total records migrated: ${totalMigrated}`);
    console.log(`📊 Total records skipped: ${totalSkipped}`);

    return {
      success: true,
      totalMigrated,
      totalSkipped,
      details: results
    };
  }
}

export const enhancedDataMigration = new EnhancedDataMigrationService();