// server/image-cache-service.ts
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import { db } from './db';

const IMAGES_DIR = path.resolve(process.cwd(), 'public', 'images', 'cities');

async function ensureDir() { await fs.mkdir(IMAGES_DIR, { recursive: true }); }

async function fetchBuffer(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch image: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

function digest(input: string) {
  return crypto.createHash('sha1').update(input).digest('hex');
}

export async function cacheCityImage(cityKey: string, sourceUrl: string) {
  await ensureDir();
  const base = `${cityKey.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${digest(sourceUrl).slice(0,8)}`;
  const jpgPath = path.join(IMAGES_DIR, `${base}.jpg`);
  const relJpg = `images/cities/${base}.jpg`;

  try { await fs.access(jpgPath); return relJpg; } catch {}

  const buf = await fetchBuffer(sourceUrl);
  await sharp(buf).resize(1920).jpeg({ quality: 78, progressive: true }).toFile(jpgPath);
  return relJpg;
}

/**
 * Backfill any cities that have an external image URL but no hero_image_path.
 * Adjust column names if your schema differs.
 */
export async function backfillCityHeroImages() {
  // Pull candidate rows
  const { rows } = await db.execute(`
    SELECT id, name, iata_code, city_code, hero_image_path,
           COALESCE(external_image_url, unsplash_url, thumbnail_url) AS src
    FROM cities
    WHERE hero_image_path IS NULL
      AND COALESCE(external_image_url, unsplash_url, thumbnail_url) IS NOT NULL
  `) as unknown as { rows: any[] };

  let updated = 0;
  for (const row of rows) {
    try {
      const key = row.iata_code || row.city_code || row.name;
      const rel = await cacheCityImage(String(key), String(row.src));
      await db.execute(`UPDATE cities SET hero_image_path = $1 WHERE id = $2`, [rel, row.id]);
      updated++;
    } catch (e) {
      console.error('Failed to cache image for', row?.name, e);
    }
  }
  return { updated };
}