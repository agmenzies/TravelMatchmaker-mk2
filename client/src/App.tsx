import React from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import PWAInstallPrompt from "@/components/pwa-install-prompt";

import { TravelHeader } from "@/components/travel-header";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import DestinationDetails from "@/pages/destination-details";
import SharedPlan from "@/pages/shared-plan";
import SharedTrip from "@/pages/shared-trip-new";
import SearchHistory from "@/pages/search-history";
import Profile from "@/pages/profile";
import Settings from "@/pages/settings";
import CreateItineraryPage from "@/pages/create-itinerary";
import SharedItinerary from "@/pages/shared-itinerary";
import TripRedirect from "@/pages/trip-redirect";
import TripBooking from "@/pages/trip-booking";
import SharedResults from "@/pages/shared-results";
import PlansDestinations from "@/pages/plans-destinations";
import ManagePlan from "@/pages/manage-plan";
import TripManagement from "@/pages/trip-management";
import { useEffect, lazy } from "react";
import { initGA } from "./lib/analytics";
import { useAnalytics } from "./hooks/use-analytics";
import Landing from "@/pages/landing";
import SharedItineraries from "@/pages/shared-itineraries";
import { VersionDisplay } from "@/components/version-display";

// Lazy load components outside the router to avoid re-creation
import About from './pages/about';
const SharedDestinationDetails = lazy(() => import('./pages/shared-destination-details'));
const DestinationTrip = lazy(() => import('./pages/destination-trip'));

const Router = () => {
  // Track page views when routes change
  useAnalytics();

  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/destination-details" component={DestinationDetails} />
      <Route path="/destination-details/:cityName" component={DestinationDetails} />
      <Route path="/destination/details" component={DestinationDetails} />
      <Route path="/destination/:id" component={DestinationDetails} />
      <Route path="/shared-destination-details" component={SharedDestinationDetails} />
      <Route path="/shared-destination-details/:shareCode" component={SharedDestinationDetails} />
      <Route path="/shared-plan" component={SharedPlan} />
      <Route path="/shared/:shareCode" component={SharedTrip} />
      <Route path="/shared-trip/:shareCode" component={SharedTrip} />
      <Route path="/shared-results/:shareCode" component={SharedResults} />
      <Route path="/search-history" component={SearchHistory} />
      <Route path="/shared-itineraries" component={SharedItineraries} />
      <Route path="/about" component={About} />
      <Route path="/settings" component={Settings} />
      <Route path="/profile" component={Profile} />
      <Route path="/plans-destinations" component={PlansDestinations} />
      <Route path="/manage-plan/:shareCode" component={ManagePlan} />
      <Route path="/my-trips" component={lazy(() => import("./pages/my-trips"))} />
        <Route path="/trip-management/:shareCode" component={TripManagement} />
      <Route path="/create-itinerary" component={CreateItineraryPage} />
      <Route path="/itinerary/:shareToken" component={SharedItinerary} />
      <Route path="/trip-redirect/:encodedUrl" component={TripRedirect} />
      <Route path="/trip-booking/:encodedUrl" component={TripBooking} />
      <Route path="/destination-trip/:shareCode" component={DestinationTrip} />
      <Route component={NotFound} />
    </Switch>
  );
};

function App() {
  // Initialize Google Analytics when app loads
  useEffect(() => {
    // Verify required environment variable is present
    if (!import.meta.env.VITE_GA_MEASUREMENT_ID) {
      console.warn('Missing required Google Analytics key: VITE_GA_MEASUREMENT_ID');
    } else {
      initGA();
    }
  }, []);

  // Check if we're on the main domain (without beta subdomain)
  const isMainDomain = window.location.hostname === 'highflyve.com' ||
                      window.location.hostname === 'www.highflyve.com' ||
                      (window.location.hostname === 'localhost' && window.location.search.includes('landing=true'));

  // Check if we're in development
  const isDevelopment = import.meta.env.DEV;
  const isProductionDomain = window.location.hostname.includes('highflyve.com');

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={0}>
        <div className="min-h-screen">
          {isMainDomain ? null : <TravelHeader />}
          <main className="pt-16">
            {isMainDomain ? <Landing /> : <Router />}
          </main>

          {/* Synthetic Data Warning Footer (Development Only) */}
          {isDevelopment && !isProductionDomain && (
            <footer className="bg-orange-50 border-t border-orange-200 p-4 text-center">
              <div className="max-w-4xl mx-auto">
                <p className="text-sm text-orange-700">
                  <span className="font-semibold">Development Mode:</span> Results marked with a red asterisk (*) 
                  contain synthetic flight data for demonstration purposes. 
                  Production deployment on highflyve.com uses only authentic Amadeus API data.
                </p>
              </div>
            </footer>
          )}
          
          {/* Version Display */}
          <VersionDisplay />
        </div>
        <Toaster />
        <PWAInstallPrompt />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;