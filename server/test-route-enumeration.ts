/**
 * Test script to validate enhanced destination coverage with route enumeration
 * 
 * Tests:
 * 1. LON∩EDI intersection should yield ≥20 destinations (vs current 2)
 * 2. LON should have ≥150 destinations from metro-level route union
 * 3. EDI should have ≥40 destinations from comprehensive route data
 * 4. Response time should be <5 seconds for cached route data
 */

import { routeEnumerationService } from './route-enumeration-service';
import { multiProviderSearchService } from './multi-provider-search-service';
import type { DepartureCityInput } from './authentic-search-service';

export async function testRouteEnumerationCoverage() {
  console.log('🧪 Starting Route Enumeration Coverage Tests...');
  console.log('========================================');
  
  const startTime = Date.now();
  
  try {
    // Test 1: Direct route enumeration - LON∩EDI intersection
    console.log('\n📊 TEST 1: Route Enumeration - LON∩EDI Common Destinations');
    console.log('Target: ≥20 destinations (vs legacy 2 destinations)');
    
    const routeStartTime = Date.now();
    const routeResult = await routeEnumerationService.getCommonDestinations(['LON', 'EDI']);
    const routeTime = Date.now() - routeStartTime;
    
    console.log(`✅ Route enumeration found ${routeResult.commonDestinations.size} common destinations`);
    console.log(`⏱️ Route enumeration time: ${routeTime}ms`);
    console.log(`📊 Coverage score: ${(routeResult.sourceMetrics.coverageScore * 100).toFixed(1)}%`);
    
    const routeDestinations = Array.from(routeResult.commonDestinations).slice(0, 10);
    console.log(`🎯 Sample destinations: ${routeDestinations.join(', ')}`);
    
    // Validate route enumeration targets
    const routeSuccess = routeResult.commonDestinations.size >= 20;
    const routeTimingSuccess = routeTime <= 5000;
    
    console.log(`${routeSuccess ? '✅' : '❌'} LON∩EDI Route Enumeration: ${routeResult.commonDestinations.size}/20+ destinations`);
    console.log(`${routeTimingSuccess ? '✅' : '❌'} Route Enumeration Speed: ${routeTime}/5000ms`);
    
    // Test 2: Multi-provider search with route enumeration enabled
    console.log('\n📊 TEST 2: Multi-Provider Search with Route Enumeration');
    console.log('Testing integration of route enumeration with existing search flow');
    
    const departureCities: DepartureCityInput[] = [
      { city: 'London', country: 'GB', lat: 51.5074, lon: -0.1278 },
      { city: 'Edinburgh', country: 'GB', lat: 55.9533, lon: -3.1883 }
    ];
    
    const searchStartTime = Date.now();
    const searchResult = await multiProviderSearchService.searchMultiProviderDestinations(
      departureCities,
      '2025-10-15', // Future date for testing
      undefined, // One way
      1, // 1 adult
      30, // Get up to 30 results
      false, // Test mode
      { 
        useRouteEnumeration: true, // Enable the new route enumeration
        timeoutMs: 30000 
      }
    );
    const searchTime = Date.now() - searchStartTime;
    
    console.log(`✅ Multi-provider search found ${searchResult.destinations.length} destinations`);
    console.log(`⏱️ Total search time: ${searchTime}ms`);
    console.log(`📊 Data source: ${searchResult.searchMetadata.dataSource}`);
    console.log(`🔍 Search successful: ${searchResult.destinations.length > 0}`);
    
    // Sample destinations with details
    const sampleDests = searchResult.destinations.slice(0, 5);
    console.log(`🎯 Sample destinations with pricing:`);
    sampleDests.forEach(dest => {
      console.log(`   ${dest.destination}: $${dest.averagePrice} (${dest.providers.join(', ')})`);
    });
    
    // Test 3: Individual metro route unions
    console.log('\n📊 TEST 3: Individual Metro Route Unions');
    
    console.log('Testing LON metro-level route aggregation...');
    const lonStartTime = Date.now();
    const lonRoutes = await routeEnumerationService.getMetroRouteUnion('LON');
    const lonTime = Date.now() - lonStartTime;
    
    console.log(`✅ LON metro union: ${lonRoutes.destinationCount} destinations from ${lonRoutes.airports.length} airports`);
    console.log(`   Airports: ${lonRoutes.airports.join(', ')}`);
    console.log(`⏱️ LON processing time: ${lonTime}ms`);
    
    console.log('Testing EDI route coverage...');
    const ediStartTime = Date.now();
    const ediRoutes = await routeEnumerationService.getMetroRouteUnion('EDI');
    const ediTime = Date.now() - ediStartTime;
    
    console.log(`✅ EDI routes: ${ediRoutes.destinationCount} destinations from ${ediRoutes.airports.length} airports`);
    console.log(`   Airports: ${ediRoutes.airports.join(', ')}`);
    console.log(`⏱️ EDI processing time: ${ediTime}ms`);
    
    // Final validation
    const lonTargetMet = lonRoutes.destinationCount >= 150;
    const ediTargetMet = ediRoutes.destinationCount >= 40;
    const intersectionTargetMet = routeResult.commonDestinations.size >= 20;
    const overallPerformance = (Date.now() - startTime) <= 30000; // 30 seconds total
    
    console.log('\n🏆 FINAL VALIDATION RESULTS');
    console.log('============================');
    console.log(`${lonTargetMet ? '✅' : '❌'} LON Coverage: ${lonRoutes.destinationCount}/150+ destinations`);
    console.log(`${ediTargetMet ? '✅' : '❌'} EDI Coverage: ${ediRoutes.destinationCount}/40+ destinations`);
    console.log(`${intersectionTargetMet ? '✅' : '❌'} LON∩EDI Intersection: ${routeResult.commonDestinations.size}/20+ destinations`);
    console.log(`${overallPerformance ? '✅' : '❌'} Overall Performance: ${Date.now() - startTime}/30000ms`);
    
    const allTestsPassed = lonTargetMet && ediTargetMet && intersectionTargetMet && overallPerformance;
    
    if (allTestsPassed) {
      console.log('\n🎉 ALL ROUTE ENUMERATION TESTS PASSED!');
      console.log('✅ Production-scale destination coverage achieved');
      console.log('✅ LON∩EDI intersection problem solved');
      console.log('✅ Performance targets met');
    } else {
      console.log('\n⚠️ Some tests did not meet targets - see individual results above');
    }
    
    return {
      success: allTestsPassed,
      results: {
        lonDestinations: lonRoutes.destinationCount,
        ediDestinations: ediRoutes.destinationCount,
        commonDestinations: routeResult.commonDestinations.size,
        totalTime: Date.now() - startTime,
        searchResults: searchResult.destinations.length
      }
    };
    
  } catch (error) {
    console.error('❌ Route enumeration test failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      results: null
    };
  }
}

// Export for use in other test files or manual testing
export default testRouteEnumerationCoverage;

// Self-executing test (ESM version)
testRouteEnumerationCoverage()
  .then(result => {
    if (result.success) {
      console.log('\n🚀 Route enumeration implementation is ready for production!');
      process.exit(0);
    } else {
      console.log('\n💥 Route enumeration needs further optimization');
      process.exit(1);
    }
  })
  .catch(error => {
    console.error('💥 Test execution failed:', error);
    process.exit(1);
  });