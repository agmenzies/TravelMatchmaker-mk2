import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface CityImage {
  id: number;
  cityName: string;
  countryName: string;
  imageUrl: string;
  altText: string | null;
  landmarkName: string | null;
  displayOrder: number;
  cachedImageUrl?: string;
}

// Fallback images in case API fails
const fallbackImages = [
  {
    imageUrl: "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?w=1920&h=1080&fit=crop",
    altText: "Beautiful destination view",
    cityName: "Santorini"
  },
  {
    imageUrl: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1920&h=1080&fit=crop", 
    altText: "Beautiful destination view",
    cityName: "Dubai"
  }
];

export function BackgroundSlideshow() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [cachedImages, setCachedImages] = useState<Map<string, string>>(new Map());

  // Fetch city images from database
  const { data: cityImages, isLoading, error } = useQuery<CityImage[]>({
    queryKey: ['/api/enhanced-data/city-images'],
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 15 * 60 * 1000, // 15 minutes (renamed from cacheTime in v5)
  });

  // Cache images server-side for better performance
  useEffect(() => {
    if (cityImages && cityImages.length > 0) {
      const cacheImages = async () => {
        const cachePromises = cityImages.slice(0, 10).map(async (image) => {
          try {
            const response = await apiRequest('/api/cache-hero-image', 'POST', {
              imageUrl: image.imageUrl,
              cityName: image.cityName
            });
            
            if (response && typeof response === 'object' && 'cachedImagePath' in response) {
              setCachedImages(prev => new Map(prev.set(image.imageUrl, response.cachedImagePath as string)));
            }
          } catch (error) {
            console.warn(`Failed to cache image for ${image.cityName}:`, error);
          }
        });

        await Promise.allSettled(cachePromises);
      };

      // Cache images in background
      cacheImages();
    }
  }, [cityImages]);

  // Use database images if available, otherwise fallback
  const imagesToShow: (CityImage | typeof fallbackImages[0])[] = 
    cityImages && cityImages.length > 0 ? cityImages : fallbackImages;

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % imagesToShow.length);
    }, 5000);

    return () => clearInterval(interval);
  }, [imagesToShow.length]);

  // Show loading or error state briefly, then continue with fallback
  if (isLoading || error) {
    // Still show slideshow with fallback images while loading
  }

  return (
    <div className="fixed inset-0 z-0 overflow-hidden">
      {imagesToShow.map((image, index) => {
        // Use cached image if available, otherwise original
        const imageUrl = cachedImages.get(image.imageUrl) || image.imageUrl;
        
        return (
          <div
            key={index}
            className={`slideshow-image absolute inset-0 bg-cover bg-center transition-opacity duration-2000 ${
              index === currentSlide ? "active" : ""
            }`}
            style={{ 
              backgroundImage: `url(${imageUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              willChange: index === currentSlide ? 'opacity' : 'auto'
            }}
            role="img"
            aria-label={image.altText || `${image.cityName} destination view`}
          >
            <div className="absolute inset-0 bg-black bg-opacity-40"></div>
          </div>
        );
      })}
    </div>
  );
}
