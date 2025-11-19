import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Heart, ThumbsUp, ThumbsDown, MessageCircle, Users, TrendingUp, MapPin } from "lucide-react";

interface VotingSummaryProps {
  shareCode: string;
}

interface VotingSummaryData {
  shareCode: string;
  totalVotes: number;
  destinationVotes: {
    cityId: number;
    cityName: string;
    votes: any[];
    totalVotes: number;
    averagePriority: number;
    voteBreakdown: {
      like: number;
      love: number;
      dislike: number;
      maybe: number;
    };
  }[];
  participantCount: number;
}

const voteIcons = {
  love: { icon: Heart, color: "text-red-500", label: "Love" },
  like: { icon: ThumbsUp, color: "text-green-500", label: "Like" },
  maybe: { icon: MessageCircle, color: "text-yellow-500", label: "Maybe" },
  dislike: { icon: ThumbsDown, color: "text-gray-500", label: "Dislike" },
};

export function VotingSummary({ shareCode }: VotingSummaryProps) {
  const { data: votingSummary, isLoading } = useQuery<VotingSummaryData>({
    queryKey: [`/api/destinations/voting-summary/${shareCode}`],
    enabled: !!shareCode,
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  if (isLoading) {
    return (
      <Card className="bg-white shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5 text-purple-600" />
            <span>Group Voting Summary</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-full"></div>
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!votingSummary || votingSummary.totalVotes === 0) {
    return (
      <Card className="bg-white shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5 text-purple-600" />
            <span>Group Voting Summary</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-2">No votes yet</p>
            <p className="text-sm text-gray-500">
              Group members can vote on destinations to help decide where to go together
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Sort destinations by popularity (combination of votes and average priority)
  const sortedDestinations = [...votingSummary.destinationVotes].sort((a, b) => {
    const aScore = (a.voteBreakdown.love * 3 + a.voteBreakdown.like * 2 + a.voteBreakdown.maybe * 1) + (a.averagePriority / 10);
    const bScore = (b.voteBreakdown.love * 3 + b.voteBreakdown.like * 2 + b.voteBreakdown.maybe * 1) + (b.averagePriority / 10);
    return bScore - aScore;
  });

  const topDestination = sortedDestinations[0];

  return (
    <Card className="bg-white shadow-lg">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <TrendingUp className="h-5 w-5 text-purple-600" />
            <span>Group Voting Summary</span>
          </div>
          <div className="flex items-center space-x-4">
            <Badge variant="outline" className="flex items-center space-x-1">
              <Users className="h-3 w-3" />
              <span>{votingSummary.participantCount} participants</span>
            </Badge>
            <Badge variant="secondary">
              {votingSummary.totalVotes} total votes
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Top Choice */}
        {topDestination && (
          <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-center space-x-2 mb-3">
              <MapPin className="h-5 w-5 text-purple-600" />
              <h3 className="font-semibold text-purple-900">Top Choice</h3>
            </div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-lg font-bold text-purple-900">
                {topDestination.cityName}
              </h4>
              <Badge className="bg-purple-100 text-purple-800">
                {topDestination.averagePriority.toFixed(1)}/10 priority
              </Badge>
            </div>
            <div className="flex items-center space-x-4">
              {Object.entries(topDestination.voteBreakdown).map(([type, count]) => {
                const voteType = voteIcons[type as keyof typeof voteIcons];
                if (!voteType || count === 0) return null;
                return (
                  <div key={type} className="flex items-center space-x-1">
                    <voteType.icon className={`h-4 w-4 ${voteType.color}`} />
                    <span className="text-sm font-medium">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* All Destinations */}
        <div className="space-y-4">
          <h4 className="font-semibold text-gray-900">All Destinations</h4>
          {sortedDestinations.map((destination, index) => (
            <div
              key={destination.cityId}
              className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-gray-500">
                    #{index + 1}
                  </span>
                  <h5 className="font-semibold text-gray-900">
                    {destination.cityName}
                  </h5>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant="outline" className="text-xs">
                    {destination.totalVotes} votes
                  </Badge>
                  <Badge variant="secondary" className="text-xs">
                    {destination.averagePriority.toFixed(1)}/10
                  </Badge>
                </div>
              </div>

              {/* Vote Breakdown */}
              <div className="space-y-2">
                {Object.entries(destination.voteBreakdown).map(([type, count]) => {
                  const voteType = voteIcons[type as keyof typeof voteIcons];
                  if (!voteType || count === 0) return null;
                  
                  const percentage = (count / destination.totalVotes) * 100;
                  
                  return (
                    <div key={type} className="flex items-center space-x-3">
                      <div className="flex items-center space-x-1 w-20">
                        <voteType.icon className={`h-3 w-3 ${voteType.color}`} />
                        <span className="text-xs font-medium">{voteType.label}</span>
                      </div>
                      <div className="flex-1">
                        <Progress value={percentage} className="h-2" />
                      </div>
                      <div className="text-xs text-gray-500 w-12 text-right">
                        {count} ({percentage.toFixed(0)}%)
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Participation Stats */}
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">
                Participation Rate
              </p>
              <p className="text-xs text-gray-500">
                {votingSummary.participantCount} members have voted
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-gray-900">
                {votingSummary.totalVotes} total votes
              </p>
              <p className="text-xs text-gray-500">
                {(votingSummary.totalVotes / votingSummary.participantCount).toFixed(1)} avg per person
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}