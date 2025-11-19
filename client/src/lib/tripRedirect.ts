
/**
 * Generates a redirect URL that wraps trip.com links with a confirmation page
 * @param tripUrl - The original trip.com URL
 * @returns A local redirect URL that includes the wrapper page
 */
export function createTripRedirectUrl(tripUrl: string): string {
  // Ensure the URL is a valid trip.com URL
  if (!tripUrl.includes('trip.com')) {
    console.warn('URL does not appear to be a trip.com link:', tripUrl);
  }
  
  // Encode the URL to safely pass it as a URL parameter
  const encodedUrl = encodeURIComponent(tripUrl);
  
  // Return the local redirect URL
  return `/trip-redirect/${encodedUrl}`;
}

/**
 * Creates a trip.com redirect link with proper attributes
 * @param tripUrl - The original trip.com URL
 * @param className - Optional CSS classes
 * @returns Object with href and other link attributes
 */
export function createTripLinkProps(tripUrl: string, className?: string) {
  return {
    href: createTripRedirectUrl(tripUrl),
    className,
    // Prevent default link behavior to ensure it goes through our wrapper
    onClick: (e: React.MouseEvent) => {
      e.preventDefault();
      window.location.href = createTripRedirectUrl(tripUrl);
    }
  };
}
