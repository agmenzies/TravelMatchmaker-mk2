import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, Circle, Clock, Calendar, MapPin } from 'lucide-react';

interface SearchCriteriaDisplayProps {
  searchCriteria: {
    departureCities: string[];
    departureDate: string;
    returnDate?: string;
    preferredTime?: string;
    hotelBrands: string[];
    matchingCriteria?: {
      exactDateMatch: number;
      timePreferenceMatch: number;
      returnDateMatch: number;
      relaxedDateMatch: number;
      relaxedReturnMatch: number;
    };
  };
  totalResults: number;
}

export function SearchCriteriaDisplay({ searchCriteria, totalResults }: SearchCriteriaDisplayProps) {
  const { matchingCriteria } = searchCriteria;
  
  if (!matchingCriteria) {
    return null;
  }

  const criteriaItems = [
    {
      icon: <Calendar className="h-4 w-4" />,
      label: "Departure Date",
      value: searchCriteria.departureDate,
      matched: matchingCriteria.exactDateMatch > 0,
      count: matchingCriteria.exactDateMatch
    },
    ...(searchCriteria.preferredTime && searchCriteria.preferredTime !== 'anytime' ? [{
      icon: <Clock className="h-4 w-4" />,
      label: "Preferred Time",
      value: searchCriteria.preferredTime,
      matched: matchingCriteria.timePreferenceMatch > 0,
      count: matchingCriteria.timePreferenceMatch,
      relaxed: matchingCriteria.relaxedDateMatch > 0
    }] : []),
    ...(searchCriteria.returnDate ? [{
      icon: <Calendar className="h-4 w-4" />,
      label: "Return Date",
      value: searchCriteria.returnDate,
      matched: matchingCriteria.returnDateMatch > 0,
      count: matchingCriteria.returnDateMatch,
      relaxed: matchingCriteria.relaxedReturnMatch > 0
    }] : []),
    {
      icon: <MapPin className="h-4 w-4" />,
      label: "Departure Cities",
      value: `${searchCriteria.departureCities.length} cities`,
      matched: true,
      count: totalResults
    }
  ];

  return (
    <Card className="mb-6 bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
      <CardContent className="p-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Search Criteria Matching</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {criteriaItems.map((item, index) => (
            <div key={index} className="flex items-start gap-3">
              <div className={`p-2 rounded-full ${item.matched ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                {item.matched ? <CheckCircle className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {item.icon}
                  <span className="text-sm font-medium text-gray-700">{item.label}</span>
                </div>
                
                <div className="text-sm text-gray-600 mb-2">{item.value}</div>
                
                <div className="flex flex-wrap gap-1">
                  <Badge 
                    variant={item.matched ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {item.count} match{item.count !== 1 ? 'es' : ''}
                  </Badge>
                  
                  {item.relaxed && (
                    <Badge variant="outline" className="text-xs">
                      +{item.relaxed} flexible
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        
        {(matchingCriteria.relaxedDateMatch > 0 || matchingCriteria.relaxedReturnMatch > 0) && (
          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-sm text-blue-800">
              <strong>Search Expanded:</strong> We found fewer than 3 exact matches, so we've included flexible options to give you more choices.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default SearchCriteriaDisplay;