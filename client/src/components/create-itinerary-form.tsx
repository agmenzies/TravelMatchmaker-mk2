import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, X, Users, MapPin, Calendar, Lock, Eye } from 'lucide-react';

const createItinerarySchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  destinationCity: z.string().optional(),
  destinationCountry: z.string().optional(),
  departureDate: z.string().min(1, 'Departure date is required'),
  returnDate: z.string().optional(),
  organizerName: z.string().min(1, 'Organizer name is required'),
  organizerEmail: z.string().email('Valid email is required'),
  departurePoints: z.array(z.object({
    cityName: z.string().min(1, 'City name is required'),
    cityCode: z.string().min(1, 'City code is required'),
    countryName: z.string().min(1, 'Country name is required'),
    participants: z.array(z.object({
      name: z.string().min(1, 'Participant name is required'),
      email: z.string().email('Valid email is required'),
    })).min(1, 'At least one participant is required'),
  })).min(1, 'At least one departure point is required'),
  passwordProtected: z.boolean().default(false),
  password: z.string().optional(),
});

type CreateItineraryFormData = z.infer<typeof createItinerarySchema>;

interface CreateItineraryFormProps {
  onSuccess?: (itinerary: any) => void;
}

const CreateItineraryForm: React.FC<CreateItineraryFormProps> = ({ onSuccess }) => {
  const [departurePoints, setDeparturePoints] = useState([
    {
      cityName: '',
      cityCode: '',
      countryName: '',
      participants: [{ name: '', email: '' }],
    },
  ]);
  const [passwordProtected, setPasswordProtected] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const { toast } = useToast();

  const form = useForm<CreateItineraryFormData>({
    resolver: zodResolver(createItinerarySchema),
    defaultValues: {
      title: '',
      description: '',
      destinationCity: '',
      destinationCountry: '',
      departureDate: '',
      returnDate: '',
      organizerName: '',
      organizerEmail: '',
      departurePoints: departurePoints,
      passwordProtected: false,
      password: '',
    },
  });

  const createItineraryMutation = useMutation({
    mutationFn: async (data: CreateItineraryFormData) => {
      return await apiRequest('/api/itinerary/create', {
        method: 'POST',
        body: data,
      });
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: "Itinerary created successfully",
      });
      if (onSuccess) {
        onSuccess(data);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create itinerary",
        variant: "destructive",
      });
    },
  });

  const addDeparturePoint = () => {
    setDeparturePoints([
      ...departurePoints,
      {
        cityName: '',
        cityCode: '',
        countryName: '',
        participants: [{ name: '', email: '' }],
      },
    ]);
  };

  const removeDeparturePoint = (index: number) => {
    if (departurePoints.length > 1) {
      setDeparturePoints(departurePoints.filter((_, i) => i !== index));
    }
  };

  const updateDeparturePoint = (index: number, field: string, value: string) => {
    const updated = [...departurePoints];
    updated[index] = { ...updated[index], [field]: value };
    setDeparturePoints(updated);
  };

  const addParticipant = (departureIndex: number) => {
    const updated = [...departurePoints];
    updated[departureIndex].participants.push({ name: '', email: '' });
    setDeparturePoints(updated);
  };

  const removeParticipant = (departureIndex: number, participantIndex: number) => {
    const updated = [...departurePoints];
    if (updated[departureIndex].participants.length > 1) {
      updated[departureIndex].participants.splice(participantIndex, 1);
      setDeparturePoints(updated);
    }
  };

  const updateParticipant = (departureIndex: number, participantIndex: number, field: string, value: string) => {
    const updated = [...departurePoints];
    updated[departureIndex].participants[participantIndex] = {
      ...updated[departureIndex].participants[participantIndex],
      [field]: value,
    };
    setDeparturePoints(updated);
  };

  const onSubmit = (data: CreateItineraryFormData) => {
    const formData = {
      ...data,
      departurePoints: departurePoints,
      passwordProtected,
      password: passwordProtected ? password : undefined,
    };
    createItineraryMutation.mutate(formData);
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(result);
  };

  const totalParticipants = departurePoints.reduce((sum, dp) => sum + dp.participants.length, 0);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              <MapPin className="w-6 h-6" />
              Create Shared Itinerary
            </CardTitle>
            <p className="text-gray-600">
              Create a collaborative travel itinerary to coordinate with friends
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              {/* Basic Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Basic Information</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Itinerary Title *</Label>
                    <Input
                      id="title"
                      {...form.register('title')}
                      placeholder="e.g., Summer Europe Trip 2025"
                    />
                    {form.formState.errors.title && (
                      <p className="text-sm text-red-600">{form.formState.errors.title.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="departureDate">Departure Date *</Label>
                    <Input
                      id="departureDate"
                      type="date"
                      min={new Date().toISOString().split('T')[0]}
                      {...form.register('departureDate')}
                    />
                    {form.formState.errors.departureDate && (
                      <p className="text-sm text-red-600">{form.formState.errors.departureDate.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="destinationCity">Destination City</Label>
                    <Input
                      id="destinationCity"
                      {...form.register('destinationCity')}
                      placeholder="e.g., Paris"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="destinationCountry">Destination Country</Label>
                    <Input
                      id="destinationCountry"
                      {...form.register('destinationCountry')}
                      placeholder="e.g., France"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    {...form.register('description')}
                    placeholder="Tell your friends about this trip..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="returnDate">Return Date (Optional)</Label>
                  <Input
                    id="returnDate"
                    type="date"
                    {...form.register('returnDate')}
                  />
                </div>
              </div>

              <Separator />

              {/* Organizer Information */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Organizer Information</h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="organizerName">Your Name *</Label>
                    <Input
                      id="organizerName"
                      {...form.register('organizerName')}
                      placeholder="e.g., John Doe"
                    />
                    {form.formState.errors.organizerName && (
                      <p className="text-sm text-red-600">{form.formState.errors.organizerName.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="organizerEmail">Your Email *</Label>
                    <Input
                      id="organizerEmail"
                      type="email"
                      {...form.register('organizerEmail')}
                      placeholder="e.g., john@example.com"
                    />
                    {form.formState.errors.organizerEmail && (
                      <p className="text-sm text-red-600">{form.formState.errors.organizerEmail.message}</p>
                    )}
                  </div>
                </div>
              </div>

              <Separator />

              {/* Departure Points */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Departure Points & Participants</h3>
                  <Badge variant="secondary">
                    <Users className="w-3 h-3 mr-1" />
                    {totalParticipants} participants
                  </Badge>
                </div>

                {departurePoints.map((departurePoint, dpIndex) => (
                  <Card key={dpIndex} className="bg-gray-50">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">Departure Point {dpIndex + 1}</h4>
                        {departurePoints.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeDeparturePoint(dpIndex)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label>City Name *</Label>
                          <Input
                            value={departurePoint.cityName}
                            onChange={(e) => updateDeparturePoint(dpIndex, 'cityName', e.target.value)}
                            placeholder="e.g., London"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>City Code *</Label>
                          <Input
                            value={departurePoint.cityCode}
                            onChange={(e) => updateDeparturePoint(dpIndex, 'cityCode', e.target.value)}
                            placeholder="e.g., LHR"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Country *</Label>
                          <Input
                            value={departurePoint.countryName}
                            onChange={(e) => updateDeparturePoint(dpIndex, 'countryName', e.target.value)}
                            placeholder="e.g., United Kingdom"
                          />
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <Label>Participants</Label>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => addParticipant(dpIndex)}
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add Participant
                          </Button>
                        </div>

                        {departurePoint.participants.map((participant, pIndex) => (
                          <div key={pIndex} className="flex items-center gap-2">
                            <div className="flex-1">
                              <Input
                                value={participant.name}
                                onChange={(e) => updateParticipant(dpIndex, pIndex, 'name', e.target.value)}
                                placeholder="Participant name"
                              />
                            </div>
                            <div className="flex-1">
                              <Input
                                value={participant.email}
                                onChange={(e) => updateParticipant(dpIndex, pIndex, 'email', e.target.value)}
                                placeholder="Participant email"
                                type="email"
                              />
                            </div>
                            {departurePoint.participants.length > 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeParticipant(dpIndex, pIndex)}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  onClick={addDeparturePoint}
                  className="w-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Departure Point
                </Button>
              </div>

              <Separator />

              {/* Security Settings */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <Lock className="w-5 h-5" />
                  Security Settings
                </h3>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Password Protection</Label>
                    <p className="text-sm text-gray-600">
                      Require a password to access this itinerary
                    </p>
                  </div>
                  <Switch
                    checked={passwordProtected}
                    onCheckedChange={setPasswordProtected}
                  />
                </div>

                {passwordProtected && (
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 relative">
                        <Input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter password"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="absolute right-2 top-1/2 transform -translate-y-1/2"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={generatePassword}
                      >
                        Generate
                      </Button>
                    </div>
                    <p className="text-sm text-gray-600">
                      Share this password with your participants to allow access
                    </p>
                  </div>
                )}
              </div>

              <Separator />

              {/* Submit Button */}
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={createItineraryMutation.isPending}
              >
                {createItineraryMutation.isPending && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Create Itinerary
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CreateItineraryForm;