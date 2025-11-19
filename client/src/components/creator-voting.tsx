import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ThumbsUp, Vote, Users } from "lucide-react";

interface CreatorVotingProps {
  destinations: any[];
  onVotesChanged: (votes: { [key: number]: boolean }) => void;
  initialVotes?: { [key: number]: boolean };
}

export function CreatorVoting({ 
  destinations, 
  onVotesChanged, 
  initialVotes = {} 
}: CreatorVotingProps) {
  const [votes, setVotes] = useState<{ [key: number]: boolean }>(initialVotes);

  const handleVote = (destinationId: number) => {
    const newVotes = { ...votes };
    if (newVotes[destinationId]) {
      delete newVotes[destinationId];
    } else {
      newVotes[destinationId] = true;
    }
    setVotes(newVotes);
    onVotesChanged(newVotes);
  };

  const voteCount = Object.keys(votes).length;

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-r from-blue-50 to-purple-50 border-2 border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-800">
            <Vote className="h-5 w-5" />
            Cast Your Votes Before Sharing
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-blue-700 mb-4">
            As the trip organizer, you can vote on destinations before sharing with your group. 
            Your votes will be included when others view the results.
          </div>
          <div className="flex items-center gap-2 text-sm text-blue-600">
            <Users className="h-4 w-4" />
            <span>You've voted for {voteCount} destination{voteCount !== 1 ? 's' : ''}</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        {destinations.map((destination) => {
          const hasVoted = votes[destination.city.id];
          
          return (
            <Card key={destination.city.id} className="bg-white shadow-md hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {destination.city.name}
                      </h3>
                      <span className="text-sm text-gray-500">
                        {destination.city.country}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <span>✈️ {destination.flights?.length || 0} flights available</span>
                      <span>🏨 {destination.hotels?.length || 0} hotels available</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <Button
                      onClick={() => handleVote(destination.city.id)}
                      variant={hasVoted ? "outline" : "default"}
                      size="sm"
                      className={hasVoted ? "bg-green-50 border-green-200 text-green-700" : ""}
                    >
                      <ThumbsUp className="h-4 w-4 mr-1" />
                      {hasVoted ? "Voted" : "Vote"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}