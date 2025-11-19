export interface DestinationVote {
  id: number;
  userId: string;
  userName: string;
  destinationId: number;
  voteType: 'love' | 'like' | 'maybe' | 'dislike';
  priority: number;
  comment?: string;
  votedAt: Date;
}

export interface VoteSummary {
  destinationId: number;
  destinationName: string;
  love: number;
  like: number;
  maybe: number;
  dislike: number;
  totalVotes: number;
  averagePriority: number;
}