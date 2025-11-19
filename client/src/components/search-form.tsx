import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { CityInput } from "./city-input";
import { Plus, Search, Calendar, Clock, MapPin, Hotel, Users, Minus, ChevronDown, ChevronUp, UserPlus, X, Share2, Copy, Plane } from "lucide-react";
import { SearchFormData, DepartureCityData } from "@/lib/types";
import { trackEvent } from "@/lib/analytics";
import { persistentStorage, STORAGE_KEYS } from "@/lib/persistent-storage";
import { useToast } from '@/hooks/use-toast';

const searchFormSchema = z.object({
  departureCities: z.array(z.object({
    city: z.string().min(1, "City is required"),
    adults: z.number().min(1, "At least 1 adult required"),
    children: z.number().min(0, "Children must be 0 or more"),
  })).min(2, "At least 2 departure cities required"),
  departureDate: z.string().min(1, "Departure date is required"),
  returnDate: z.string().optional(), // Optional return date
  preferredTime: z.string().optional(),
  hotelBrands: z.array(z.string()).optional(), // Optional hotel brands
  friendTags: z.array(z.object({
    name: z.string().min(1, "Friend name is required"),
    email: z.string().email("Valid email is required"),
  })).optional(), // Optional friend tags
});

interface SearchFormProps {
  onSearch?: (data: SearchFormData) => void;
  onSearchStart?: () => void;
  onSearchComplete?: (results: any) => void;
  isLoading?: boolean;
}

const hotelBrandOptions = [
  "Marriott", "Hilton", "Hyatt", "IHG", "Accor", 
  "Best Western", "Radisson", "Sheraton"
];

const hotelBrandLogos: { [key: string]: string } = {
  "Marriott": "/marriott.jpg",
  "Hilton": "/hilton.png",
  "Hyatt": "/Hyatt.png",
  "IHG": "/ihg.png",
  "Accor": "/Accor.jpg",
  "Best Western": "/bw.png",
  "Radisson": "/Radisson.jpg",
  "Sheraton": "/Sheraton.jpg",
};

const timeOptions = [
  { value: "morning", label: "Morning (6AM - 12PM)" },
  { value: "afternoon", label: "Afternoon (12PM - 6PM)" },
  { value: "evening", label: "Evening (6PM - 12AM)" },
  { value: "anytime", label: "Any time" },
];

export function SearchForm({ onSearch, onSearchStart, onSearchComplete, isLoading = false }: SearchFormProps) {
  // Load persisted form state
  const getInitialFormState = () => {
    const savedState = persistentStorage.get<SearchFormData>(STORAGE_KEYS.SEARCH_FORM_STATE);
    if (savedState) {
      console.log('✅ Loaded persisted form state');
      return {
        departureCities: savedState.departureCities || [
          { city: "", adults: 1, children: 0 },
          { city: "", adults: 1, children: 0 }
        ],
        friendTags: savedState.friendTags || [],
        departureDate: savedState.departureDate || "",
        returnDate: savedState.returnDate || "",
        preferredTime: savedState.preferredTime || "anytime",
        hotelBrands: savedState.hotelBrands || []
      };
    }
    return {
      departureCities: [
        { city: "", adults: 1, children: 0 },
        { city: "", adults: 1, children: 0 }
      ],
      friendTags: [],
      departureDate: "",
      returnDate: "",
      preferredTime: "anytime",
      hotelBrands: []
    };
  };

  const [cities, setCities] = useState<DepartureCityData[]>(getInitialFormState().departureCities);
  const [friendTags, setFriendTags] = useState<{ name: string; email: string }[]>(getInitialFormState().friendTags);
  const [showFriendTagging, setShowFriendTagging] = useState(getInitialFormState().friendTags.length > 0);
  const [departureDate, setDepartureDate] = useState<Date | null>(null);
  const [returnDate, setReturnDate] = useState<Date | null>(null);
  const [tripType, setTripType] = useState<"one-way" | "round-trip">("round-trip");
  const [isSearching, setIsSearching] = useState(false); // State to manage loading indicator for search button
  const { toast } = useToast();

  const form = useForm<SearchFormData>({
    resolver: zodResolver(searchFormSchema),
    defaultValues: {
      departureCities: cities,
      friendTags: friendTags,
      departureDate: "", // Will be managed by state
      returnDate: "", // Will be managed by state
      preferredTime: getInitialFormState().preferredTime,
      hotelBrands: getInitialFormState().hotelBrands
    },
  });

  // Save form state whenever it changes
  const saveFormState = (formData: SearchFormData) => {
    persistentStorage.set(STORAGE_KEYS.SEARCH_FORM_STATE, formData, 240); // 4 hour expiry
  };

  // Watch for form changes and save them
  useEffect(() => {
    const subscription = form.watch((value) => {
      if (value.departureCities && value.departureCities.some(city => city.city)) {
        saveFormState(value as SearchFormData);
      }
    });
    return () => subscription.unsubscribe();
  }, [form]);

  // Parse URL parameters on component mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);

    // Parse departure cities from URL
    const citiesParam = urlParams.get('cities');
    if (citiesParam) {
      try {
        const parsedCities = citiesParam.split(',').map(city => ({
          city: decodeURIComponent(city.trim()),
          adults: 1,
          children: 0
        }));
        if (parsedCities.length > 0) {
          setCities(parsedCities);
          form.setValue("departureCities", parsedCities);
        }
      } catch (error) {
        console.error('Error parsing cities from URL:', error);
      }
    }

    // Parse departure date from URL
    const departureDateParam = urlParams.get('departureDate');
    if (departureDateParam) {
      try {
        const date = new Date(departureDateParam);
        if (!isNaN(date.getTime())) {
          setDepartureDate(date);
          form.setValue("departureDate", departureDateParam);
        }
      } catch (error) {
        console.error('Error parsing departure date from URL:', error);
      }
    }

    // Parse return date from URL
    const returnDateParam = urlParams.get('returnDate');
    if (returnDateParam) {
      try {
        const date = new Date(returnDateParam);
        if (!isNaN(date.getTime())) {
          setReturnDate(date);
          form.setValue("returnDate", returnDateParam);
        }
      } catch (error) {
        console.error('Error parsing return date from URL:', error);
      }
    }
  }, [form.setValue]); // Depend on form.setValue to ensure it's available

  // Initialize departure cities with first empty entry if none from URL
  useEffect(() => {
    if (cities.length === 0) {
      setCities([{ city: '', adults: 1, children: 0 }]);
      form.setValue("departureCities", [{ city: '', adults: 1, children: 0 }]);
    }
  }, [form.setValue]); // Depend on form.setValue to ensure it's available

  const addFriendTag = () => {
    const newFriend = { name: "", email: "" };
    setFriendTags([...friendTags, newFriend]);
  };

  const removeFriendTag = (index: number) => {
    const updated = friendTags.filter((_, i) => i !== index);
    setFriendTags(updated);
    form.setValue("friendTags", updated);
  };

  const updateFriendTag = (index: number, field: "name" | "email", value: string) => {
    const updated = friendTags.map((friend, i) => 
      i === index ? { ...friend, [field]: value } : friend
    );
    setFriendTags(updated);
    form.setValue("friendTags", updated);
  };

  const handleSearch = () => {
    const validCities = cities.filter(city => city.city.trim());

    if (validCities.length === 0) {
      toast({
        title: "No departure cities",
        description: "Please add at least one departure city",
        variant: "destructive",
      });
      return;
    }

    if (!departureDate) {
      toast({
        title: "Missing departure date",
        description: "Please select a departure date",
        variant: "destructive",
      });
      return;
    }

    const searchData: SearchFormData = {
      departureCities: validCities,
      departureDate: departureDate.toISOString().split('T')[0],
      returnDate: returnDate ? returnDate.toISOString().split('T')[0] : undefined,
      preferredTime: form.getValues("preferredTime"),
      hotelBrands: form.getValues("hotelBrands"),
      friendTags: friendTags
    };

    // Track search event in Google Analytics
    trackEvent('search_destinations', 'travel_search', `${validCities.length} cities search`, validCities.length);

    // Trigger step progression
    onSearchStart?.();
    setIsSearching(true); // Show loading indicator

    try {
      // Trigger progressive loading with onSearchComplete callback
      if (onSearchComplete) {
        // Let the parent component handle progressive loading
        onSearchComplete({
          progressiveSearch: true,
          searchData: searchData,
          originalSearchData: searchData
        });
      }
    } catch (error) {
      console.error('Search error:', error);
      // Track search failure
      trackEvent('search_failed', 'travel_search', 'Search API error');
      // Handle error appropriately
    } finally {
      setIsSearching(false); // Hide loading indicator
    }

    // Fallback to original onSearch if provided
    onSearch?.(searchData);
  };

  // Generate shareable URL with current form data
  const generateShareUrl = () => {
    const validCities = cities.filter(city => city.city.trim());

    if (validCities.length === 0 || !departureDate) {
      toast({
        title: "Cannot share incomplete search",
        description: "Please fill in departure cities and date first",
        variant: "destructive",
      });
      return;
    }

    const params = new URLSearchParams();

    // Add cities as comma-separated values
    const citiesString = validCities.map(city => encodeURIComponent(city.city)).join(',');
    params.append('cities', citiesString);

    // Add departure date
    params.append('departureDate', departureDate.toISOString().split('T')[0]);

    // Add return date if set
    if (returnDate) {
      params.append('returnDate', returnDate.toISOString().split('T')[0]);
    }

    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  };

  const handleShareLink = () => {
    const shareUrl = generateShareUrl();
    if (shareUrl) {
      navigator.clipboard.writeText(shareUrl);
      toast({
        title: "Link copied!",
        description: "Share this link to pre-fill the search form",
      });
    }
  };

  const addCity = () => {
    const newCity = { city: "", adults: 1, children: 0 };
    const updatedCities = [...cities, newCity];
    setCities(updatedCities);
    form.setValue("departureCities", updatedCities);
  };

  const removeCity = (index: number) => {
    if (cities.length > 2) {
      const newCities = cities.filter((_, i) => i !== index);
      setCities(newCities);
      form.setValue("departureCities", newCities);
    }
  };

  const updateCity = (index: number, city: string) => {
    const newCities = [...cities];
    newCities[index] = { ...newCities[index], city };
    setCities(newCities);
    form.setValue("departureCities", newCities);
  };

  const updatePassengers = (index: number, field: 'adults' | 'children', value: number) => {
    const newCities = [...cities];
    newCities[index] = { ...newCities[index], [field]: value };
    setCities(newCities);
    form.setValue("departureCities", newCities);
  };

  const [isHotelSectionCollapsed, setIsHotelSectionCollapsed] = useState(true);
  const [showTooltip, setShowTooltip] = useState(false);

  useEffect(() => {
    const showTimer = setTimeout(() => {
      if (isHotelSectionCollapsed && form.getValues("hotelBrands")?.length === 0) {
        setShowTooltip(true);
      }
    }, 3000);

    const hideTimer = setTimeout(() => {
      setShowTooltip(false);
    }, 8000);

    return () => {
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, [isHotelSectionCollapsed, form.getValues("hotelBrands")?.length]);

  return (
    <Card className="bg-white rounded-2xl shadow-2xl">
      <CardContent className="p-6 lg:p-8">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSearch)} className="space-y-6">
            {/* Departure Cities - Inline Layout */}
            <div className="space-y-4">
              <div className="border-b border-gray-200 pb-3">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">Departure Cities</h3>
              </div>

              <div className="hidden md:grid grid-cols-5 gap-4 text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                <div className="col-span-2">FROM</div>
                <div className="col-span-3">TRAVELLERS</div>
              </div>

              <div className="space-y-2">
                {cities.map((cityData, index) => (
                  <div key={index} className="relative group grid grid-cols-1 md:grid-cols-5 gap-4 p-3 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors">
                    {/* City Input */}
                    <div className="md:col-span-2">
                      <Label className="block md:hidden text-sm font-medium text-gray-700 mb-1">From</Label>
                      <CityInput
                        value={cityData.city}
                        onValueChange={(value) => updateCity(index, value)}
                        onRemove={() => removeCity(index)}
                        placeholder="Enter departure city..."
                        canRemove={cities.length > 2}
                      />
                    </div>

                    {/* Travellers Popover */}
                    <div className="md:col-span-3">
                      <Label className="block md:hidden text-sm font-medium text-gray-700 mb-1">Travellers</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full justify-between text-left font-normal"
                          >
                            <span>
                              {cityData.adults} Adult{cityData.adults > 1 ? 's' : ''}
                              {cityData.children > 0 && `, ${cityData.children} Child${cityData.children > 1 ? 'ren' : ''}`}
                            </span>
                            <Users className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-80">
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <h4 className="font-medium leading-none">Adults</h4>
                              <p className="text-sm text-muted-foreground">Aged 18+</p>
                              <div className="flex items-center space-x-2">
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8 shrink-0 rounded-full"
                                  onClick={() => updatePassengers(index, 'adults', Math.max(1, cityData.adults - 1))}
                                  disabled={cityData.adults <= 1}
                                >
                                  <Minus className="h-4 w-4" />
                                </Button>
                                <div className="flex-1 text-center">
                                  <div className="text-2xl font-bold tracking-tight">{cityData.adults}</div>
                                </div>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8 shrink-0 rounded-full"
                                  onClick={() => updatePassengers(index, 'adults', Math.min(8, cityData.adults + 1))}
                                  disabled={cityData.adults >= 8}
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <h4 className="font-medium leading-none">Children</h4>
                              <p className="text-sm text-muted-foreground">Aged 0 to 17</p>
                              <div className="flex items-center space-x-2">
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8 shrink-0 rounded-full"
                                  onClick={() => updatePassengers(index, 'children', Math.max(0, cityData.children - 1))}
                                  disabled={cityData.children <= 0}
                                >
                                  <Minus className="h-4 w-4" />
                                </Button>
                                <div className="flex-1 text-center">
                                  <div className="text-2xl font-bold tracking-tight">{cityData.children}</div>
                                </div>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-8 w-8 shrink-0 rounded-full"
                                  onClick={() => updatePassengers(index, 'children', Math.min(6, cityData.children + 1))}
                                  disabled={cityData.children >= 6}
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Add Another City Button - Only show on last item */}
                    {index === cities.length - 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={addCity}
                        className="absolute -right-2 top-1/2 transform -translate-y-1/2 w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-700 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center shadow-lg"
                        title="Add another city"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {/* Prominent Add City Button for Mobile */}
              <div className="flex justify-center md:hidden">
                <Button
                  type="button"
                  variant="outline"
                  onClick={addCity}
                  className="border-2 border-dashed border-blue-300 text-blue-600 hover:bg-blue-50 px-6 py-3 rounded-lg font-medium"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Another Departure City
                </Button>
              </div>
            </div>

            {/* Travel Details */}
            <div className="space-y-4">
              <div className="border-b border-gray-200 pb-3">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">Travel Times</h3>

              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <FormField
                  control={form.control}
                  name="departureDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center text-sm font-medium text-gray-700">
                        <Calendar className="h-4 w-4 mr-2 text-blue-600" />
                        Departure Date
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          value={departureDate ? departureDate.toISOString().split('T')[0] : ""}
                          min={new Date().toISOString().split('T')[0]}
                          onChange={(e) => {
                            field.onChange(e);
                            const date = e.target.value ? new Date(e.target.value) : null;
                            setDepartureDate(date);
                          }}
                          autoComplete="off"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="returnDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center text-sm font-medium text-gray-700">
                        <Calendar className="h-4 w-4 mr-2 text-blue-600" />
                        Return Date (Optional)
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          value={returnDate ? returnDate.toISOString().split('T')[0] : ""}
                          min={departureDate ? departureDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}
                          onChange={(e) => {
                            field.onChange(e);
                            const date = e.target.value ? new Date(e.target.value) : null;
                            setReturnDate(date);
                          }}
                          autoComplete="off"
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="preferredTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center text-sm font-medium text-gray-700">
                        <Clock className="h-4 w-4 mr-2 text-blue-600" />
                        Preferred Time
                      </FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                          <SelectValue placeholder="Select preferred time" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {timeOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Preferred Hotel Brands - Collapsible */}

            <div className="space-y-4 relative">
              {/* 
              <div className="border-b border-gray-200 pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">Hotel Preferences</h3>
                    <p className="text-sm text-gray-600">Select your preferred hotel chains (optional)</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setIsHotelSectionCollapsed(!isHotelSectionCollapsed);
                      setShowTooltip(false);
                    }}
                    className="text-blue-600 hover:text-blue-700 transition-colors"
                  >
                    {isHotelSectionCollapsed ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronUp className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
              */}


              {!isHotelSectionCollapsed && (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600 mb-3">
                    Select your preferred hotel brands to see destinations with matching hotels first, or leave unselected to see all destinations.
                  </p>
                  <FormField
                    control={form.control}
                    name="hotelBrands"
                    render={() => (
                      <FormItem>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {hotelBrandOptions.map((brand) => (
                            <FormField
                              key={brand}
                              control={form.control}
                              name="hotelBrands"
                              render={({ field }) => {
                                return (
                                  <FormItem
                                    key={brand}
                                    className="flex items-center space-x-2 p-3 border border-gray-200 rounded-lg hover:bg-gray-50"
                                  >
                                    <FormControl>
                                      <Checkbox
                                        checked={field.value?.includes(brand)}
                                        onCheckedChange={(checked) => {
                                          return checked
                                            ? field.onChange([...field.value, brand])
                                            : field.onChange(
                                                field.value?.filter(
                                                  (value) => value !== brand
                                                )
                                              );
                                        }}
                                      />
                                    </FormControl>
                                    <div className="flex items-center space-x-2">
                                      <img
                                        src={hotelBrandLogos[brand]}
                                        alt={`${brand} logo`}
                                        className="h-6 w-auto object-contain"
                                        onLoad={(e) => {
                                          // Hide the text label when logo loads successfully
                                          const textLabel = e.currentTarget.parentElement?.querySelector('.brand-text');
                                          if (textLabel) {
                                            (textLabel as HTMLElement).style.display = 'none';
                                          }
                                        }}
                                        onError={(e) => {
                                          e.currentTarget.style.display = 'none';
                                          // Show the text label when logo fails to load
                                          const textLabel = e.currentTarget.parentElement?.querySelector('.brand-text');
                                          if (textLabel) {
                                            (textLabel as HTMLElement).style.display = 'block';
                                          }
                                        }}
                                      />
                                      <FormLabel className="brand-text text-sm font-medium cursor-pointer">
                                        {brand}
                                      </FormLabel>
                                    </div>
                                  </FormItem>
                                );
                              }}
                            />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
            </div>

            {/* Friend Tagging Section */}
            {/*
            <div className="space-y-4">
              <div className="border-b border-gray-200 pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-1">Collaborative Planning</h3>
                    <p className="text-sm text-gray-600">Tag friends to create a shared trip plan (optional)</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowFriendTagging(!showFriendTagging)}
                    className="text-blue-600 hover:text-blue-700 transition-colors"
                  >
                    {showFriendTagging ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              {showFriendTagging && (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600 mb-3">
                    Tag friends to create a collaborative trip plan. They'll be able to vote on destinations and see shared booking options.
                  </p>

                  {friendTags.map((friend, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                      <Input
                        placeholder="Friend's name"
                        value={friend.name}
                        onChange={(e) => updateFriendTag(index, "name", e.target.value)}
                        className="flex-1"
                      />
                      <Input
                        placeholder="Friend's email"
                        type="email"
                        value={friend.email}
                        onChange={(e) => updateFriendTag(index, "email", e.target.value)}
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFriendTag(index)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}

                  <Button
                    type="button"
                    variant="outline"
                    onClick={addFriendTag}
                    className="w-full border-dashed border-blue-300 text-blue-600 hover:bg-blue-50"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Friend
                  </Button>
                </div>
              )}
            </div>
*/}
            {/* Search and Share Buttons */}
            <div className="space-y-3">
              <Button 
                onClick={handleSearch} 
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-3 px-6 rounded-lg shadow-lg transition-all duration-200 transform hover:scale-105"
                disabled={isSearching}
              >
                {isSearching ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Searching...
                  </>
                ) : (
                  <>
                    <Plane className="w-4 h-4 mr-2" />
                    Find Destinations
                  </>
                )}
              </Button>

              <Button 
                onClick={handleShareLink}
                variant="outline"
                className="w-full border-blue-200 text-blue-600 hover:bg-blue-50"
                disabled={cities.filter(city => city.city.trim()).length === 0 || !departureDate}
              >
                <Share2 className="w-4 h-4 mr-2" />
                Share Search Link
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}