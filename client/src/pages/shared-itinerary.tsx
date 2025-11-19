import React from 'react';
import { useParams } from 'wouter';
import SharedItineraryPage from '@/components/shared-itinerary-page';

const SharedItinerary: React.FC = () => {
  const { shareToken } = useParams<{ shareToken: string }>();

  if (!shareToken) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Invalid Share Token</h1>
          <p className="text-gray-600">The share token is missing or invalid.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <SharedItineraryPage shareToken={shareToken} />
    </div>
  );
};

export default SharedItinerary;