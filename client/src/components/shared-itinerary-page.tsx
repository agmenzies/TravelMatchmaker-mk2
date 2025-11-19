import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRoute } from 'wouter';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Users, MapPin, CheckCircle, Clock, UserPlus, Share2, Lock } from 'lucide-react';

interface Participant {
  id: number;
  name: string;
  email: string;
  anonymousToken: string;
  status: 'invited' | 'identified' | 'booked' | 'not_attending';
  identifiedAt?: string;
  userId?: string;
  bookedAt?: string;
  userFirstName?: string;
  userLastName?: string;
  userEmail?: string;
  userPhone?: string;
}

interface DeparturePoint {
  id: number;
  cityName: string;
  cityCode: string;
  countryName: string;
  participants: Participant[];
}

interface SharedItinerary {
  id: number;
  shareId: string;
  title: string;
  description?: string;
  destinationCity?: string;
  destinationCountry?: string;
  departureDate: string;
  returnDate?: string;
  passwordProtected: boolean;
  organizerName: string;
  organizerEmail: string;
  status: 'planning' | 'confirmed' | 'cancelled';
  departurePoints: DeparturePoint[];
}

interface SharedItineraryPageProps {
  shareToken: string;
}

const SharedItineraryPage: React.FC<SharedItineraryPageProps> = ({ shareToken }) => {
  const [password, setPassword] = useState('');
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  const [identificationForm, setIdentificationForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
  });
  const [statusUpdateForm, setStatusUpdateForm] = useState({
    status: 'invited' as const,
    bookingReference: '',
    notes: '',
  });
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch shared itinerary
  const { data: itineraryData, isLoading, error } = useQuery({
    queryKey: ['shared-itinerary', shareToken],
    queryFn: async () => {
      const response = await fetch(`/api/itinerary/${shareToken}${password ? `?password=${password}` : ''}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch itinerary');
      }
      return response.json();
    },
    enabled: !!shareToken,
  });

  // Identify participant mutation
  const identifyParticipantMutation = useMutation({
    mutationFn: async (data: { participantId: number; userData: any }) => {
      return await apiRequest(`/api/itinerary/${shareToken}/identify/${data.participantId}`, {
        method: 'POST',
        body: data.userData,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shared-itinerary', shareToken] });
      toast({
        title: "Success",
        description: "Participant identified successfully",
      });
      setSelectedParticipant(null);
      setIdentificationForm({ firstName: '', lastName: '', email: '', phone: '' });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to identify participant",
        variant: "destructive",
      });
    },
  });

  // Update participant status mutation
  const updateParticipantMutation = useMutation({
    mutationFn: async (data: { participantId: number; updates: any }) => {
      return await apiRequest(`/api/itinerary/${shareToken}/participant/${data.participantId}`, {
        method: 'PATCH',
        body: data.updates,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['shared-itinerary', shareToken] });
      toast({
        title: "Success",
        description: "Participant status updated successfully",
      });
      setSelectedParticipant(null);
      setStatusUpdateForm({ status: 'invited', bookingReference: '', notes: '' });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update participant status",
        variant: "destructive",
      });
    },
  });

  // Handle password submission
  const handlePasswordSubmit = () => {
    setShowPasswordDialog(false);
    queryClient.invalidateQueries({ queryKey: ['shared-itinerary', shareToken] });
  };

  // Handle participant identification
  const handleIdentifyParticipant = (participant: Participant) => {
    setSelectedParticipant(participant);
    setIdentificationForm({
      firstName: participant.userFirstName || '',
      lastName: participant.userLastName || '',
      email: participant.userEmail || participant.email,
      phone: participant.userPhone || '',
    });
  };

  // Handle status update
  const handleStatusUpdate = (participant: Participant) => {
    setSelectedParticipant(participant);
    setStatusUpdateForm({
      status: participant.status,
      bookingReference: '',
      notes: '',
    });
  };

  // Submit identification
  const submitIdentification = () => {
    if (!selectedParticipant) return;
    
    identifyParticipantMutation.mutate({
      participantId: selectedParticipant.id,
      userData: identificationForm,
    });
  };

  // Submit status update
  const submitStatusUpdate = () => {
    if (!selectedParticipant) return;
    
    updateParticipantMutation.mutate({
      participantId: selectedParticipant.id,
      updates: statusUpdateForm,
    });
  };

  // Get status color
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'invited': return 'bg-yellow-100 text-yellow-800';
      case 'identified': return 'bg-blue-100 text-blue-800';
      case 'booked': return 'bg-green-100 text-green-800';
      case 'not_attending': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  // Get status icon
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'invited': return <Clock className="w-4 h-4" />;
      case 'identified': return <UserPlus className="w-4 h-4" />;
      case 'booked': return <CheckCircle className="w-4 h-4" />;
      case 'not_attending': return <Users className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    const errorMessage = (error as Error).message;
    
    if (errorMessage === 'Invalid password') {
      return (
        <div className="flex items-center justify-center min-h-screen">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lock className="w-5 h-5" />
                Password Protected
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Enter Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter itinerary password"
                />
              </div>
              <Button onClick={handlePasswordSubmit} className="w-full">
                Access Itinerary
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-red-600">{errorMessage}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const itinerary = itineraryData?.itinerary as SharedItinerary;

  if (!itinerary) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Itinerary Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p>The requested itinerary could not be found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalParticipants = itinerary.departurePoints.reduce((sum, dp) => sum + dp.participants.length, 0);
  const identifiedParticipants = itinerary.departurePoints.reduce((sum, dp) => 
    sum + dp.participants.filter(p => p.status === 'identified' || p.status === 'booked').length, 0
  );
  const bookedParticipants = itinerary.departurePoints.reduce((sum, dp) => 
    sum + dp.participants.filter(p => p.status === 'booked').length, 0
  );

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-2xl mb-2">{itinerary.title}</CardTitle>
                <p className="text-gray-600">
                  Organized by {itinerary.organizerName} ({itinerary.organizerEmail})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm">
                  <Share2 className="w-4 h-4 mr-2" />
                  Share
                </Button>
                {itinerary.passwordProtected && (
                  <Badge variant="secondary">
                    <Lock className="w-3 h-3 mr-1" />
                    Protected
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-600" />
                <div>
                  <p className="text-sm text-gray-600">Destination</p>
                  <p className="font-medium">
                    {itinerary.destinationCity}, {itinerary.destinationCountry}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-green-600" />
                <div>
                  <p className="text-sm text-gray-600">Departure</p>
                  <p className="font-medium">
                    {new Date(itinerary.departureDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-600" />
                <div>
                  <p className="text-sm text-gray-600">Participants</p>
                  <p className="font-medium">{totalParticipants} invited</p>
                </div>
              </div>
            </div>
            {itinerary.description && (
              <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                <p className="text-gray-700">{itinerary.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Progress Overview */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-lg">Progress Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{totalParticipants}</div>
                <div className="text-sm text-gray-600">Total Invited</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{identifiedParticipants}</div>
                <div className="text-sm text-gray-600">Confirmed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">{bookedParticipants}</div>
                <div className="text-sm text-gray-600">Booked</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Departure Points and Participants */}
        <div className="space-y-6">
          {itinerary.departurePoints.map((departurePoint) => (
            <Card key={departurePoint.id}>
              <CardHeader>
                <CardTitle className="text-lg">
                  {departurePoint.cityName}, {departurePoint.countryName}
                </CardTitle>
                <p className="text-sm text-gray-600">
                  {departurePoint.participants.length} participant{departurePoint.participants.length !== 1 ? 's' : ''}
                </p>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {departurePoint.participants.map((participant) => (
                    <div key={participant.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(participant.status)}
                          <div>
                            <p className="font-medium">{participant.name}</p>
                            <p className="text-sm text-gray-600">{participant.email}</p>
                          </div>
                        </div>
                        <Badge className={getStatusColor(participant.status)}>
                          {participant.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        {participant.status === 'invited' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleIdentifyParticipant(participant)}
                          >
                            Identify
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleStatusUpdate(participant)}
                        >
                          Update Status
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Participant Identification Dialog */}
        <Dialog open={!!selectedParticipant && selectedParticipant.status === 'invited'} onOpenChange={() => setSelectedParticipant(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Identify Participant</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={identificationForm.firstName}
                  onChange={(e) => setIdentificationForm(prev => ({ ...prev, firstName: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={identificationForm.lastName}
                  onChange={(e) => setIdentificationForm(prev => ({ ...prev, lastName: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={identificationForm.email}
                  onChange={(e) => setIdentificationForm(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone (Optional)</Label>
                <Input
                  id="phone"
                  value={identificationForm.phone}
                  onChange={(e) => setIdentificationForm(prev => ({ ...prev, phone: e.target.value }))}
                />
              </div>
              <Button
                onClick={submitIdentification}
                disabled={identifyParticipantMutation.isPending}
                className="w-full"
              >
                {identifyParticipantMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Identify Participant
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Status Update Dialog */}
        <Dialog open={!!selectedParticipant && selectedParticipant.status !== 'invited'} onOpenChange={() => setSelectedParticipant(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Update Participant Status</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={statusUpdateForm.status} onValueChange={(value: any) => setStatusUpdateForm(prev => ({ ...prev, status: value }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="identified">Identified</SelectItem>
                    <SelectItem value="booked">Booked</SelectItem>
                    <SelectItem value="not_attending">Not Attending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {statusUpdateForm.status === 'booked' && (
                <div className="space-y-2">
                  <Label htmlFor="bookingReference">Booking Reference</Label>
                  <Input
                    id="bookingReference"
                    value={statusUpdateForm.bookingReference}
                    onChange={(e) => setStatusUpdateForm(prev => ({ ...prev, bookingReference: e.target.value }))}
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  value={statusUpdateForm.notes}
                  onChange={(e) => setStatusUpdateForm(prev => ({ ...prev, notes: e.target.value }))}
                />
              </div>
              <Button
                onClick={submitStatusUpdate}
                disabled={updateParticipantMutation.isPending}
                className="w-full"
              >
                {updateParticipantMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Update Status
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default SharedItineraryPage;