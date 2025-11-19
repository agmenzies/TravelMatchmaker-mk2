import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { 
  Share2, 
  Link, 
  Copy, 
  Check, 
  Users, 
  MessageSquare,
  Clock,
  ExternalLink,
  ThumbsUp,
  ThumbsDown,
  MapPin,
  Calendar,
  User
} from "lucide-react";

interface StageSpecificSharingProps {
  stage: 'destination-voting' | 'travel-commitments';
  searchData: any;
  searchResults: any;
  selectedDestination?: any;
  onShareComplete?: (shareCode: string) => void;
}

export function StageSpecificSharing({ 
  stage, 
  searchData, 
  searchResults, 
  selectedDestination,
  onShareComplete 
}: StageSpecificSharingProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [shareCode, setShareCode] = useState("");
  const [isShared, setIsShared] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  
  const { toast } = useToast();

  const shareResultsMutation = useMutation({
    mutationFn: async (shareData: any) => {
      const endpoint = stage === 'destination-voting' ? '/api/share' : '/api/share/travel-commitments';
      return await apiRequest('POST', endpoint, shareData);
    },
    onSuccess: (data: any) => {
      setShareCode(data.shareCode);
      setIsShared(true);
      setIsExpanded(true);
      
      const stageMessage = stage === 'destination-voting' 
        ? "Your destination options have been shared for group voting!"
        : "Your travel commitment tracking has been shared with the group!";
      
      toast({
        title: "Results shared successfully!",
        description: stageMessage,
      });
      
      if (onShareComplete) {
        onShareComplete(data.shareCode);
      }
    },
    onError: (error) => {
      console.error('Share error:', error);
      toast({
        title: "Error sharing results",
        description: "Failed to share results. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleShare = () => {
    if (!title.trim()) {
      toast({
        title: "Title required",
        description: "Please enter a title for your shared results.",
        variant: "destructive",
      });
      return;
    }

    const shareData = {
      title: title.trim(),
      description: description.trim(),
      searchData,
      searchResults,
      stage,
      selectedDestination,
      storageDuration: 7, // 7 days as per requirement
      initiatorName: "Trip Organizer", // TODO: Replace with actual user
      initiatorEmail: null,
    };

    shareResultsMutation.mutate(shareData);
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

  const getStageContent = () => {
    if (stage === 'destination-voting') {
      return {
        title: "Share for Group Voting",
        description: "Let friends vote on destinations with real-time collaboration",
        features: [
          "Vote on destinations with thumbs up/down",
          "Add comments and preferences for each destination",
          "See group consensus and voting results",
          "Real-time voting updates for all participants"
        ],
        icon: <ThumbsUp className="w-4 h-4" />
      };
    } else {
      return {
        title: "Share Travel Commitments",
        description: "Track everyone's booking status and travel confirmations",
        features: [
          "Log booking confirmations and travel details",
          "Track who has committed to the trip",
          "Monitor group's travel booking progress",
          "Share booking information with the group"
        ],
        icon: <Calendar className="w-4 h-4" />
      };
    }
  };

  const stageContent = getStageContent();

  if (isShared) {
    const shareUrl = `${window.location.origin}/shared-results/${shareCode}`;
    
    return (
      <Card className="bg-white/90 backdrop-blur-sm border-green-200">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-blue-800">
            <Share2 className="h-5 w-5" />
            {stageContent.title} - Success!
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
                {stage === 'destination-voting' ? 'Stage 3' : 'Stage 4'}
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
              {stageContent.icon}
              <span>What group members can do:</span>
            </h4>
            <ul className="space-y-2 text-sm text-blue-800 dark:text-blue-200">
              {stageContent.features.map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2 text-green-700">
              <Users className="h-4 w-4" />
              <span>Unlimited participants</span>
            </div>
            <div className="flex items-center gap-2 text-blue-700">
              <MessageSquare className="h-4 w-4" />
              <span>Real-time updates</span>
            </div>
            <div className="flex items-center gap-2 text-purple-700">
              <Clock className="h-4 w-4" />
              <span>7-day storage</span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {!isExpanded ? (
        <div className="space-y-4">
          <div className="text-center">
            <p className="text-gray-800 mb-4">
              {stageContent.description}
            </p>
            <Button 
              onClick={() => setIsExpanded(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {stageContent.icon}
              <span className="ml-2">{stageContent.title}</span>
            </Button>
          </div>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-medium text-blue-900 mb-2 flex items-center space-x-2">
              <Users className="w-4 h-4" />
              <span>When you share:</span>
            </h4>
            <ul className="space-y-1 text-sm text-blue-800">
              {stageContent.features.map((feature, index) => (
                <li key={index} className="flex items-center space-x-2">
                  <div className="w-1.5 h-1.5 bg-blue-600 rounded-full"></div>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <>
          <div className="space-y-3">
            <div>
              <Label htmlFor="share-title" className="text-gray-800 font-medium">
                Title for {stage === 'destination-voting' ? 'voting session' : 'travel commitment tracking'} *
              </Label>
              <Input
                id="share-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={stage === 'destination-voting' ? "e.g., Vote on Weekend Destinations - July 2025" : "e.g., Book Your Weekend Trip - July 2025"}
                className="mt-1"
              />
            </div>
            
            <div>
              <Label htmlFor="share-description" className="text-gray-800 font-medium">Description (optional)</Label>
              <Textarea
                id="share-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add any additional context for your group..."
                className="mt-1"
                rows={3}
              />
            </div>
          </div>
          
          <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">Group members can:</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              {stageContent.features.map((feature, index) => (
                <li key={index}>• {feature}</li>
              ))}
            </ul>
          </div>
          
          <div className="flex gap-2">
            <Button
              onClick={handleShare}
              disabled={shareResultsMutation.isPending}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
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
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-300"
            >
              Cancel
            </Button>
          </div>
        </>
      )}
    </div>
  );
}