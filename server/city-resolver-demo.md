# CityResolver Service Integration Example

## Usage Examples

The CityResolver service transforms city names and airport codes into comprehensive airport sets:

```typescript
import { resolveCityToAirports } from './city-resolver';

// Example 1: Metropolitan area (London)
const londonResult = await resolveCityToAirports('London');
// Returns: {
//   success: true,
//   airportSet: {
//     airports: ['LHR', 'LGW', 'STN', 'LTN'],
//     metroCode: 'LON',
//     cityName: 'London',
//     isMetropolitan: true,
//     primaryAirport: 'LHR'
//   },
//   source: 'major_airports'
// }

// Example 2: Specific airport code (LHR)
const lhrResult = await resolveCityToAirports('LHR');
// Returns: {
//   success: true,
//   airportSet: {
//     airports: ['LHR'],
//     metroCode: 'LHR',
//     cityName: 'LHR',
//     isMetropolitan: false,
//     primaryAirport: 'LHR'
//   },
//   source: 'direct_iata'
// }

// Example 3: Single airport city (Halifax)
const halifaxResult = await resolveCityToAirports('Halifax');
// Returns: {
//   success: true,
//   airportSet: {
//     airports: ['YHZ'],
//     metroCode: 'YHZ',
//     cityName: 'Halifax',
//     isMetropolitan: false,
//     primaryAirport: 'YHZ'
//   },
//   source: 'major_airports'
// }
```

## Key Features Implemented

1. **Smart Input Detection**: Automatically detects IATA codes vs city names
2. **Metropolitan Expansion**: Expands cities to all their airports (London → LHR, LGW, STN, LTN)
3. **Fallback Strategy**: Uses multiple sources for maximum coverage
4. **Comprehensive Logging**: Full debugging support
5. **Production Ready**: Proper error handling and type safety

## Integration Impact

When integrated with the search system, this will:
- Transform "London" searches from 1 airport (LHR) to 4 airports (LHR, LGW, STN, LTN)
- Increase destination coverage from ~13 to potentially 80-150+ destinations
- Enable true city-based multi-airport searching
- Maintain backward compatibility with specific airport searches

## Usage in Search System

Replace current single-airport resolution with:
```typescript
const cityResult = await resolveCityToAirports(userInput);
if (cityResult.success) {
  // Use cityResult.airportSet.airports for multi-airport search
  const allAirports = cityResult.airportSet.airports;
  // Search from all airports in the metropolitan area
}
```