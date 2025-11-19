
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Share2, ChevronDown, ChevronUp } from "lucide-react";
import { ShareResults } from "./share-results";

interface ShareResultsCollapsibleProps {
  searchData: any;
  searchResults: any;
}

export function ShareResultsCollapsible({ searchData, searchResults }: ShareResultsCollapsibleProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!isExpanded) {
    return (
      <div className="text-center">
        <Button
          onClick={() => setIsExpanded(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3"
        >
          <Share2 className="h-5 w-5 mr-2" />
          Share Trip Results
        </Button>
        <p className="text-sm text-gray-600 mt-2">
          Create a collaborative link for group voting and booking coordination
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Share Trip Results</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsExpanded(false)}
          className="text-gray-500 hover:text-gray-700"
        >
          <ChevronUp className="h-4 w-4" />
        </Button>
      </div>
      
      <ShareResults 
        searchData={searchData}
        searchResults={searchResults}
      />
    </div>
  );
}
