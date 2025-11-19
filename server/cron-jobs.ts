import * as cron from 'node-cron';
import { openFlightsDataService } from './openflights-data-service';
import { cityImageService } from './city-image-service';

export class CronJobManager {
  private jobs: Map<string, cron.ScheduledTask> = new Map();

  start() {
    console.log('🕐 Starting cron jobs...');
    
    // Enhanced OpenFlights data update (every 2 days at 2 AM)
    const openFlightsJob = cron.schedule('0 2 */2 * *', async () => {
      console.log('🔄 Starting enhanced OpenFlights data update...');
      try {
        await openFlightsDataService.downloadOpenFlightsData();
        await openFlightsDataService.syncToDatabase();
        await openFlightsDataService.updateFlightTimetables();
        console.log('✅ Enhanced OpenFlights data update completed');
      } catch (error) {
        console.error('❌ Enhanced OpenFlights data update failed:', error);
      }
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // Daily timetable accuracy check (every day at 6 AM)
    const timetableCheckJob = cron.schedule('0 6 * * *', async () => {
      console.log('🔍 Checking timetable accuracy and updating...');
      try {
        await openFlightsDataService.validateAndUpdateTimetables();
        await openFlightsDataService.fillMissingTimetableData();
        console.log('✅ Daily timetable accuracy check completed');
      } catch (error) {
        console.error('❌ Daily timetable accuracy check failed:', error);
      }
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // Real-time data freshness check (every 12 hours to reduce load)
    const freshnessCheckJob = cron.schedule('0 */12 * * *', async () => {
      console.log('🔍 Checking data freshness...');
      try {
        const shouldUpdate = await openFlightsDataService.shouldUpdateData();
        if (shouldUpdate) {
          console.log('📊 Data is stale, triggering incremental update...');
          await openFlightsDataService.incrementalDataUpdate();
        } else {
          console.log('✅ Data is fresh, no update needed');
        }
      } catch (error) {
        console.error('❌ Data freshness check failed:', error);
      }
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // City image processing (every 8 hours to reduce load)
    const cityImageJob = cron.schedule('0 */8 * * *', async () => {
      console.log('🖼️ Processing city images...');
      try {
        await cityImageService.processNextBatch(10);
        const stats = await cityImageService.getStats();
        console.log(`📊 City image stats: ${stats.withImages}/${stats.total} cities have images`);
      } catch (error) {
        console.error('❌ City image processing failed:', error);
      }
    }, {
      scheduled: false,
      timezone: 'UTC'
    });

    // Start jobs
    openFlightsJob.start();
    timetableCheckJob.start();
    freshnessCheckJob.start();
    cityImageJob.start();

    this.jobs.set('openFlightsUpdate', openFlightsJob);
    this.jobs.set('timetableCheck', timetableCheckJob);
    this.jobs.set('freshnessCheck', freshnessCheckJob);
    this.jobs.set('cityImageUpdate', cityImageJob);

    console.log('✅ Cron jobs started');
  }

  stop() {
    console.log('🛑 Stopping cron jobs...');
    this.jobs.forEach((job, name) => {
      job.stop();
      console.log(`✅ Stopped job: ${name}`);
    });
    this.jobs.clear();
  }

  // Manual trigger for testing/immediate updates
  async triggerOpenFlightsUpdate() {
    console.log('🔄 Manually triggering OpenFlights data update...');
    try {
      await openFlightsDataService.downloadOpenFlightsData();
      await openFlightsDataService.syncToDatabase();
      console.log('✅ Manual OpenFlights data update completed');
      return { success: true, message: 'OpenFlights data updated successfully' };
    } catch (error) {
      console.error('❌ Manual OpenFlights data update failed:', error);
      return { success: false, message: `Update failed: ${error.message}` };
    }
  }

  // Manual trigger for city image processing
  async triggerCityImageUpdate(batchSize: number = 10) {
    console.log('🖼️ Manually triggering city image processing...');
    try {
      await cityImageService.processNextBatch(batchSize);
      const stats = await cityImageService.getStats();
      console.log(`✅ City image processing completed: ${stats.withImages}/${stats.total} cities have images`);
      return { 
        success: true, 
        message: 'City images updated successfully',
        stats 
      };
    } catch (error) {
      console.error('❌ City image processing failed:', error);
      return { success: false, message: `Image processing failed: ${error.message}` };
    }
  }

  getJobStatus() {
    const status = Array.from(this.jobs.entries()).map(([name, job]) => ({
      name,
      running: job.running,
      destroyed: job.destroyed
    }));
    
    return {
      totalJobs: this.jobs.size,
      jobs: status,
      lastCheck: new Date().toISOString()
    };
  }

  // Manual trigger for specific route update
  async triggerRouteUpdate(fromCode: string, toCode: string) {
    console.log(`🔄 Manually triggering route update for ${fromCode} to ${toCode}...`);
    try {
      await openFlightsDataService.updateSpecificRoute(fromCode, toCode);
      console.log(`✅ Route update completed for ${fromCode} to ${toCode}`);
      return { 
        success: true, 
        message: `Route ${fromCode}-${toCode} updated successfully`
      };
    } catch (error) {
      console.error(`❌ Route update failed for ${fromCode} to ${toCode}:`, error);
      return { 
        success: false, 
        message: `Route update failed: ${error.message}`
      };
    }
  }
}

export const cronJobManager = new CronJobManager();