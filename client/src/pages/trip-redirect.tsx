
import { useEffect, useState } from 'react';
import { useLocation, useRoute } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ExternalLink, ArrowLeft, Clock } from 'lucide-react';
import { AppHeader } from '@/components/app-header';

const TripRedirect = () => {
  const [, setLocation] = useLocation();
  const [match, params] = useRoute('/trip-redirect/:encodedUrl');
  const [countdown, setCountdown] = useState(5);
  const [autoRedirect, setAutoRedirect] = useState(true);

  const decodedUrl = params?.encodedUrl ? decodeURIComponent(params.encodedUrl) : '';

  useEffect(() => {
    if (!autoRedirect) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.open(decodedUrl, '_blank');
          setLocation('/');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [decodedUrl, autoRedirect, setLocation]);

  const handleContinue = () => {
    window.open(decodedUrl, '_blank');
    setLocation('/');
  };

  const handleCancel = () => {
    setLocation('/');
  };

  const handleStopAutoRedirect = () => {
    setAutoRedirect(false);
    setCountdown(0);
  };

  if (!match || !decodedUrl) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <AppHeader title="Invalid Link" />
        <div className="container mx-auto px-4 py-8">
          <Card className="max-w-md mx-auto">
            <CardHeader>
              <CardTitle className="text-red-600">Invalid Redirect</CardTitle>
              <CardDescription>
                The redirect link is invalid or missing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={handleCancel} className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Return to HighFlyve
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <AppHeader title="Redirecting to Trip.com" />
      <div className="container mx-auto px-4 py-8">
        <Card className="max-w-2xl mx-auto">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-900">
              You're being redirected to Trip.com
            </CardTitle>
            <CardDescription className="text-lg">
              Complete your booking and easily return to HighFlyve
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2 text-blue-800 mb-2">
                <ExternalLink className="h-5 w-5" />
                <span className="font-medium">Destination URL:</span>
              </div>
              <p className="text-sm text-blue-700 break-all font-mono bg-white p-2 rounded border">
                {decodedUrl}
              </p>
            </div>

            {autoRedirect && countdown > 0 && (
              <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200 text-center">
                <div className="flex items-center justify-center gap-2 text-yellow-800 mb-2">
                  <Clock className="h-5 w-5" />
                  <span className="font-medium">Auto-redirecting in {countdown} seconds</span>
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleStopAutoRedirect}
                  className="text-yellow-700 border-yellow-300"
                >
                  Stop Auto-redirect
                </Button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <Button 
                onClick={handleContinue} 
                className="flex-1 bg-blue-600 hover:bg-blue-700"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Continue to Trip.com
              </Button>
              <Button 
                variant="outline" 
                onClick={handleCancel}
                className="flex-1"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Stay on HighFlyve
              </Button>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg border">
              <h3 className="font-medium text-gray-900 mb-2">💡 Pro Tip</h3>
              <p className="text-sm text-gray-600">
                After completing your booking on Trip.com, simply close that tab to return here, 
                or bookmark this page to easily get back to HighFlyve.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TripRedirect;
