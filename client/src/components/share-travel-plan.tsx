import { useState } from "react";
import { Share2, Copy, Facebook, Twitter, MessageCircle, Link, Mail, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { SearchResponse } from "@shared/schema";

interface ShareTravelPlanProps {
  searchData: {
    departureCities: string[];
    departureDate: string;
    returnDate?: string;
    hotelBrands: string[];
  };
  results: SearchResponse;
  className?: string;
}

export function ShareTravelPlan({ searchData, results, className }: ShareTravelPlanProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [createdBy, setCreatedBy] = useState("");
  const [shareCode, setShareCode] = useState("");
  const [shareUrl, setShareUrl] = useState("");
  const { toast } = useToast();

  const shareMutation = useMutation({
    mutationFn: async (shareData: {
      title: string;
      description?: string;
      searchData: any;
      results: any;
      createdBy?: string;
    }) => {
      const response = await apiRequest("POST", "/api/share", shareData);
      return response.json();
    },
    onSuccess: (data) => {
      setShareCode(data.shareCode);
      const url = `${window.location.origin}/shared/${data.shareCode}`;
      setShareUrl(url);
      toast({
        title: "Travel plan shared!",
        description: "Your travel plan has been shared successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error sharing plan",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleShare = () => {
    if (!title.trim()) return;

    shareMutation.mutate({
      title: title.trim(),
      description: description.trim() || undefined,
      searchData,
      results,
      createdBy: createdBy.trim() || undefined,
    });
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied!",
        description: "Share link copied to clipboard",
      });
    } catch (err) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const shareToSocial = (platform: string) => {
    const text = `Check out this travel plan: ${title}`;
    const url = shareUrl;
    
    switch (platform) {
      case "facebook":
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`, "_blank");
        break;
      case "twitter":
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank");
        break;
      case "whatsapp":
        window.open(`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`, "_blank");
        break;
      case "sms":
        window.open(`sms:?body=${encodeURIComponent(text + "\n\n" + url)}`, "_blank");
        break;
      case "email":
        const subject = encodeURIComponent(`Travel Plan: ${title}`);
        const body = encodeURIComponent(`Hi!\n\n${text}\n\nView the plan here: ${url}\n\nThanks!`);
        window.open(`mailto:?subject=${subject}&body=${body}`, "_blank");
        break;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className={className}>
          <Share2 className="h-4 w-4 mr-2" />
          Share Travel Plan
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Travel Plan</DialogTitle>
          <DialogDescription>
            Share your travel search with friends to get their input
          </DialogDescription>
        </DialogHeader>
        
        {!shareCode ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="title" className="text-sm font-medium">
                Plan Title *
              </label>
              <Input
                id="title"
                placeholder="e.g., Europe Trip 2024"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <label htmlFor="description" className="text-sm font-medium">
                Description (optional)
              </label>
              <Textarea
                id="description"
                placeholder="Tell your friends about your travel plans..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />
            </div>
            
            <div className="space-y-2">
              <label htmlFor="createdBy" className="text-sm font-medium">
                Your Name (optional)
              </label>
              <Input
                id="createdBy"
                placeholder="Your name"
                value={createdBy}
                onChange={(e) => setCreatedBy(e.target.value)}
              />
            </div>
            
            <Button
              onClick={handleShare}
              disabled={!title.trim() || shareMutation.isPending}
              className="w-full"
            >
              {shareMutation.isPending ? "Creating..." : "Create Share Link"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Plan Created!</CardTitle>
                <CardDescription>
                  Share this link with your friends
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2">
                  <Input
                    value={shareUrl}
                    readOnly
                    className="flex-1"
                  />
                  <Button
                    onClick={() => copyToClipboard(shareUrl)}
                    variant="outline"
                    size="sm"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    onClick={() => shareToSocial("whatsapp")}
                    variant="outline"
                    size="sm"
                    className="bg-green-50 border-green-300 text-green-700 hover:bg-green-100"
                  >
                    <MessageCircle className="h-4 w-4 mr-2" />
                    WhatsApp
                  </Button>
                  <Button
                    onClick={() => shareToSocial("sms")}
                    variant="outline"
                    size="sm"
                    className="bg-purple-50 border-purple-300 text-purple-700 hover:bg-purple-100"
                  >
                    <Smartphone className="h-4 w-4 mr-2" />
                    SMS
                  </Button>
                  <Button
                    onClick={() => shareToSocial("email")}
                    variant="outline"
                    size="sm"
                    className="bg-blue-50 border-blue-300 text-blue-700 hover:bg-blue-100"
                  >
                    <Mail className="h-4 w-4 mr-2" />
                    Email
                  </Button>
                  <Button
                    onClick={() => shareToSocial("facebook")}
                    variant="outline"
                    size="sm"
                    className="bg-blue-50 border-blue-300 text-blue-700 hover:bg-blue-100"
                  >
                    <Facebook className="h-4 w-4 mr-2" />
                    Facebook
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}