import OpenAI from "openai";
import type { CollaborativeTravelPlan, DestinationVote } from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

export interface UserPreference {
  userId: string;
  preferences: string;
  interests: string[];
  budgetRange?: string;
  travelStyle?: string;
  activities?: string[];
}

export interface RecommendationResult {
  destinationName: string;
  score: number;
  reasoning: string;
  highlights: string[];
  matchedPreferences: string[];
  suggestedActivities: string[];
  budgetFit: 'excellent' | 'good' | 'fair' | 'poor';
  bestForUsers: string[];
}

export interface RecommendationRequest {
  destinations: Array<{
    name: string;
    country: string;
    description?: string;
    flightInfo: any;
    hotelInfo?: any;
    averagePrice?: number;
    currency?: string;
  }>;
  userPreferences: UserPreference[];
  tripContext: {
    duration?: string;
    groupSize: number;
    travelDates?: string;
    tripPurpose?: string;
  };
}

export class OpenAIRecommendationService {
  
  async generateRecommendations(request: RecommendationRequest): Promise<RecommendationResult[]> {
    try {
      const prompt = this.buildRecommendationPrompt(request);
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert travel advisor with deep knowledge of global destinations, travel preferences, and group dynamics. Analyze the provided destinations and user preferences to provide intelligent, personalized travel recommendations. Focus on matching destinations to user interests, budget constraints, and travel styles. Provide detailed reasoning for each recommendation."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 3000
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      return this.parseRecommendations(result);
      
    } catch (error) {
      console.error('OpenAI recommendation error:', error);
      throw new Error(`Failed to generate recommendations: ${error.message}`);
    }
  }

  private buildRecommendationPrompt(request: RecommendationRequest): string {
    const destinationsText = request.destinations.map(dest => 
      `${dest.name}, ${dest.country} - Average price: ${dest.averagePrice || 'N/A'} ${dest.currency || ''}`
    ).join('\n');

    const preferencesText = request.userPreferences.map(pref => 
      `User interests: ${pref.interests.join(', ')} | Activities: ${pref.activities?.join(', ') || 'None specified'} | Budget: ${pref.budgetRange || 'Not specified'} | Travel style: ${pref.travelStyle || 'Not specified'} | Additional preferences: ${pref.preferences}`
    ).join('\n');

    return `
Analyze these destinations and provide personalized recommendations:

DESTINATIONS:
${destinationsText}

USER PREFERENCES:
${preferencesText}

TRIP CONTEXT:
- Group size: ${request.tripContext.groupSize}
- Duration: ${request.tripContext.duration || 'Not specified'}
- Travel dates: ${request.tripContext.travelDates || 'Not specified'}
- Trip purpose: ${request.tripContext.tripPurpose || 'Leisure'}

Please provide recommendations in JSON format with this structure:
{
  "recommendations": [
    {
      "destinationName": "string",
      "score": number (1-10),
      "reasoning": "detailed explanation of why this destination fits",
      "highlights": ["key attraction 1", "key attraction 2", "key attraction 3"],
      "matchedPreferences": ["preference 1", "preference 2"],
      "suggestedActivities": ["activity 1", "activity 2", "activity 3"],
      "budgetFit": "excellent|good|fair|poor",
      "bestForUsers": ["description of which users this suits best"]
    }
  ]
}

Focus on:
1. Matching destinations to specific user interests and activities
2. Considering budget constraints and value for money
3. Evaluating group compatibility
4. Suggesting specific activities and attractions
5. Highlighting unique selling points of each destination
6. Providing actionable travel advice

Rank destinations by overall fit score (1-10) and provide detailed reasoning for each recommendation.
`;
  }

  private parseRecommendations(result: any): RecommendationResult[] {
    if (!result.recommendations || !Array.isArray(result.recommendations)) {
      throw new Error('Invalid recommendation format from OpenAI');
    }

    return result.recommendations.map((rec: any) => ({
      destinationName: rec.destinationName || '',
      score: Math.min(10, Math.max(1, rec.score || 5)),
      reasoning: rec.reasoning || '',
      highlights: rec.highlights || [],
      matchedPreferences: rec.matchedPreferences || [],
      suggestedActivities: rec.suggestedActivities || [],
      budgetFit: rec.budgetFit || 'fair',
      bestForUsers: rec.bestForUsers || []
    }));
  }

  async analyzeGroupPreferences(votes: DestinationVote[], userPreferences: UserPreference[]): Promise<{
    groupConsensus: string;
    conflictingPreferences: string[];
    recommendedCompromises: string[];
  }> {
    try {
      const votesText = votes.map(vote => 
        `${vote.destinationName}: ${vote.voteType} (priority: ${vote.priority}) - Comment: ${vote.comment || 'No comment'}`
      ).join('\n');

      const preferencesText = userPreferences.map(pref => 
        `Interests: ${pref.interests.join(', ')} | Style: ${pref.travelStyle || 'Not specified'}`
      ).join('\n');

      const prompt = `
Analyze this group's voting patterns and preferences to identify consensus and conflicts:

VOTES:
${votesText}

USER PREFERENCES:
${preferencesText}

Provide analysis in JSON format:
{
  "groupConsensus": "description of what the group generally agrees on",
  "conflictingPreferences": ["conflict 1", "conflict 2"],
  "recommendedCompromises": ["compromise suggestion 1", "compromise suggestion 2"]
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a group travel mediator who helps identify consensus and resolve conflicts in group travel decisions."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.6,
        max_tokens: 1000
      });

      return JSON.parse(response.choices[0].message.content || '{}');
      
    } catch (error) {
      console.error('Group analysis error:', error);
      throw new Error(`Failed to analyze group preferences: ${error.message}`);
    }
  }
}

export const recommendationService = new OpenAIRecommendationService();