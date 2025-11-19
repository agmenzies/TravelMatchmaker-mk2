import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sparkles, TrendingUp, Users, Star, MapPin } from 'lucide-react';
import { queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface RecommendationResult {
  destinationName: string;
  score: number;
  reasoning: string;
  highlights: string[];
  matchedPreferences: string[];
  suggestedActivities: string[];
  budgetFit: 'excellent' | 'good' | 'fair' | 'poor';
  bestForUsers: string[];
}

interface AIRecommendationsProps {
  shareCode: string;
  userPreferences?: any[];
}

export default function AIRecommendations({ shareCode, userPreferences = [] }: AIRecommendationsProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const { data: recommendations, isLoading } = useQuery({
    queryKey: [`/api/recommendations/${shareCode}`],
    retry: false,
  });

  const generateRecommendations = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/recommendations/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          shareCode,
          userPreferences,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to generate recommendations');
      }

      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/recommendations/${shareCode}`] });
      toast({
        title: "AI Recommendations Generated",
        description: `ChatGPT analyzed your destinations and generated ${data.recommendations.length} personalized recommendations.`,
      });
    },
    onError: (error) => {
      console.error('Generate recommendations error:', error);
      toast({
        title: "Error",
        description: "Failed to generate AI recommendations. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleGenerateRecommendations = async () => {
    setIsGenerating(true);
    try {
      await generateRecommendations.mutateAsync();
    } finally {
      setIsGenerating(false);
    }
  };

  const getBudgetFitColor = (budgetFit: string) => {
    switch (budgetFit) {
      case 'excellent': return 'bg-green-100 text-green-800 border-green-300';
      case 'good': return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'fair': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'poor': return 'bg-red-100 text-red-800 border-red-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-green-600';
    if (score >= 6) return 'text-blue-600';
    if (score >= 4) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-500" />
            AI Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 rounded w-2/3"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const hasRecommendations = recommendations?.recommendations && recommendations.recommendations.length > 0;

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-purple-500" />
          AI Recommendations
          <Badge variant="secondary" className="ml-2">
            Powered by ChatGPT
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!hasRecommendations ? (
          <div className="text-center py-8">
            <Sparkles className="h-16 w-16 text-purple-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">
              Get AI-Powered Destination Recommendations
            </h3>
            <p className="text-gray-500 mb-6">
              Let ChatGPT analyze your travel destinations and provide personalized recommendations 
              based on your group's preferences and voting patterns.
            </p>
            <Button 
              onClick={handleGenerateRecommendations}
              disabled={isGenerating}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {isGenerating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Analyzing with ChatGPT...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate AI Recommendations
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-600">
                ChatGPT analyzed your destinations and generated {recommendations.recommendations.length} personalized recommendations.
              </p>
              <Button
                onClick={handleGenerateRecommendations}
                disabled={isGenerating}
                variant="outline"
                size="sm"
              >
                {isGenerating ? (
                  <>
                    <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-gray-600 mr-2"></div>
                    Updating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3 w-3 mr-2" />
                    Refresh
                  </>
                )}
              </Button>
            </div>

            <div className="grid gap-4">
              {recommendations.recommendations
                .sort((a: RecommendationResult, b: RecommendationResult) => b.score - a.score)
                .map((rec: RecommendationResult, index: number) => (
                <Card key={index} className="border-l-4 border-l-purple-400">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-5 w-5 text-purple-500" />
                        <h4 className="font-semibold text-lg">{rec.destinationName}</h4>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className={`flex items-center gap-1 ${getScoreColor(rec.score)}`}>
                          <Star className="h-4 w-4" />
                          <span className="font-medium">{rec.score}/10</span>
                        </div>
                        <Badge className={getBudgetFitColor(rec.budgetFit)}>
                          {rec.budgetFit} budget fit
                        </Badge>
                      </div>
                    </div>

                    <p className="text-gray-700 mb-4">{rec.reasoning}</p>

                    {rec.highlights.length > 0 && (
                      <div className="mb-3">
                        <h5 className="font-medium text-sm text-gray-600 mb-2">Key Highlights:</h5>
                        <div className="flex flex-wrap gap-1">
                          {rec.highlights.map((highlight, i) => (
                            <Badge key={i} variant="outline" className="text-xs">
                              {highlight}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {rec.suggestedActivities.length > 0 && (
                      <div className="mb-3">
                        <h5 className="font-medium text-sm text-gray-600 mb-2">Suggested Activities:</h5>
                        <div className="flex flex-wrap gap-1">
                          {rec.suggestedActivities.map((activity, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {activity}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {rec.matchedPreferences.length > 0 && (
                      <div className="mb-3">
                        <h5 className="font-medium text-sm text-gray-600 mb-2">Matches Your Preferences:</h5>
                        <div className="flex flex-wrap gap-1">
                          {rec.matchedPreferences.map((pref, i) => (
                            <Badge key={i} className="bg-green-100 text-green-800 border-green-300 text-xs">
                              {pref}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {rec.bestForUsers.length > 0 && (
                      <div className="pt-2 border-t">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Users className="h-4 w-4" />
                          <span>Best for: {rec.bestForUsers.join(', ')}</span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}