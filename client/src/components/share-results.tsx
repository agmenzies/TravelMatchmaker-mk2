import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { CreatorVoting } from "./creator-voting";
import { 
  Share2, 
  Link, 
  Copy, 
  Check, 
  Users, 
  MessageSquare,
  Clock,
  ExternalLink,
  Vote,
  LogIn,
  AlertCircle
} from "lucide-react";

interface ShareResultsProps {
  searchData: any;
  searchResults: any;
  onShareComplete?: (shareCode: string) => void;
}

export function ShareResults({ searchData, searchResults, onShareComplete }: ShareResultsProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [shareCode, setShareCode] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showVoting, setShowVoting] = useState(false);
  const [creatorVotes, setCreatorVotes] = useState<{ [key: number]: boolean }>({});
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading } = useAuth();

  const shareResultsMutation = useMutation({
    mutationFn: async (shareData: any) => {
      return await apiRequest('POST', '/api/share', shareData);
    },
    onSuccess: (data: any) => {
      setShareCode(data.shareCode);
      setIsShared(true);
      setIsExpanded(true);
      toast({
        title: "Results shared successfully!",
        description: "Your travel results have been shared and will be stored for 7 days.",
      });
      if (onShareComplete) {
        onShareComplete(data.shareCode);
      }
    },
    onError: (error: any) => {
      console.error('Share mutation error:', error);
      
      // Handle authentication errors specifically
      if (error.message?.includes('401') || error.message?.includes('Authentication required')) {
        toast({
          title: "Please sign in to share trips 🔐",
          description: "You need to be signed in to create collaborative trip plans with friends.",
          action: (
            <Button 
              size="sm" 
              onClick={() => window.location.href = "/api/auth/providers"}
              className="bg-blue-600 hover:bg-blue-700"
            >
              Sign In
            </Button>
          )
        });
      } else {
        toast({
          title: "Error sharing results",
          description: "Failed to share results. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  const handleShare = () => {
    // Check authentication first with friendly nudge
    if (!isAuthenticated) {
      if (isLoading) return; // Wait for auth check to complete
      
      toast({
        title: "Sign in to share your trip! 🚀",
        description: "Create an account to share results with friends and start collaborative planning together.",
        action: (
          <Button 
            size="sm" 
            onClick={() => window.location.href = "/api/login"}
            className="bg-blue-600 hover:bg-blue-700"
          >
            Sign In
          </Button>
        )
      });
      return;
    }

    if (!title.trim()) {
      toast({
        title: "Title required",
        description: "Please enter a title for your shared results.",
        variant: "destructive",
      });
      return;
    }

    shareResultsMutation.mutate({
      title: title.trim(),
      description: description.trim(),
      searchData,
      searchResults,
      createdBy: user?.name || "Trip Organizer",
      creatorVotes: creatorVotes, // Include creator votes when sharing
    });
  };

  const copyToClipboard = async () => {
    const shareUrl = `${window.location.origin}/shared-results/${shareCode}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "Share link has been copied to your clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Failed to copy link. Please copy it manually.",
        variant: "destructive",
      });
    }
  };

  const openInNewTab = () => {
    const shareUrl = `${window.location.origin}/shared-results/${shareCode}`;
    window.open(shareUrl, '_blank');
  };

  if (isShared) {
    const shareUrl = `${window.location.origin}/shared-results/${shareCode}`;
    
    return (
      <Card className="bg-white/90 backdrop-blur-sm border-green-200">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-blue-800">
            <Share2 className="h-5 w-5" />
            Results Shared Successfully
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-white/60 p-4 rounded-lg border border-blue-200">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Link className="h-4 w-4 text-blue-600" />
                <span className="font-medium text-blue-800">{title}</span>
              </div>
              <Badge variant="outline" className="text-xs bg-white/80">
                Share Code: {shareCode}
              </Badge>
            </div>
            
            <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
              <Clock className="h-3 w-3" />
              <span>Valid for 7 days • Updated on each visit</span>
            </div>
            
            <div className="flex items-center gap-2 p-2 bg-gray-50 rounded border text-sm font-mono">
              <code className="flex-1 truncate">{shareUrl}</code>
              <Button
                size="sm"
                variant="outline"
                onClick={copyToClipboard}
                className="shrink-0"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-green-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={openInNewTab}
                className="shrink-0"
              >
                <ExternalLink className="h-3 w-3" />
              </Button>
            </div>
          </div>
          
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2 flex items-center space-x-2">
              <Users className="w-4 h-4" />
              <span>What friends can do with this link:</span>
            </h4>
            <ul className="space-y-2 text-sm text-blue-800 dark:text-blue-200">
              <li className="flex items-center space-x-2">
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
                <span>Vote on destinations with thumbs up/down</span>
              </li>
              <li className="flex items-center space-x-2">
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
                <span>Add comments and preferences for each destination</span>
              </li>
              <li className="flex items-center space-x-2">
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
                <span>Log their booking details and confirmation status</span>
              </li>
              <li className="flex items-center space-x-2">
                <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
                <span>See group consensus and voting results</span>
              </li>
            </ul>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2 text-green-700">
              <Users className="h-4 w-4" />
              <span>Unlimited participants</span>
            </div>
            <div className="flex items-center gap-2 text-blue-700">
              <MessageSquare className="h-4 w-4" />
              <span>Real-time voting updates</span>
            </div>
            <div className="flex items-center gap-2 text-purple-700">
              <Clock className="h-4 w-4" />
              <span>7-day storage with visit refresh</span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Show friendly sign-in nudge if not authenticated
  if (!isLoading && !isAuthenticated) {
    return (
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-blue-600 via-purple-600 to-pink-500 p-1 shadow-lg">
        <div className="rounded-lg bg-white p-6">
          <div className="flex items-center gap-4">
            <div className="flex-shrink-0">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100">
                <Share2 className="h-6 w-6 text-blue-600" />
              </div>
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-gray-900">
                Share Your Trip Results
              </h3>
              <p className="text-sm text-gray-600 mt-1">
                Create collaborative trips where friends can vote on destinations, add comments, and track bookings together.
              </p>
            </div>
          </div>
          
          <div className="mt-4 rounded-lg bg-blue-50 p-4 border border-blue-200">
            <div className="flex items-start gap-3">
              <LogIn className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <h4 className="font-medium text-blue-900">Sign in required for collaborative features</h4>
                <p className="text-sm text-blue-700 mt-1">
                  As the trip organizer, you'll be able to:
                </p>
                <ul className="text-sm text-blue-700 mt-2 space-y-1">
                  <li>• Share trip links with unlimited friends</li>
                  <li>• Manage voting and close polls when ready</li>
                  <li>• Lock in destinations and redirect to booking pages</li>
                  <li>• Track who's booked their flights</li>
                </ul>
              </div>
            </div>
          </div>
          
          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-gray-500">
              Free • Takes 10 seconds • Works with any Google account
            </div>
            <Button 
              onClick={() => window.location.href = "/api/login"}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <LogIn className="h-4 w-4 mr-2" />
              Sign In to Share Trip
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!isExpanded ? (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-white/90 mb-4">
                Share these results with friends so they can vote on destinations and help plan your trip together.
              </p>
              <Button 
                onClick={() => setIsExpanded(true)}
                className="bg-white/20 hover:bg-white/30 text-white border-white/30"
              >
                <Share2 className="h-4 w-4 mr-2" />
                Share Results
              </Button>
            </div>
            
            <div className="bg-white/20 border border-white/30 rounded-lg p-4">
              <h4 className="font-medium text-white mb-2 flex items-center space-x-2">
                <Users className="w-4 h-4" />
                <span>When you share these results:</span>
              </h4>
              <ul className="space-y-1 text-sm text-white/90">
                <li className="flex items-center space-x-2">
                  <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                  <span>Friends can vote thumbs up/down on each destination</span>
                </li>
                <li className="flex items-center space-x-2">
                  <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                  <span>Comments and preferences are collected from everyone</span>
                </li>
                <li className="flex items-center space-x-2">
                  <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                  <span>Group members can log their booking status and details</span>
                </li>
                <li className="flex items-center space-x-2">
                  <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                  <span>Voting results help you see group consensus</span>
                </li>
                <li className="flex items-center space-x-2">
                  <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                  <span>Link expires after 7 days for privacy</span>
                </li>
              </ul>
            </div>
          </div>
        ) : (
          <>
            {/* Tab Navigation */}
            <div className="flex space-x-1 mb-4 bg-white/20 p-1 rounded-lg">
              <Button
                variant={showVoting ? "outline" : "default"}
                onClick={() => setShowVoting(false)}
                className="flex-1 bg-white/20 hover:bg-white/30 text-white border-white/30"
              >
                <Share2 className="h-4 w-4 mr-2" />
                Share Details
              </Button>
              <Button
                variant={showVoting ? "default" : "outline"}
                onClick={() => setShowVoting(true)}
                className="flex-1 bg-white/20 hover:bg-white/30 text-white border-white/30"
              >
                <Vote className="h-4 w-4 mr-2" />
                Vote First
              </Button>
            </div>

            {!showVoting ? (
              <>
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="share-title" className="text-white font-medium">Title for shared results *</Label>
                    <Input
                      id="share-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Weekend Getaway Options - July 2025"
                      className="mt-1 bg-white/20 border-white/30 text-white placeholder:text-white/70"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="share-description" className="text-white font-medium">Description (optional)</Label>
                    <Textarea
                      id="share-description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add any additional context for your friends..."
                      className="mt-1 bg-white/20 border-white/30 text-white placeholder:text-white/70"
                      rows={3}
                    />
                  </div>
                </div>
                
                <div className="bg-white/20 border border-white/30 p-4 rounded-lg">
                  <h4 className="font-medium text-white mb-2">What friends can do:</h4>
                  <ul className="text-sm text-white/90 space-y-1">
                    <li>• Vote on destinations with thumbs up/down</li>
                    <li>• Add their name and comments to votes</li>
                    <li>• View results sorted by popularity</li>
                    <li>• Access results for 7 days (refreshed on each visit)</li>
                  </ul>
                </div>
                
                <div className="flex gap-2">
                  <Button
                    onClick={handleShare}
                    disabled={shareResultsMutation.isPending}
                    className="flex-1 bg-white/20 hover:bg-white/30 text-white border-white/30"
                  >
                    {shareResultsMutation.isPending ? (
                      "Creating share link..."
                    ) : (
                      <>
                        <Share2 className="h-4 w-4 mr-2" />
                        Create Share Link
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setIsExpanded(false)}
                    disabled={shareResultsMutation.isPending}
                    className="bg-white/10 hover:bg-white/20 text-white border-white/30"
                  >
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <div className="bg-white/10 p-4 rounded-lg">
                <CreatorVoting 
                  destinations={searchResults?.destinations || []}
                  onVotesChanged={setCreatorVotes}
                  initialVotes={creatorVotes}
                />
              </div>
            )}
          </>
        )}
    </div>
  );
}