// client/src/components/trip-booking-link.tsx
import React, { useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';

interface TripBookingLinkProps {
  fromCity?: string;
  toCity?: string;
  fromCode?: string;
  toCode?: string;
  departureDate?: string;  // YYYY-MM-DD
  returnDate?: string;
  adults?: number;
  childrenCount?: number;  // <-- renamed
  cabinClass?: "ECONOMY" | "PREMIUM_ECONOMY" | "BUSINESS" | "FIRST";
  currency?: string;
  locale?: string;
  nonStop?: boolean;
  className?: string;
  children?: React.ReactNode; // React children for label
}

export default function TripBookingLink(props: TripBookingLinkProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        fromCity: props.fromCity || '',
        toCity: props.toCity || '',
        ...(props.fromCode ? { fromCode: props.fromCode } : {}),
        ...(props.toCode ? { toCode: props.toCode } : {}),
        departureDate: props.departureDate || '',
        ...(props.returnDate ? { returnDate: props.returnDate } : {}),
        adults: String(props.adults || 1),
        ...(props.childrenCount ? { children: String(props.childrenCount) } : {}),
        ...(props.cabinClass ? { cabinClass: props.cabinClass } : {}),
        ...(props.currency ? { currency: props.currency } : {}),
        ...(props.locale ? { locale: props.locale } : {}),
        ...(props.nonStop ? { nonStop: 'true' } : {})
      });

      const resp = await fetch(`/api/trip-url?${params.toString()}`);
      const json = await resp.json();
      if (!resp.ok || !json.url) throw new Error(json.error || 'Failed to build trip URL');

      // Navigate to our branded booking page in the same window
      // Add parameters to prevent mobile app opening
      const tripUrl = new URL(json.url);
      tripUrl.searchParams.set('utm_source', 'highflyve_web');
      tripUrl.searchParams.set('utm_medium', 'web_browser');
      tripUrl.searchParams.set('force_web', 'true');
      
      const encodedUrl = encodeURIComponent(tripUrl.toString());
      window.location.href = `/trip-booking/${encodedUrl}`;
    } catch (e) {
      console.error(e);
      alert('Sorry, we could not build the booking link right now.');
    } finally {
      setLoading(false);
    }
  }, [props]);

  return (
    <Button onClick={handleClick} className={props.className} disabled={loading}>
      <ExternalLink className="mr-2 h-4 w-4" />
      {props.children || (loading ? 'Preparing…' : 'Book on Trip.com')}
    </Button>
  );
}