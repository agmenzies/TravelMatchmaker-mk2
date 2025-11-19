import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Tag, Users, MapPin } from "lucide-react";

interface TripTaggerProps {
  destinationName: string;
  cityId?: number;
  tripId?: string;
}

export function TripTagger({ destinationName, cityId, tripId }: TripTaggerProps) {
  const [open, setOpen] = useState(false);
  const [tagType, setTagType] = useState<'personal' | 'friend_location' | 'friend_trip'>('personal');
  const [taggedBy, setTaggedBy] = useState('');
  const [targetPerson, setTargetPerson] = useState('');
  const [description, setDescription] = useState('');
  const [isBooked, setIsBooked] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createTripTag = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("/api/trip-tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({
        title: "Trip Tagged Successfully",
        description: "Your trip tag has been created.",
      });
      setOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["/api/trip-tags"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create trip tag. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setTagType('personal');
    setTaggedBy('');
    setTargetPerson('');
    setDescription('');
    setIsBooked(false);
  };

  const handleSubmit = () => {
    if (!taggedBy) {
      toast({
        title: "Error",
        description: "Please enter your name.",
        variant: "destructive",
      });
      return;
    }

    if ((tagType === 'friend_location' || tagType === 'friend_trip') && !targetPerson) {
      toast({
        title: "Error",
        description: "Please enter your friend's name.",
        variant: "destructive",
      });
      return;
    }

    const data = {
      tripId: tripId || `trip-${Date.now()}`,
      tagType,
      taggedBy,
      targetPerson: targetPerson || undefined,
      cityId,
      destinationName,
      description: description || undefined,
      isBooked,
      bookedAt: isBooked ? new Date().toISOString() : undefined,
    };

    createTripTag.mutate(data);
  };

  const getTagTypeIcon = () => {
    switch (tagType) {
      case 'personal':
        return <Tag className="h-4 w-4" />;
      case 'friend_location':
        return <MapPin className="h-4 w-4" />;
      case 'friend_trip':
        return <Users className="h-4 w-4" />;
      default:
        return <Tag className="h-4 w-4" />;
    }
  };

  const getTagTypeLabel = () => {
    switch (tagType) {
      case 'personal':
        return 'My Trip';
      case 'friend_location':
        return "Friend's Location";
      case 'friend_trip':
        return "Friend's Trip";
      default:
        return 'My Trip';
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Tag className="h-4 w-4 mr-2" />
          Tag Trip
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Tag Trip - {destinationName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="taggedBy">Your Name</Label>
            <Input
              id="taggedBy"
              value={taggedBy}
              onChange={(e) => setTaggedBy(e.target.value)}
              placeholder="Enter your name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="tagType">Tag Type</Label>
            <Select value={tagType} onValueChange={(value: any) => setTagType(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select tag type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="personal">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    My Trip
                  </div>
                </SelectItem>
                <SelectItem value="friend_location">
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Friend's Location
                  </div>
                </SelectItem>
                <SelectItem value="friend_trip">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Friend's Trip
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(tagType === 'friend_location' || tagType === 'friend_trip') && (
            <div className="space-y-2">
              <Label htmlFor="targetPerson">Friend's Name</Label>
              <Input
                id="targetPerson"
                value={targetPerson}
                onChange={(e) => setTargetPerson(e.target.value)}
                placeholder="Enter your friend's name"
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add notes about this trip..."
              rows={3}
            />
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="isBooked"
              checked={isBooked}
              onCheckedChange={(checked) => setIsBooked(checked as boolean)}
            />
            <Label htmlFor="isBooked">Mark as booked</Label>
          </div>

          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createTripTag.isPending}>
              {createTripTag.isPending ? "Creating..." : "Create Tag"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}