import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ChevronDown, ChevronUp, Share2, Users, Heart } from 'lucide-react';
import { StageSpecificSharing } from './stage-specific-sharing';

interface CollapsibleShareSectionProps {
  searchData?: any;
  destinations?: any[];
  searchResults?: any;
  onShareComplete?: (shareCode: string) => void;
}

export function CollapsibleShareSection({ 
  searchData, 
  destinations, 
  searchResults,
  onShareComplete 
}: CollapsibleShareSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Card className="border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-purple-50">
      <CardContent className="p-4">
        {/* Collapsed state - just the share button */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
              <Share2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Share & Collaborate</h3>
              <p className="text-sm text-gray-600">
                Get friends to vote on destinations
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setIsExpanded(!isExpanded)}
              variant="outline"
              size="sm"
              className="border-blue-300 text-blue-700 hover:bg-blue-50"
            >
              <Share2 className="w-4 h-4 mr-2" />
              Share Trip
              {isExpanded ? (
                <ChevronUp className="w-4 h-4 ml-2" />
              ) : (
                <ChevronDown className="w-4 h-4 ml-2" />
              )}
            </Button>
          </div>
        </div>

        {/* Expanded state - full sharing interface */}
        {isExpanded && (
          <div className="mt-4 pt-4 border-t border-blue-200">
            <div className="grid md:grid-cols-3 gap-4 mb-4">
              <div className="bg-white rounded-lg p-3 text-center">
                <Users className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                <h4 className="font-medium text-gray-900">Invite Friends</h4>
                <p className="text-xs text-gray-600">Share link for collaboration</p>
              </div>
              <div className="bg-white rounded-lg p-3 text-center">
                <Heart className="w-6 h-6 text-red-500 mx-auto mb-2" />
                <h4 className="font-medium text-gray-900">Vote Together</h4>
                <p className="text-xs text-gray-600">Friends vote on destinations</p>
              </div>
              <div className="bg-white rounded-lg p-3 text-center">
                <Share2 className="w-6 h-6 text-green-600 mx-auto mb-2" />
                <h4 className="font-medium text-gray-900">Make Decisions</h4>
                <p className="text-xs text-gray-600">See group preferences</p>
              </div>
            </div>
            
            <StageSpecificSharing 
              stage="destination-voting"
              searchData={searchData}
              searchResults={searchResults}
              onShareComplete={onShareComplete}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}