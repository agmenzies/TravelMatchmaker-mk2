import { Card, CardContent } from "@/components/ui/card";

export function LoadingState() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Card className="bg-white rounded-2xl shadow-2xl">
        <CardContent className="p-8 text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            Searching for destinations...
          </h3>
          <p className="text-gray-600">
            Finding the perfect matches for your travel preferences
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
