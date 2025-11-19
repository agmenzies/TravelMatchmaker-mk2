import { useState } from "react";
import { Plus, Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { CityTag } from "@shared/schema";

interface CityTaggerProps {
  cityId: number;
  cityName: string;
}

export function CityTagger({ cityId, cityName }: CityTaggerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [personName, setPersonName] = useState("");
  const [taggedBy, setTaggedBy] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: tags = [], isLoading } = useQuery({
    queryKey: ["/api/cities", cityId, "tags"],
    queryFn: async () => {
      const response = await fetch(`/api/cities/${cityId}/tags`);
      if (!response.ok) throw new Error('Failed to fetch tags');
      return response.json();
    },
  });

  const addTagMutation = useMutation({
    mutationFn: async (tagData: { personName: string; taggedBy?: string }) => {
      const response = await fetch(`/api/cities/${cityId}/tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tagData),
      });
      if (!response.ok) throw new Error('Failed to add tag');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cities", cityId, "tags"] });
      setPersonName("");
      setTaggedBy("");
      setIsAdding(false);
      toast({
        title: "Tag added",
        description: `Tagged ${cityName} with ${personName}`,
      });
    },
    onError: (error) => {
      toast({
        title: "Error adding tag",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleAddTag = () => {
    if (!personName.trim()) return;
    
    addTagMutation.mutate({
      personName: personName.trim(),
      taggedBy: taggedBy.trim() || undefined,
    });
  };

  const handleCancel = () => {
    setPersonName("");
    setTaggedBy("");
    setIsAdding(false);
  };

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5" />
            People Tags
          </CardTitle>
          <CardDescription>Loading tags...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tag className="h-5 w-5" />
          People Tags for {cityName}
        </CardTitle>
        <CardDescription>
          Tag people who might be interested in this destination
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Existing tags */}
        {Array.isArray(tags) && tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tags.map((tag: CityTag) => (
              <Badge
                key={tag.id}
                variant="secondary"
                className="flex items-center gap-1"
              >
                <Tag className="h-3 w-3" />
                {tag.personName}
                {tag.taggedBy && (
                  <span className="text-xs opacity-70">by {tag.taggedBy}</span>
                )}
              </Badge>
            ))}
          </div>
        )}

        {/* Add new tag */}
        {!isAdding ? (
          <Button
            onClick={() => setIsAdding(true)}
            variant="outline"
            className="w-full"
          >
            <Plus className="h-4 w-4 mr-2" />
            Tag Someone
          </Button>
        ) : (
          <div className="space-y-3 border rounded-lg p-4">
            <div className="space-y-2">
              <Input
                placeholder="Person's name"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter") {
                    handleAddTag();
                  }
                }}
              />
              <Input
                placeholder="Your name (optional)"
                value={taggedBy}
                onChange={(e) => setTaggedBy(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === "Enter") {
                    handleAddTag();
                  }
                }}
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleAddTag}
                disabled={!personName.trim() || addTagMutation.isPending}
                className="flex-1"
              >
                {addTagMutation.isPending ? "Adding..." : "Add Tag"}
              </Button>
              <Button
                onClick={handleCancel}
                variant="outline"
                disabled={addTagMutation.isPending}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}