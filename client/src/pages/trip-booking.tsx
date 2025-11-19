import { useEffect, useState } from 'react';
import { useLocation, useRoute } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Shield, Smartphone, Globe } from 'lucide-react';
import { TravelHeader } from '@/components/travel-header';

const TripBooking = () => {
  const [, setLocation] = useLocation();
  const [match, params] = useRoute('/trip-booking/:encodedUrl');
  const [countdown, setCountdown] = useState(3);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const decodedUrl = params?.encodedUrl ? decodeURIComponent(params.encodedUrl) : '';

  // Add meta tags to prevent mobile app opening
  useEffect(() => {
    // Create meta tags to force web browser viewing
    const metaTags = [
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      { property: 'al:web:url', content: decodedUrl },
      { property: 'al:ios:url', content: decodedUrl },
      { property: 'al:android:url', content: decodedUrl }
    ];

    const addedTags: HTMLMetaElement[] = [];
    metaTags.forEach(tag => {
      const meta = document.createElement('meta');
      if (tag.name) meta.name = tag.name;
      if (tag.property) meta.setAttribute('property', tag.property);
      meta.content = tag.content;
      document.head.appendChild(meta);
      addedTags.push(meta);
    });

    return () => {
      addedTags.forEach(tag => {
        if (document.head.contains(tag)) {
          document.head.removeChild(tag);
        }
      });
    };
  }, [decodedUrl]);

  const handleContinueToBooking = () => {
    setIsRedirecting(true);
    
    // Use window.location.href to stay in same window and prevent app opening
    setTimeout(() => {
      window.location.href = decodedUrl;
    }, 1000);
  };

  const handleGoBack = () => {
    setLocation('/');
  };

  if (!match || !decodedUrl) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <TravelHeader />
        <div className="container mx-auto px-4 py-8 pt-24">
          <Card className="max-w-md mx-auto">
            <CardHeader>
              <CardTitle className="text-red-600">Invalid Booking Link</CardTitle>
              <CardDescription>
                The booking link is invalid or missing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={handleGoBack} className="w-full">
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
      <TravelHeader />
      <div className="container mx-auto px-4 py-8 pt-24">
        <Card className="max-w-3xl mx-auto">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mb-4">
              <Globe className="h-8 w-8 text-white" />
            </div>
            <CardTitle className="text-3xl font-bold text-gray-900">
              Secure Booking with HighFlyve
            </CardTitle>
            <CardDescription className="text-lg text-gray-600">
              You're about to complete your booking on Trip.com with HighFlyve protection
            </CardDescription>
          </CardHeader>
          
          <CardContent className="space-y-6">
            {/* Security Features */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                <div className="flex items-center gap-2 text-green-800 mb-2">
                  <Shield className="h-5 w-5" />
                  <span className="font-medium">Secure Web Booking</span>
                </div>
                <p className="text-sm text-green-700">
                  Your booking will open in your secure web browser, not in apps
                </p>
              </div>
              
              <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                <div className="flex items-center gap-2 text-blue-800 mb-2">
                  <Smartphone className="h-5 w-5" />
                  <span className="font-medium">App-Free Experience</span>
                </div>
                <p className="text-sm text-blue-700">
                  Prevents automatic app switching for better security
                </p>
              </div>
            </div>

            {/* Booking Details */}
            <div className="bg-gray-50 p-4 rounded-lg border">
              <h3 className="font-medium text-gray-900 mb-2">🎯 Your Trip Details</h3>
              <div className="text-sm text-gray-600 space-y-1">
                <p>• Powered by Trip.com's secure booking platform</p>
                <p>• All transactions protected by industry-standard encryption</p>
                <p>• HighFlyve maintains your search preferences and recommendations</p>
              </div>
            </div>

            {isRedirecting ? (
              <div className="bg-blue-50 p-6 rounded-lg border border-blue-200 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-blue-800 font-medium">Redirecting to Trip.com...</p>
                <p className="text-sm text-blue-600 mt-2">
                  Opening in the same window with HighFlyve security features
                </p>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3">
                <Button 
                  onClick={handleContinueToBooking}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-6 text-lg"
                >
                  <Globe className="h-5 w-5 mr-2" />
                  Continue to Secure Booking
                </Button>
                <Button 
                  variant="outline" 
                  onClick={handleGoBack}
                  className="flex-1 py-6 text-lg"
                >
                  <ArrowLeft className="h-5 w-5 mr-2" />
                  Back to Search
                </Button>
              </div>
            )}

            <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
              <h3 className="font-medium text-amber-800 mb-2">💡 HighFlyve Pro Tips</h3>
              <ul className="text-sm text-amber-700 space-y-1">
                <li>• Use your browser's back button to return to HighFlyve after booking</li>
                <li>• Bookmark this page to easily access your search results again</li>
                <li>• Your booking confirmation will be sent directly to your email</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TripBooking;