import React from 'react';
import { useLocation } from 'wouter';
import CreateItineraryForm from '@/components/create-itinerary-form';

const CreateItineraryPage: React.FC = () => {
  const [, setLocation] = useLocation();

  const handleSuccess = (data: any) => {
    // Redirect to the shared itinerary page
    if (data.itinerary && data.itinerary.shareId) {
      setLocation(`/itinerary/${data.itinerary.shareId}`);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <CreateItineraryForm onSuccess={handleSuccess} />
    </div>
  );
};

export default CreateItineraryPage;