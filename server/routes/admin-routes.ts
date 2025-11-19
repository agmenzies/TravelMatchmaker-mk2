import { Router } from "express";
import { cronJobManager } from "../cron-jobs";
import { openFlightsDataService } from "../openflights-data-service";
import { cityImageService } from "../city-image-service";
import { amadeusCache } from "../amadeus-cache";
import { migrateAllOpenFlightsData, checkMigrationStatus } from '../openflights-migration';

const router = Router();

// OpenFlights Data Management API
router.post("/api/admin/openflights/update", async (req, res) => {
  try {
    const result = await cronJobManager.triggerOpenFlightsUpdate();
    res.json(result);
  } catch (error) {
    console.error("Error triggering OpenFlights update:", error);
    res.status(500).json({ error: "Failed to trigger OpenFlights update" });
  }
});

// Sync OpenFlights data to main database
router.post("/api/admin/openflights/sync", async (req, res) => {
  try {
    console.log('🔄 Triggering OpenFlights database sync...');
    await openFlightsDataService.syncToDatabase();
    res.json({ success: true, message: "OpenFlights data synced successfully" });
  } catch (error) {
    console.error("Error syncing OpenFlights data:", error);
    res.status(500).json({ error: "Failed to sync OpenFlights data" });
  }
});

// City Image Management API
router.post("/api/admin/city-images/process", async (req, res) => {
  try {
    const { batchSize = 10 } = req.body;
    const result = await cronJobManager.triggerCityImageUpdate(batchSize);
    res.json(result);
  } catch (error) {
    console.error("Error processing city images:", error);
    res.status(500).json({ error: "Failed to process city images" });
  }
});

// Alternative endpoint for cron trigger with query params
router.post("/api/cron/trigger-city-images", async (req, res) => {
  try {
    const batchSize = parseInt(req.query.batchSize as string) || 10;
    console.log(`🖼️ Manual trigger: Processing ${batchSize} cities for hero images...`);
    const result = await cronJobManager.triggerCityImageUpdate(batchSize);
    res.json(result);
  } catch (error) {
    console.error("Error processing city images:", error);
    res.status(500).json({ error: "Failed to process city images" });
  }
});

router.get("/api/cron/city-image-stats", async (req, res) => {
  try {
    const stats = await cityImageService.getStats();
    res.json({
      ...stats,
      providers: cityImageService.getAvailableProviders(),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Error getting city image stats:", error);
    res.status(500).json({ error: "Failed to get city image stats" });
  }
});

router.get("/api/admin/city-images/stats", async (req, res) => {
  try {
    const stats = await cityImageService.getStats();
    res.json({
      ...stats,
      providers: cityImageService.getAvailableProviders()
    });
  } catch (error) {
    console.error("Error getting city image stats:", error);
    res.status(500).json({ error: "Failed to get city image stats" });
  }
});

router.get("/api/admin/openflights/status", async (req, res) => {
  try {
    const cronStatus = cronJobManager.getJobStatus();
    const lastUpdateData = await openFlightsDataService.getLastUpdateTime();

    res.json({
      cronJobs: cronStatus,
      lastDataUpdate: lastUpdateData,
      shouldUpdate: await openFlightsDataService.shouldUpdateData()
    });
  } catch (error) {
    console.error("Error getting OpenFlights status:", error);
    res.status(500).json({ error: "Failed to get OpenFlights status" });
  }
});

// Get Amadeus cache statistics
router.get("/api/cache/stats", async (req, res) => {
  try {
    const stats = amadeusCache.getCacheStats();
    res.json({
      ...stats,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Error getting cache stats:", error);
    res.status(500).json({ error: "Failed to get cache stats" });
  }
});

// Clear Amadeus cache
router.post("/api/cache/clear", async (req, res) => {
  try {
    amadeusCache.clearCache();
    res.json({ 
      message: "Cache cleared successfully",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("Error clearing cache:", error);
    res.status(500).json({ error: "Failed to clear cache" });
  }
});

// OpenFlights migration endpoints
router.get('/api/openflights/migration-status', async (req, res) => {
  try {
    const status = await checkMigrationStatus();
    res.json(status);
  } catch (error) {
    console.error('Error checking migration status:', error);
    res.status(500).json({ error: 'Failed to check migration status' });
  }
});

router.post('/api/openflights/migrate', async (req, res) => {
  try {
    await migrateAllOpenFlightsData();
    res.json({ success: true, message: 'OpenFlights data migration completed successfully' });
  } catch (error) {
    console.error('Migration failed:', error);
    res.status(500).json({ 
      error: 'Migration failed', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

router.get('/api/openflights/stats', async (req, res) => {
  try {
    const stats = await openFlightsDataService.getStats();
    res.json(stats);
  } catch (error) {
    console.error('Error getting OpenFlights stats:', error);
    res.status(500).json({ error: 'Failed to get OpenFlights statistics' });
  }
});

// Enhanced data migration and access endpoints
router.post('/api/enhanced-data/migrate', async (req, res) => {
  try {
    const { enhancedDataMigration } = await import('../enhanced-data-migration');
    const result = await enhancedDataMigration.migrateAll();
    res.json(result);
  } catch (error) {
    console.error('Enhanced data migration failed:', error);
    res.status(500).json({ 
      error: 'Enhanced data migration failed', 
      message: error instanceof Error ? error.message : 'Unknown error' 
    });
  }
});

router.get('/api/enhanced-data/config', async (req, res) => {
  try {
    const { enhancedDataService } = await import('../enhanced-data-service');
    const config = await enhancedDataService.getConfigurationData();
    res.json(config);
  } catch (error) {
    console.error('Error getting configuration data:', error);
    res.status(500).json({ error: 'Failed to get configuration data' });
  }
});

router.get('/api/enhanced-data/city-images', async (req, res) => {
  try {
    const { enhancedDataService } = await import('../enhanced-data-service');
    const images = await enhancedDataService.getCityImages();
    res.json(images);
  } catch (error) {
    console.error('Error getting city images:', error);
    res.status(500).json({ error: 'Failed to get city images' });
  }
});

router.get('/api/enhanced-data/hotel-brands', async (req, res) => {
  try {
    const { enhancedDataService } = await import('../enhanced-data-service');
    const brands = await enhancedDataService.getHotelBrands();
    res.json(brands);
  } catch (error) {
    console.error('Error getting hotel brands:', error);
    res.status(500).json({ error: 'Failed to get hotel brands' });
  }
});

router.get('/api/enhanced-data/airports/search', async (req, res) => {
  try {
    const { enhancedDataService } = await import('../enhanced-data-service');
    const query = req.query.q as string || '';
    const airports = await enhancedDataService.searchAirports(query);
    res.json(airports);
  } catch (error) {
    console.error('Error searching airports:', error);
    res.status(500).json({ error: 'Failed to search airports' });
  }
});

// Error logging endpoint for debugging client-side issues
router.post("/api/log-error", (req, res) => {
  try {
    const { type, error, url, userAgent, timestamp, ...additionalData } = req.body;

    console.error(`🚨 Client Error [${type}]:`, {
      error,
      url,
      userAgent,
      timestamp: timestamp || new Date().toISOString(),
      ...additionalData
    });

    // In production, you might want to log this to a proper error tracking service
    // For now, we'll just console.error and return success

    res.json({ success: true, logged: true });
  } catch (err) {
    console.error('Error logging client error:', err);
    res.status(500).json({ error: 'Failed to log error' });
  }
});

import { Router } from 'express';
import { db } from '../db';
import { sql } from 'drizzle-orm';
import { amadeusCache } from '../amadeus-cache';
import { originDestinationCacheService } from '../origin-destination-cache';

// Router is already declared above, removing duplicate

// Clear all flight search caches
router.delete('/cache/flights/clear', async (req, res) => {
  try {
    console.log('🧹 Starting comprehensive flight cache clearing...');

    // 1. Clear in-memory Amadeus cache
    amadeusCache.clearCache();
    console.log('✅ Cleared in-memory Amadeus cache');

    // 2. Clear origin-destination cache table
    const originDestResult = await db.execute(sql`DELETE FROM origin_destination_cache`);
    console.log(`✅ Cleared origin_destination_cache table: ${originDestResult.rowCount || 0} rows deleted`);

    // 3. Clear flight_cache table if it exists
    try {
      const flightCacheResult = await db.execute(sql`DELETE FROM flight_cache`);
      console.log(`✅ Cleared flight_cache table: ${flightCacheResult.rowCount || 0} rows deleted`);
    } catch (error) {
      console.log('ℹ️ flight_cache table not found or already empty');
    }

    // 4. Clear any other flight-related cache tables
    try {
      const amadeusCacheResult = await db.execute(sql`DELETE FROM amadeus_cache WHERE cache_type = 'flight'`);
      console.log(`✅ Cleared amadeus_cache flight entries: ${amadeusCacheResult.rowCount || 0} rows deleted`);
    } catch (error) {
      console.log('ℹ️ amadeus_cache table not found');
    }

    res.json({
      success: true,
      message: 'All flight search caches cleared successfully',
      clearedCaches: [
        'in-memory amadeus cache',
        'origin_destination_cache table',
        'flight_cache table',
        'amadeus_cache flight entries'
      ]
    });

  } catch (error) {
    console.error('❌ Error clearing flight caches:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to clear flight caches',
      details: error.message
    });
  }
});

// Clear specific cache by pattern
router.delete('/cache/flights/pattern/:pattern', async (req, res) => {
  try {
    const pattern = req.params.pattern;
    console.log(`🧹 Clearing flight cache entries matching pattern: ${pattern}`);

    // Clear in-memory cache by pattern
    amadeusCache.clearCache(pattern);

    // Clear database cache by pattern
    const result = await db.execute(
      sql`DELETE FROM origin_destination_cache WHERE origin_airport LIKE ${`%${pattern}%`} OR destination_airport LIKE ${`%${pattern}%`}`
    );

    res.json({
      success: true,
      message: `Cleared flight cache entries matching pattern: ${pattern}`,
      rowsDeleted: result.rowCount || 0
    });

  } catch (error) {
    console.error('❌ Error clearing flight cache by pattern:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to clear flight cache by pattern',
      details: error.message
    });
  }
});

// Get cache statistics
router.get('/cache/stats', async (req, res) => {
  try {
    // Get in-memory cache stats
    const memoryStats = amadeusCache.getCacheStats();

    // Get database cache stats
    const originDestCount = await db.execute(sql`SELECT COUNT(*) as count FROM origin_destination_cache`);
    const flightCacheCount = await db.execute(sql`SELECT COUNT(*) as count FROM flight_cache`).catch(() => ({ rows: [{ count: 0 }] }));

    res.json({
      success: true,
      memoryCache: memoryStats,
      databaseCache: {
        originDestinationCache: Number(originDestCount.rows?.[0]?.count || 0),
        flightCache: Number(flightCacheCount.rows?.[0]?.count || 0)
      }
    });

  } catch (error) {
    console.error('❌ Error getting cache stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get cache statistics',
      details: error.message
    });
  }
});

export { router as adminRoutes };