import { db } from "./db";
import { cities } from "@shared/schema";
import { eq, isNull, or } from "drizzle-orm";
/*Step 6 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import fetch from 'node-fetch';

/*Step 6 */
const CACHE_DIR = path.join(process.cwd(), 'cache', 'hero');


export async function getHeroImage(city: string): Promise<Buffer | null> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const slug = city.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const p = path.join(CACHE_DIR, `${slug}.webp`);
  try { return await fs.readFile(p); } catch {}

  // Fetch from provider
  const q = encodeURIComponent(`${city} skyline landmark`);
  const res = await fetch(`https://api.unsplash.com/search/photos?query=${q}&per_page=1`, {
    headers: { Authorization: `Client-ID ${process.env.UNSPLASH_KEY}` }
  });
  if (!res.ok) return null;
  const data = await res.json();
  const url = data?.results?.[0]?.urls?.raw;
  if (!url) return null;

  const img = await (await fetch(url)).arrayBuffer();
  const out = await sharp(Buffer.from(img)).resize(1600).webp({ quality: 78 }).toBuffer();
  await fs.writeFile(p, out);
  return out;
}
/*End of Step 6 */



export interface CityImageProvider {
  name: string;
  getImageUrl(cityName: string, country: string): Promise<string | null>;
}

export class UnsplashImageProvider implements CityImageProvider {
  name = "Unsplash";
  private baseUrl = "https://api.unsplash.com";
  private accessKey: string | null = null;

  constructor() {
    this.accessKey = process.env.UNSPLASH_ACCESS_KEY || null;
  }

  async getImageUrl(cityName: string, country: string): Promise<string | null> {
    if (!this.accessKey) {
      console.log("⚠️ Unsplash API key not configured, using fallback");
      return this.getFallbackImageUrl(cityName, country);
    }

    try {
      const query = `${cityName} ${country} city skyline architecture`;
      const response = await fetch(
        `${this.baseUrl}/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`,
        {
          headers: {
            'Authorization': `Client-ID ${this.accessKey}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Unsplash API error: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const image = data.results[0];
        return `${image.urls.regular}?w=800&h=600&fit=crop`;
      }

      return this.getFallbackImageUrl(cityName, country);
    } catch (error) {
      console.error(`Failed to fetch Unsplash image for ${cityName}:`, error);
      return this.getFallbackImageUrl(cityName, country);
    }
  }

  private getFallbackImageUrl(cityName: string, country: string): string {
    // Use Unsplash Source as fallback (no API key required)
    const searchTerm = `${cityName} ${country} city travel`;
    return `https://source.unsplash.com/800x600/?${encodeURIComponent(searchTerm)}`;
  }
}

export class PixabayImageProvider implements CityImageProvider {
  name = "Pixabay";
  private baseUrl = "https://pixabay.com/api";
  private apiKey: string | null = null;

  constructor() {
    this.apiKey = process.env.PIXABAY_API_KEY || null;
  }

  async getImageUrl(cityName: string, country: string): Promise<string | null> {
    if (!this.apiKey) {
      console.log("⚠️ Pixabay API key not configured, skipping");
      return null;
    }

    try {
      const query = `${cityName} ${country} city skyline`;
      const response = await fetch(
        `${this.baseUrl}/?key=${this.apiKey}&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&min_width=800&min_height=600&per_page=3`
      );

      if (!response.ok) {
        throw new Error(`Pixabay API error: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.hits && data.hits.length > 0) {
        const image = data.hits[0];
        return image.webformatURL;
      }

      return null;
    } catch (error) {
      console.error(`Failed to fetch Pixabay image for ${cityName}:`, error);
      return null;
    }
  }
}

export class CityImageService {
  private providers: CityImageProvider[] = [];
  private isProcessing = false;

  constructor() {
    this.providers = [
      new UnsplashImageProvider(),
      new PixabayImageProvider(),
    ];
  }

  async processNextBatch(batchSize: number = 5): Promise<void> {
    if (this.isProcessing) {
      console.log("⚠️ Image processing already in progress, skipping batch");
      return;
    }

    this.isProcessing = true;
    
    try {
      // Find cities without images or with placeholder images
      const citiesNeedingImages = await db
        .select()
        .from(cities)
        .where(
          or(
            isNull(cities.thumbnailUrl),
            eq(cities.thumbnailUrl, ""),
            eq(cities.thumbnailUrl, "/images/cities/placeholder.jpg")
          )
        )
        .limit(batchSize);

      if (citiesNeedingImages.length === 0) {
        console.log("✅ All cities have hero images");
        return;
      }

      console.log(`🖼️ Processing ${citiesNeedingImages.length} cities for hero images...`);

      for (const city of citiesNeedingImages) {
        await this.processCity(city);
        // Add small delay to be respectful to APIs
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      console.log(`✅ Completed processing ${citiesNeedingImages.length} cities`);
    } catch (error) {
      console.error("❌ Error processing city images:", error);
    } finally {
      this.isProcessing = false;
    }
  }

  private async processCity(city: any): Promise<void> {
    try {
      console.log(`🔍 Finding image for ${city.name}, ${city.country}`);

      let imageUrl: string | null = null;

      // Try each provider until we get a good image
      for (const provider of this.providers) {
        try {
          imageUrl = await provider.getImageUrl(city.name, city.country);
          if (imageUrl) {
            console.log(`✅ Found image for ${city.name} via ${provider.name}`);
            break;
          }
        } catch (error) {
          console.log(`⚠️ ${provider.name} failed for ${city.name}:`, error.message);
        }
      }

      if (imageUrl) {
        // Update the city with the new image URL
        await db
          .update(cities)
          .set({ thumbnailUrl: imageUrl })
          .where(eq(cities.id, city.id));

        console.log(`✅ Updated image for ${city.name}: ${imageUrl}`);
      } else {
        console.log(`⚠️ No image found for ${city.name}, ${city.country}`);
      }
    } catch (error) {
      console.error(`❌ Error processing city ${city.name}:`, error);
    }
  }

  async getStats(): Promise<{ total: number; withImages: number; withoutImages: number }> {
    const totalCities = await db.select().from(cities);
    const citiesWithImages = await db
      .select()
      .from(cities)
      .where(
        eq(cities.thumbnailUrl, null)
      );

    return {
      total: totalCities.length,
      withImages: totalCities.length - citiesWithImages.length,
      withoutImages: citiesWithImages.length,
    };
  }

  getAvailableProviders(): string[] {
    return this.providers.map(p => p.name);
  }

  async getPreferredImageUrl(cityName: string, country: string): Promise<string | null> {
    try {
      // Try each provider until we get a good image
      for (const provider of this.providers) {
        try {
          const imageUrl = await provider.getImageUrl(cityName, country);
          if (imageUrl) {
            return imageUrl;
          }
        } catch (error) {
          console.log(`⚠️ ${provider.name} failed for ${cityName}:`, error.message);
        }
      }
      return null;
    } catch (error) {
      console.error(`❌ Error getting preferred image for ${cityName}:`, error);
      return null;
    }
  }
}

export const cityImageService = new CityImageService();
