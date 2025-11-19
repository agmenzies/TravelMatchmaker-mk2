import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { 
  Settings as SettingsIcon, 
  Bell, 
  Shield, 
  Globe, 
  Moon, 
  Sun, 
  Mail, 
  Smartphone,
  AlertCircle,
  Save,
  User,
  Lock,
  Database
} from "lucide-react";
import { AppHeader } from "@/components/app-header";

export default function Settings() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  
  // Settings state
  const [settings, setSettings] = useState({
    // Notification preferences
    emailNotifications: true,
    pushNotifications: false,
    priceAlerts: true,
    tripReminders: true,
    marketingEmails: false,
    
    // Privacy settings
    profileVisibility: 'private',
    searchHistoryVisible: false,
    shareDataForImprovement: true,
    
    // Display preferences
    theme: 'light',
    language: 'en',
    currency: 'USD',
    timezone: 'UTC',
    
    // Travel preferences
    preferredAirlines: '',
    preferredHotels: '',
    budgetRange: 'medium',
    travelStyle: 'leisure'
  });
  
  const [isEditing, setIsEditing] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const handleSettingChange = (key: string, value: any) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
    setHasChanges(true);
  };

  const handleSave = () => {
    // TODO: Implement save settings API call
    toast({
      title: "Settings saved",
      description: "Your preferences have been updated successfully.",
    });
    setHasChanges(false);
  };

  const handleReset = () => {
    // Reset to default values
    setSettings({
      emailNotifications: true,
      pushNotifications: false,
      priceAlerts: true,
      tripReminders: true,
      marketingEmails: false,
      profileVisibility: 'private',
      searchHistoryVisible: false,
      shareDataForImprovement: true,
      theme: 'light',
      language: 'en',
      currency: 'USD',
      timezone: 'UTC',
      preferredAirlines: '',
      preferredHotels: '',
      budgetRange: 'medium',
      travelStyle: 'leisure'
    });
    setHasChanges(false);
    toast({
      title: "Settings reset",
      description: "All settings have been restored to default values.",
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle>Authentication Required</CardTitle>
            <CardDescription>
              Please sign in to access your settings
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button onClick={() => window.location.href = "/api/auth/google"}>
              Sign In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <AppHeader />

      {/* Settings Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-gray-900 mb-2 bg-white/90 backdrop-blur-sm px-6 py-3 rounded-lg shadow-lg inline-block">
            Settings
          </h1>
          <p className="text-gray-600 bg-white/80 backdrop-blur-sm px-4 py-2 rounded-lg shadow-sm inline-block">
            Manage your account preferences and privacy settings
          </p>
        </div>

        {/* Save/Reset Bar */}
        {hasChanges && (
          <div className="mb-6 p-4 bg-amber-50/95 backdrop-blur-sm border border-amber-200 rounded-lg flex items-center justify-between shadow-lg">
            <div className="flex items-center space-x-2">
              <AlertCircle className="h-5 w-5 text-amber-600" />
              <span className="text-amber-800">You have unsaved changes</span>
            </div>
            <div className="flex space-x-2">
              <Button onClick={handleReset} variant="outline" size="sm">
                Reset
              </Button>
              <Button onClick={handleSave} size="sm">
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Notification Settings */}
          <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notifications
              </CardTitle>
              <CardDescription>
                Control how you receive updates and alerts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="email-notifications">Email Notifications</Label>
                  <p className="text-sm text-gray-500">Receive updates via email</p>
                </div>
                <Switch 
                  id="email-notifications"
                  checked={settings.emailNotifications}
                  onCheckedChange={(checked) => handleSettingChange('emailNotifications', checked)}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="push-notifications">Push Notifications</Label>
                  <p className="text-sm text-gray-500">Browser notifications</p>
                </div>
                <Switch 
                  id="push-notifications"
                  checked={settings.pushNotifications}
                  onCheckedChange={(checked) => handleSettingChange('pushNotifications', checked)}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="price-alerts">Price Alerts</Label>
                  <p className="text-sm text-gray-500">Get notified about price changes</p>
                </div>
                <Switch 
                  id="price-alerts"
                  checked={settings.priceAlerts}
                  onCheckedChange={(checked) => handleSettingChange('priceAlerts', checked)}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="trip-reminders">Trip Reminders</Label>
                  <p className="text-sm text-gray-500">Reminders about upcoming trips</p>
                </div>
                <Switch 
                  id="trip-reminders"
                  checked={settings.tripReminders}
                  onCheckedChange={(checked) => handleSettingChange('tripReminders', checked)}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="marketing-emails">Marketing Emails</Label>
                  <p className="text-sm text-gray-500">Promotional content and deals</p>
                </div>
                <Switch 
                  id="marketing-emails"
                  checked={settings.marketingEmails}
                  onCheckedChange={(checked) => handleSettingChange('marketingEmails', checked)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Privacy Settings */}
          <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Privacy & Security
              </CardTitle>
              <CardDescription>
                Manage your privacy preferences
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="profile-visibility">Profile Visibility</Label>
                <Select 
                  value={settings.profileVisibility} 
                  onValueChange={(value) => handleSettingChange('profileVisibility', value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select visibility" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="private">Private</SelectItem>
                    <SelectItem value="friends">Friends Only</SelectItem>
                    <SelectItem value="public">Public</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="search-history">Search History Visible</Label>
                  <p className="text-sm text-gray-500">Show search history to friends</p>
                </div>
                <Switch 
                  id="search-history"
                  checked={settings.searchHistoryVisible}
                  onCheckedChange={(checked) => handleSettingChange('searchHistoryVisible', checked)}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="share-data">Share Data for Improvement</Label>
                  <p className="text-sm text-gray-500">Help improve our service</p>
                </div>
                <Switch 
                  id="share-data"
                  checked={settings.shareDataForImprovement}
                  onCheckedChange={(checked) => handleSettingChange('shareDataForImprovement', checked)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Display Preferences */}
          <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Display & Language
              </CardTitle>
              <CardDescription>
                Customize your interface preferences
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="theme">Theme</Label>
                <Select 
                  value={settings.theme} 
                  onValueChange={(value) => handleSettingChange('theme', value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select theme" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="auto">Auto</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="language">Language</Label>
                <Select 
                  value={settings.language} 
                  onValueChange={(value) => handleSettingChange('language', value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="es">Spanish</SelectItem>
                    <SelectItem value="fr">French</SelectItem>
                    <SelectItem value="de">German</SelectItem>
                    <SelectItem value="it">Italian</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="currency">Preferred Currency</Label>
                <Select 
                  value={settings.currency} 
                  onValueChange={(value) => handleSettingChange('currency', value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD - US Dollar</SelectItem>
                    <SelectItem value="EUR">EUR - Euro</SelectItem>
                    <SelectItem value="GBP">GBP - British Pound</SelectItem>
                    <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                    <SelectItem value="AUD">AUD - Australian Dollar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="timezone">Timezone</Label>
                <Select 
                  value={settings.timezone} 
                  onValueChange={(value) => handleSettingChange('timezone', value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select timezone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="UTC">UTC</SelectItem>
                    <SelectItem value="America/New_York">Eastern Time</SelectItem>
                    <SelectItem value="America/Chicago">Central Time</SelectItem>
                    <SelectItem value="America/Denver">Mountain Time</SelectItem>
                    <SelectItem value="America/Los_Angeles">Pacific Time</SelectItem>
                    <SelectItem value="Europe/London">London</SelectItem>
                    <SelectItem value="Europe/Paris">Paris</SelectItem>
                    <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Travel Preferences */}
          <Card className="bg-white/95 backdrop-blur-sm border-white/20 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Travel Preferences
              </CardTitle>
              <CardDescription>
                Set your default travel preferences
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="preferred-airlines">Preferred Airlines</Label>
                <Textarea
                  id="preferred-airlines"
                  placeholder="e.g., British Airways, Lufthansa, Emirates"
                  value={settings.preferredAirlines}
                  onChange={(e) => handleSettingChange('preferredAirlines', e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="preferred-hotels">Preferred Hotel Brands</Label>
                <Textarea
                  id="preferred-hotels"
                  placeholder="e.g., Marriott, Hilton, Hyatt"
                  value={settings.preferredHotels}
                  onChange={(e) => handleSettingChange('preferredHotels', e.target.value)}
                  className="mt-1"
                />
              </div>
              
              <div>
                <Label htmlFor="budget-range">Budget Range</Label>
                <Select 
                  value={settings.budgetRange} 
                  onValueChange={(value) => handleSettingChange('budgetRange', value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select budget range" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="budget">Budget</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="luxury">Luxury</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="travel-style">Travel Style</Label>
                <Select 
                  value={settings.travelStyle} 
                  onValueChange={(value) => handleSettingChange('travelStyle', value)}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select travel style" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="leisure">Leisure</SelectItem>
                    <SelectItem value="business">Business</SelectItem>
                    <SelectItem value="adventure">Adventure</SelectItem>
                    <SelectItem value="family">Family</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Account Actions */}
        <Card className="mt-6 bg-white/95 backdrop-blur-sm border-white/20 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-600">
              <AlertCircle className="h-5 w-5" />
              Account Management
            </CardTitle>
            <CardDescription>
              Manage your account data and preferences
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Button variant="outline" className="justify-start">
                <Database className="h-4 w-4 mr-2" />
                Export Data
              </Button>
              <Button variant="outline" className="justify-start">
                <Lock className="h-4 w-4 mr-2" />
                Privacy Settings
              </Button>
              <Button variant="destructive" className="justify-start">
                <AlertCircle className="h-4 w-4 mr-2" />
                Delete Account
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}