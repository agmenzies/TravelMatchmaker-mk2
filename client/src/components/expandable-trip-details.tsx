import { useState } from 'react';
import { ChevronDown, ChevronUp, Plane, Hotel, MapPin, Clock, Calendar, Users } from 'lucide-react';
import { DestinationVote } from '@/types/voting';

interface TripDetailsProps {
  destination: {
    city: {
      id: number;
      name: string;
      country: string;
      code: string;
      imageUrl?: string;
    };
    airports: Array<{
      id: number;
      name: string;
      code: string;
      cityId: number;
    }>;
    hotels: Array<{
      id: number;
      name: string;
      brand: string;
      cityId: number;
      rating: number;
      pricePerNight: string;
      available: boolean;
    }>;
    flights: Array<{
      from: string;
      price: number;
      duration: string;
    }>;
  };
  votes: DestinationVote[];
  onVote: (destinationId: number, voteType: 'love' | 'like' | 'maybe' | 'dislike') => void;
  currentUserId?: string;
}

export function ExpandableTripDetails({ destination, votes, onVote, currentUserId }: TripDetailsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Get current user's vote for this destination
  const userVote = votes.find(vote => vote.userId === currentUserId);
  
  // Calculate vote summary
  const voteSummary = votes.reduce((acc, vote) => {
    acc[vote.voteType] = (acc[vote.voteType] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const getVoteButtonStyle = (voteType: string) => {
    if (userVote?.voteType === voteType) {
      return 'bg-blue-600 text-white';
    }
    return 'bg-gray-100 hover:bg-gray-200 text-gray-700';
  };

  return (
    <div className="border rounded-lg bg-white/90 backdrop-blur-sm shadow-lg overflow-hidden">
      {/* Header with destination info and expand button */}
      <div className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-purple-500 rounded-lg flex items-center justify-center">
              <MapPin className="w-8 h-8 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-gray-900">{destination.city.name}</h3>
              <p className="text-gray-600">{destination.city.country}</p>
              <div className="flex items-center space-x-4 mt-2">
                <div className="flex items-center space-x-1 text-blue-600">
                  <Plane className="w-4 h-4" />
                  <span className="text-sm">{destination.flights.length} flight options</span>
                </div>
                <div className="flex items-center space-x-1 text-green-600">
                  <Hotel className="w-4 h-4" />
                  <span className="text-sm">{destination.hotels.length} hotels</span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            {/* Vote buttons */}
            <div className="flex space-x-2">
              <button
                onClick={() => onVote(destination.city.id, 'love')}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${getVoteButtonStyle('love')}`}
              >
                💝 Love {voteSummary.love || 0}
              </button>
              <button
                onClick={() => onVote(destination.city.id, 'like')}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${getVoteButtonStyle('like')}`}
              >
                👍 Like {voteSummary.like || 0}
              </button>
              <button
                onClick={() => onVote(destination.city.id, 'maybe')}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${getVoteButtonStyle('maybe')}`}
              >
                🤔 Maybe {voteSummary.maybe || 0}
              </button>
              <button
                onClick={() => onVote(destination.city.id, 'dislike')}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${getVoteButtonStyle('dislike')}`}
              >
                👎 Dislike {voteSummary.dislike || 0}
              </button>
            </div>
            
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable content */}
      {isExpanded && (
        <div className="border-t border-gray-200 bg-gray-50/50">
          <div className="p-6 space-y-8">
            {/* Flight Options */}
            <div>
              <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Plane className="w-5 h-5 mr-2 text-blue-600" />
                Flight Options
              </h4>
              <div className="grid md:grid-cols-2 gap-4">
                {destination.flights.map((flight, index) => (
                  <div key={index} className="bg-white rounded-lg p-4 shadow-sm border">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium text-gray-900">From {flight.from}</p>
                        <div className="flex items-center space-x-4 text-sm text-gray-600 mt-1">
                          <div className="flex items-center">
                            <Clock className="w-4 h-4 mr-1" />
                            {flight.duration}
                          </div>
                          <div className="flex items-center">
                            <Calendar className="w-4 h-4 mr-1" />
                            Direct flight
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-green-600">${flight.price}</p>
                        <p className="text-sm text-gray-500">per person</p>
                      </div>
                    </div>
                    <button className="w-full mt-3 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors">
                      Book Flight
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Hotel Options */}
            <div>
              <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <Hotel className="w-5 h-5 mr-2 text-green-600" />
                Hotel Options
              </h4>
              <div className="grid md:grid-cols-2 gap-4">
                {destination.hotels.slice(0, 4).map((hotel) => (
                  <div key={hotel.id} className="bg-white rounded-lg p-4 shadow-sm border">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-medium text-gray-900">{hotel.name}</p>
                        <p className="text-sm text-gray-600">{hotel.brand}</p>
                        <div className="flex items-center mt-1">
                          <div className="flex">
                            {[...Array(5)].map((_, i) => (
                              <span
                                key={i}
                                className={`text-sm ${i < hotel.rating ? 'text-yellow-400' : 'text-gray-300'}`}
                              >
                                ⭐
                              </span>
                            ))}
                          </div>
                          <span className="text-sm text-gray-500 ml-2">{hotel.rating}/5</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-green-600">${hotel.pricePerNight}</p>
                        <p className="text-sm text-gray-500">per night</p>
                      </div>
                    </div>
                    <button 
                      className={`w-full mt-3 py-2 rounded-lg transition-colors ${
                        hotel.available 
                          ? 'bg-green-600 text-white hover:bg-green-700' 
                          : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      }`}
                      disabled={!hotel.available}
                    >
                      {hotel.available ? 'Book Hotel' : 'Unavailable'}
                    </button>
                  </div>
                ))}
              </div>
              {destination.hotels.length > 4 && (
                <div className="mt-4 text-center">
                  <button className="text-blue-600 hover:text-blue-800 font-medium">
                    View {destination.hotels.length - 4} more hotels
                  </button>
                </div>
              )}
            </div>

            {/* Airport Information */}
            <div>
              <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <MapPin className="w-5 h-5 mr-2 text-purple-600" />
                Airport Information
              </h4>
              <div className="grid md:grid-cols-2 gap-4">
                {destination.airports.map((airport) => (
                  <div key={airport.id} className="bg-white rounded-lg p-4 shadow-sm border">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{airport.name}</p>
                        <p className="text-sm text-gray-600">Airport Code: {airport.code}</p>
                      </div>
                      <div className="text-2xl font-bold text-purple-600">
                        {airport.code}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Trip Summary */}
            <div className="bg-blue-50 rounded-lg p-4">
              <h4 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                <Users className="w-5 h-5 mr-2 text-blue-600" />
                Trip Summary
              </h4>
              <div className="grid md:grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="font-medium text-gray-700">Destination</p>
                  <p className="text-gray-900">{destination.city.name}, {destination.city.country}</p>
                </div>
                <div>
                  <p className="font-medium text-gray-700">Flight Price Range</p>
                  <p className="text-gray-900">
                    ${Math.min(...destination.flights.map(f => f.price))} - ${Math.max(...destination.flights.map(f => f.price))}
                  </p>
                </div>
                <div>
                  <p className="font-medium text-gray-700">Hotel Price Range</p>
                  <p className="text-gray-900">
                    ${Math.min(...destination.hotels.map(h => parseInt(h.pricePerNight)))} - ${Math.max(...destination.hotels.map(h => parseInt(h.pricePerNight)))} per night
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}