import fs from 'fs';
import path from 'path';
import { db } from './db';
import { ofCountries, ofAirlines, ofAirports, ofRoutes, openflightsData } from '@shared/schema';
import { eq } from 'drizzle-orm';

interface Country {
  name: string;
  isoCode: string | null;
  dafifCode: string | null;
}

interface Airline {
  airlineId: number | null;
  name: string;
  alias: string | null;
  iata: string | null;
  icao: string | null;
  callsign: string | null;
  country: string | null;
  active: boolean;
}

interface Airport {
  airportId: number | null;
  name: string;
  city: string;
  country: string;
  iata: string | null;
  icao: string | null;
  latitude: number | null;
  longitude: number | null;
  altitude: number | null;
  timezone: number | null;
  dst: string | null;
  tzDatabase: string | null;
  type: string | null;
  source: string | null;
}

interface Route {
  airline: string | null;
  airlineId: number | null;
  sourceAirport: string | null;
  sourceAirportId: number | null;
  destinationAirport: string | null;
  destinationAirportId: number | null;
  codeshare: boolean;
  stops: number;
  equipment: string | null;
}

const parseCSVLine = (line: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  
  result.push(current.trim());
  return result;
};

const parseNullValue = (value: string): string | null => {
  const trimmed = value.replace(/^"|"$/g, '').trim();
  return trimmed === '\\N' || trimmed === '' || trimmed === 'NULL' ? null : trimmed;
};

const parseNumberValue = (value: string): number | null => {
  const parsed = parseNullValue(value);
  if (parsed === null) return null;
  const num = parseFloat(parsed);
  return isNaN(num) ? null : num;
};

const parseBooleanValue = (value: string): boolean => {
  const parsed = parseNullValue(value);
  return parsed === 'Y' || parsed === 'true' || parsed === '1';
};

async function migrateCountries(): Promise<number> {
  console.log('🌍 Migrating countries data...');
  const dataPath = path.join(process.cwd(), 'data/openflights/countries.dat');
  
  if (!fs.existsSync(dataPath)) {
    throw new Error(`Countries data file not found: ${dataPath}`);
  }
  
  const data = fs.readFileSync(dataPath, 'utf-8');
  const lines = data.split('\n').filter(line => line.trim());
  const countries: Country[] = [];
  
  for (const line of lines) {
    const fields = parseCSVLine(line);
    if (fields.length >= 3) {
      countries.push({
        name: parseNullValue(fields[0]) || 'Unknown',
        isoCode: parseNullValue(fields[1]),
        dafifCode: parseNullValue(fields[2])
      });
    }
  }
  
  if (countries.length > 0) {
    await db.insert(ofCountries).values(countries);
  }
  
  console.log(`✅ Migrated ${countries.length} countries`);
  return countries.length;
}

async function migrateAirlines(): Promise<number> {
  console.log('✈️ Migrating airlines data...');
  const dataPath = path.join(process.cwd(), 'data/openflights/airlines.dat');
  
  if (!fs.existsSync(dataPath)) {
    throw new Error(`Airlines data file not found: ${dataPath}`);
  }
  
  const data = fs.readFileSync(dataPath, 'utf-8');
  const lines = data.split('\n').filter(line => line.trim());
  const airlines: Airline[] = [];
  
  for (const line of lines) {
    const fields = parseCSVLine(line);
    if (fields.length >= 8) {
      airlines.push({
        airlineId: parseNumberValue(fields[0]),
        name: parseNullValue(fields[1]) || 'Unknown',
        alias: parseNullValue(fields[2]),
        iata: parseNullValue(fields[3]),
        icao: parseNullValue(fields[4]),
        callsign: parseNullValue(fields[5]),
        country: parseNullValue(fields[6]),
        active: parseBooleanValue(fields[7])
      });
    }
  }
  
  // Insert in batches to avoid memory issues
  const batchSize = 1000;
  let totalInserted = 0;
  
  for (let i = 0; i < airlines.length; i += batchSize) {
    const batch = airlines.slice(i, i + batchSize);
    await db.insert(ofAirlines).values(batch);
    totalInserted += batch.length;
  }
  
  console.log(`✅ Migrated ${totalInserted} airlines`);
  return totalInserted;
}

async function migrateAirports(): Promise<number> {
  console.log('🛫 Migrating airports data...');
  const dataPath = path.join(process.cwd(), 'data/openflights/airports.dat');
  
  if (!fs.existsSync(dataPath)) {
    throw new Error(`Airports data file not found: ${dataPath}`);
  }
  
  const data = fs.readFileSync(dataPath, 'utf-8');
  const lines = data.split('\n').filter(line => line.trim());
  const airports: Airport[] = [];
  
  for (const line of lines) {
    const fields = parseCSVLine(line);
    if (fields.length >= 14) {
      airports.push({
        airportId: parseNumberValue(fields[0]),
        name: parseNullValue(fields[1]) || 'Unknown',
        city: parseNullValue(fields[2]) || 'Unknown',
        country: parseNullValue(fields[3]) || 'Unknown',
        iata: parseNullValue(fields[4]),
        icao: parseNullValue(fields[5]),
        latitude: parseNumberValue(fields[6]),
        longitude: parseNumberValue(fields[7]),
        altitude: parseNumberValue(fields[8]),
        timezone: parseNumberValue(fields[9]),
        dst: parseNullValue(fields[10]),
        tzDatabase: parseNullValue(fields[11]),
        type: parseNullValue(fields[12]),
        source: parseNullValue(fields[13])
      });
    }
  }
  
  // Insert in batches
  const batchSize = 1000;
  let totalInserted = 0;
  
  for (let i = 0; i < airports.length; i += batchSize) {
    const batch = airports.slice(i, i + batchSize);
    await db.insert(ofAirports).values(batch);
    totalInserted += batch.length;
  }
  
  console.log(`✅ Migrated ${totalInserted} airports`);
  return totalInserted;
}

async function migrateRoutes(): Promise<number> {
  console.log('🗺️ Migrating routes data...');
  const dataPath = path.join(process.cwd(), 'data/openflights/routes.dat');
  
  if (!fs.existsSync(dataPath)) {
    throw new Error(`Routes data file not found: ${dataPath}`);
  }
  
  const data = fs.readFileSync(dataPath, 'utf-8');
  const lines = data.split('\n').filter(line => line.trim());
  const routes: Route[] = [];
  
  for (const line of lines) {
    const fields = parseCSVLine(line);
    if (fields.length >= 9) {
      routes.push({
        airline: parseNullValue(fields[0]),
        airlineId: parseNumberValue(fields[1]),
        sourceAirport: parseNullValue(fields[2]),
        sourceAirportId: parseNumberValue(fields[3]),
        destinationAirport: parseNullValue(fields[4]),
        destinationAirportId: parseNumberValue(fields[5]),
        codeshare: parseBooleanValue(fields[6]),
        stops: parseNumberValue(fields[7]) || 0,
        equipment: parseNullValue(fields[8])
      });
    }
  }
  
  // Insert in batches
  const batchSize = 1000;
  let totalInserted = 0;
  
  for (let i = 0; i < routes.length; i += batchSize) {
    const batch = routes.slice(i, i + batchSize);
    await db.insert(ofRoutes).values(batch);
    totalInserted += batch.length;
  }
  
  console.log(`✅ Migrated ${totalInserted} routes`);
  return totalInserted;
}

async function logMigration(dataType: string, recordCount: number, status: 'completed' | 'failed', errorMessage?: string) {
  await db.insert(openflightsData).values({
    dataType,
    recordCount,
    status,
    errorMessage: errorMessage || null
  });
}

export async function migrateAllOpenFlightsData(): Promise<void> {
  console.log('🚀 Starting OpenFlights data migration...');
  const startTime = Date.now();
  
  try {
    // Check if migration has already been completed
    const existingMigration = await db
      .select()
      .from(openflightsData)
      .where(eq(openflightsData.dataType, 'full_update'))
      .limit(1);
    
    if (existingMigration.length > 0 && existingMigration[0].status === 'completed') {
      console.log('📋 OpenFlights data already migrated. Skipping...');
      return;
    }
    
    let totalRecords = 0;
    
    // Clear existing data
    await db.delete(ofRoutes);
    await db.delete(ofAirports);
    await db.delete(ofAirlines);
    await db.delete(ofCountries);
    
    // Migrate all data
    totalRecords += await migrateCountries();
    totalRecords += await migrateAirlines();
    totalRecords += await migrateAirports();
    totalRecords += await migrateRoutes();
    
    const processingTime = Math.round((Date.now() - startTime) / 1000);
    
    // Log successful migration
    await logMigration('full_update', totalRecords, 'completed');
    
    console.log(`🎉 OpenFlights migration completed successfully!`);
    console.log(`📊 Total records migrated: ${totalRecords}`);
    console.log(`⏱️ Processing time: ${processingTime} seconds`);
    
  } catch (error) {
    console.error('❌ OpenFlights migration failed:', error);
    await logMigration('full_update', 0, 'failed', error instanceof Error ? error.message : 'Unknown error');
    throw error;
  }
}

export async function checkMigrationStatus(): Promise<{ completed: boolean; recordCount: number; lastUpdated?: Date }> {
  const migrations = await db
    .select()
    .from(openflightsData)
    .where(eq(openflightsData.dataType, 'full_update'))
    .orderBy(openflightsData.lastUpdated)
    .limit(1);
  
  if (migrations.length === 0) {
    return { completed: false, recordCount: 0 };
  }
  
  const migration = migrations[0];
  return {
    completed: migration.status === 'completed',
    recordCount: migration.recordCount || 0,
    lastUpdated: migration.lastUpdated || undefined
  };
}