import { useQuery } from "@tanstack/react-query";

interface VersionData {
  version: string;
  lastUpdated: string;
  buildNumber: number;
  description: string;
}

export function VersionDisplay() {
  const { data: versionData, isLoading } = useQuery<VersionData>({
    queryKey: ['/api/version'],
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000, // 5 minutes - version doesn't change often
    refetchInterval: false, // Don't auto-refetch
  });

  if (isLoading || !versionData) {
    return null;
  }

  return (
    <div className="fixed bottom-2 right-2 z-10" data-testid="version-display">
      <div 
        className="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 text-xs px-2 py-1 rounded-md shadow-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer"
        title={`Last updated: ${new Date(versionData.lastUpdated).toLocaleDateString()}`}
      >
        v{versionData.version}
      </div>
    </div>
  );
}