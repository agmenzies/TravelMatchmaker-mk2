import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { CalendarDays, MapPin, Clock, User, Check, X, Edit } from 'lucide-react';
import { format } from 'date-fns';

interface ConfirmedItineraryProps {
  travelPlanId: number;
  isOrganizer: boolean;
  currentUser?: {
    name: string;
    email: string;
  };
}

interface ItineraryConfirmation {
  id: number;
  travelPlanId: number;
  finalDestination: any;
  bookingDeadline: string;
  organizerNotes: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface ParticipantBooking {
  id: number;
  travelPlanId: number;
  participantName: string;
  participantEmail: string;
  startingPoint: string;
  flightConfirmation: any;
  hotelConfirmation: any | null;
  attendanceConfirmed: boolean;
  notes: string | null;
  bookingStatus: string;
  createdAt: string;
  updatedAt: string;
}

export default function ConfirmedItinerary({ travelPlanId, isOrganizer, currentUser }: ConfirmedItineraryProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditingItinerary, setIsEditingItinerary] = useState(false);
  const [editingBooking, setEditingBooking] = useState<number | null>(null);
  const [bookingDeadline, setBookingDeadline] = useState('');
  const [organizerNotes, setOrganizerNotes] = useState('');
  const [flightNumber, setFlightNumber] = useState('');
  const [departureCity, setDepartureCity] = useState('');
  const [bookingNotes, setBookingNotes] = useState('');
  const [attendanceConfirmed, setAttendanceConfirmed] = useState(false);

  // Fetch confirmed itinerary
  const { data: itinerary, isLoading: itineraryLoading } = useQuery({
    queryKey: [`/api/confirmed-itinerary/${travelPlanId}`],
    enabled: !!travelPlanId,
  });

  // Fetch participant bookings
  const { data: bookings = [], isLoading: bookingsLoading } = useQuery({
    queryKey: [`/api/participant-bookings/${travelPlanId}`],
    enabled: !!travelPlanId,
  });

  // Create itinerary confirmation mutation
  const createItineraryMutation = useMutation({
    mutationFn: async (data: { finalDestination: any; bookingDeadline: string; organizerNotes?: string }) => {
      const response = await fetch('/api/confirmed-itinerary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          travelPlanId,
          ...data,
          status: 'confirmed'
        }),
      });
      if (!response.ok) throw new Error('Failed to create itinerary');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/confirmed-itinerary/${travelPlanId}`] });
      toast({ title: 'Itinerary confirmed successfully!' });
      setIsEditingItinerary(false);
    },
    onError: () => {
      toast({ title: 'Failed to confirm itinerary', variant: 'destructive' });
    },
  });

  // Update itinerary confirmation mutation
  const updateItineraryMutation = useMutation({
    mutationFn: async (data: { bookingDeadline?: string; organizerNotes?: string; status?: string }) => {
      const response = await fetch(`/api/confirmed-itinerary/${travelPlanId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update itinerary');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/confirmed-itinerary/${travelPlanId}`] });
      toast({ title: 'Itinerary updated successfully!' });
      setIsEditingItinerary(false);
    },
    onError: () => {
      toast({ title: 'Failed to update itinerary', variant: 'destructive' });
    },
  });

  // Create participant booking mutation
  const createBookingMutation = useMutation({
    mutationFn: async (data: {
      participantName: string;
      participantEmail: string;
      startingPoint: string;
      flightConfirmation: any;
      attendanceConfirmed: boolean;
      notes?: string;
    }) => {
      const response = await fetch('/api/participant-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          travelPlanId,
          ...data,
          bookingStatus: 'confirmed'
        }),
      });
      if (!response.ok) throw new Error('Failed to create booking');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/participant-bookings/${travelPlanId}`] });
      toast({ title: 'Booking confirmed successfully!' });
      resetBookingForm();
    },
    onError: () => {
      toast({ title: 'Failed to confirm booking', variant: 'destructive' });
    },
  });

  // Update participant booking mutation
  const updateBookingMutation = useMutation({
    mutationFn: async (data: { id: number; updates: any }) => {
      const response = await fetch(`/api/participant-bookings/${data.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data.updates),
      });
      if (!response.ok) throw new Error('Failed to update booking');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/participant-bookings/${travelPlanId}`] });
      toast({ title: 'Booking updated successfully!' });
      setEditingBooking(null);
      resetBookingForm();
    },
    onError: () => {
      toast({ title: 'Failed to update booking', variant: 'destructive' });
    },
  });

  useEffect(() => {
    if (itinerary) {
      setBookingDeadline(itinerary.bookingDeadline ? format(new Date(itinerary.bookingDeadline), 'yyyy-MM-dd\'T\'HH:mm') : '');
      setOrganizerNotes(itinerary.organizerNotes || '');
    }
  }, [itinerary]);

  const resetBookingForm = () => {
    setFlightNumber('');
    setDepartureCity('');
    setBookingNotes('');
    setAttendanceConfirmed(false);
  };

  const handleCreateItinerary = () => {
    if (!bookingDeadline) {
      toast({ title: 'Please set a booking deadline', variant: 'destructive' });
      return;
    }

    createItineraryMutation.mutate({
      finalDestination: { name: 'Selected Destination' }, // This should come from the travel plan
      bookingDeadline: new Date(bookingDeadline).toISOString(),
      organizerNotes: organizerNotes || undefined,
    });
  };

  const handleUpdateItinerary = () => {
    updateItineraryMutation.mutate({
      bookingDeadline: bookingDeadline ? new Date(bookingDeadline).toISOString() : undefined,
      organizerNotes: organizerNotes || undefined,
    });
  };

  const handleCreateBooking = () => {
    if (!currentUser || !flightNumber || !departureCity) {
      toast({ title: 'Please fill in all required fields', variant: 'destructive' });
      return;
    }

    createBookingMutation.mutate({
      participantName: currentUser.name,
      participantEmail: currentUser.email,
      startingPoint: departureCity,
      flightConfirmation: {
        flightNumber,
        departureCity,
      },
      attendanceConfirmed,
      notes: bookingNotes || undefined,
    });
  };

  const handleUpdateBooking = (bookingId: number) => {
    updateBookingMutation.mutate({
      id: bookingId,
      updates: {
        flightConfirmation: {
          flightNumber,
          departureCity,
        },
        attendanceConfirmed,
        notes: bookingNotes || undefined,
      },
    });
  };

  if (itineraryLoading || bookingsLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Confirmed Itinerary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground">Loading...</div>
        </CardContent>
      </Card>
    );
  }

  if (!itinerary && !isOrganizer) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Confirmed Itinerary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-muted-foreground">
            No confirmed itinerary yet. The organizer will lock in the final plans.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5" />
            Confirmed Itinerary
          </CardTitle>
          {isOrganizer && (
            <div className="flex gap-2">
              {!itinerary ? (
                <Button onClick={() => setIsEditingItinerary(true)}>
                  Lock Final Plans
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setIsEditingItinerary(true)}>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Plans
                </Button>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent>
          {itinerary ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-muted-foreground" />
                <span className="font-medium">
                  {itinerary.finalDestination?.name || 'Selected Destination'}
                </span>
                <Badge variant={itinerary.status === 'confirmed' ? 'default' : 'secondary'}>
                  {itinerary.status}
                </Badge>
              </div>
              
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <span>
                  Booking Deadline: {format(new Date(itinerary.bookingDeadline), 'PPP p')}
                </span>
              </div>

              {itinerary.organizerNotes && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Organizer Notes:</p>
                  <p>{itinerary.organizerNotes}</p>
                </div>
              )}
            </div>
          ) : isEditingItinerary ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="deadline">Booking Deadline</Label>
                <Input
                  id="deadline"
                  type="datetime-local"
                  value={bookingDeadline}
                  onChange={(e) => setBookingDeadline(e.target.value)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="notes">Organizer Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Add any special instructions or notes for participants..."
                  value={organizerNotes}
                  onChange={(e) => setOrganizerNotes(e.target.value)}
                />
              </div>
              
              <div className="flex gap-2">
                <Button onClick={handleCreateItinerary}>
                  Lock Final Plans
                </Button>
                <Button variant="outline" onClick={() => setIsEditingItinerary(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center text-muted-foreground">
              Click "Lock Final Plans" to confirm this itinerary and set booking deadlines.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Participant Bookings */}
      {itinerary && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Participant Bookings ({bookings.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="bookings" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="bookings">All Bookings</TabsTrigger>
                <TabsTrigger value="my-booking">My Booking</TabsTrigger>
              </TabsList>
              
              <TabsContent value="bookings" className="space-y-4">
                {bookings.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    No bookings confirmed yet.
                  </div>
                ) : (
                  bookings.map((booking: ParticipantBooking) => (
                    <div key={booking.id} className="border rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className="font-medium">{booking.participantName}</div>
                          <Badge variant={booking.attendanceConfirmed ? 'default' : 'secondary'}>
                            {booking.attendanceConfirmed ? 'Confirmed' : 'Pending'}
                          </Badge>
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {booking.participantEmail}
                        </div>
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-muted-foreground" />
                          <span>From: {booking.startingPoint}</span>
                        </div>
                        
                        {booking.flightConfirmation && (
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground">Flight:</span>
                            <span>{booking.flightConfirmation.flightNumber}</span>
                          </div>
                        )}
                        
                        {booking.notes && (
                          <div className="text-muted-foreground">
                            Notes: {booking.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>
              
              <TabsContent value="my-booking" className="space-y-4">
                {currentUser ? (
                  <div>
                    {bookings.find(b => b.participantEmail === currentUser.email) ? (
                      <div className="space-y-4">
                        <div className="text-green-600 font-medium">
                          ✓ Your booking is confirmed
                        </div>
                        <Button
                          variant="outline"
                          onClick={() => {
                            const myBooking = bookings.find(b => b.participantEmail === currentUser.email);
                            if (myBooking) {
                              setEditingBooking(myBooking.id);
                              setFlightNumber(myBooking.flightConfirmation?.flightNumber || '');
                              setDepartureCity(myBooking.startingPoint);
                              setBookingNotes(myBooking.notes || '');
                              setAttendanceConfirmed(myBooking.attendanceConfirmed);
                            }
                          }}
                        >
                          Edit My Booking
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="text-amber-600 font-medium">
                          Please confirm your booking details
                        </div>
                        
                        <div className="space-y-3">
                          <div className="space-y-2">
                            <Label htmlFor="flightNumber">Flight Number</Label>
                            <Input
                              id="flightNumber"
                              placeholder="e.g., BA123"
                              value={flightNumber}
                              onChange={(e) => setFlightNumber(e.target.value)}
                            />
                          </div>
                          
                          <div className="space-y-2">
                            <Label htmlFor="departureCity">Departure City</Label>
                            <Input
                              id="departureCity"
                              placeholder="e.g., London"
                              value={departureCity}
                              onChange={(e) => setDepartureCity(e.target.value)}
                            />
                          </div>
                          
                          <div className="space-y-2">
                            <Label htmlFor="bookingNotes">Additional Notes (Optional)</Label>
                            <Textarea
                              id="bookingNotes"
                              placeholder="Any special requirements or notes..."
                              value={bookingNotes}
                              onChange={(e) => setBookingNotes(e.target.value)}
                            />
                          </div>
                          
                          <div className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              id="attendance"
                              checked={attendanceConfirmed}
                              onChange={(e) => setAttendanceConfirmed(e.target.checked)}
                            />
                            <Label htmlFor="attendance">
                              I confirm my attendance on this trip
                            </Label>
                          </div>
                          
                          <div className="flex gap-2">
                            <Button 
                              onClick={editingBooking ? () => handleUpdateBooking(editingBooking) : handleCreateBooking}
                              disabled={createBookingMutation.isPending || updateBookingMutation.isPending}
                            >
                              {editingBooking ? 'Update Booking' : 'Confirm Booking'}
                            </Button>
                            {editingBooking && (
                              <Button 
                                variant="outline" 
                                onClick={() => {
                                  setEditingBooking(null);
                                  resetBookingForm();
                                }}
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground py-8">
                    Please sign in to confirm your booking.
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Edit Itinerary Dialog */}
      {isEditingItinerary && itinerary && (
        <Dialog open={isEditingItinerary} onOpenChange={setIsEditingItinerary}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Confirmed Itinerary</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit-deadline">Booking Deadline</Label>
                <Input
                  id="edit-deadline"
                  type="datetime-local"
                  value={bookingDeadline}
                  onChange={(e) => setBookingDeadline(e.target.value)}
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit-notes">Organizer Notes</Label>
                <Textarea
                  id="edit-notes"
                  placeholder="Add any special instructions or notes for participants..."
                  value={organizerNotes}
                  onChange={(e) => setOrganizerNotes(e.target.value)}
                />
              </div>
              
              <div className="flex gap-2">
                <Button onClick={handleUpdateItinerary}>
                  Update Itinerary
                </Button>
                <Button variant="outline" onClick={() => setIsEditingItinerary(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}