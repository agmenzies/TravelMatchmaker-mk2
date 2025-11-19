import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, Plane, Hotel, Package } from "lucide-react";

interface BookingConfirmationProps {
  tripTagId: number;
  destinationName: string;
}

export function BookingConfirmation({ tripTagId, destinationName }: BookingConfirmationProps) {
  const [open, setOpen] = useState(false);
  const [bookingType, setBookingType] = useState<'flight' | 'hotel' | 'package'>('flight');
  const [bookingReference, setBookingReference] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [bookingDetails, setBookingDetails] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createBooking = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("/api/trip-bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({
        title: "Booking Confirmed!",
        description: "Your booking has been successfully recorded.",
      });
      setOpen(false);
      resetForm();
      queryClient.invalidateQueries({ queryKey: ["/api/trip-bookings"] });
      
      // Update the trip tag to mark as booked
      updateTripTag.mutate({ id: tripTagId, isBooked: true, bookedAt: new Date().toISOString() });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to confirm booking. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateTripTag = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest(`/api/trip-tags/${data.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isBooked: data.isBooked, bookedAt: data.bookedAt }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trip-tags"] });
    },
  });

  const resetForm = () => {
    setBookingType('flight');
    setBookingReference('');
    setTotalAmount('');
    setCurrency('USD');
    setBookingDetails('');
  };

  const handleSubmit = () => {
    if (!bookingReference) {
      toast({
        title: "Error",
        description: "Please enter a booking reference.",
        variant: "destructive",
      });
      return;
    }

    const data = {
      tripTagId,
      bookingType,
      bookingReference,
      totalAmount: totalAmount || undefined,
      currency: currency || undefined,
      bookingDetails: bookingDetails || undefined,
      confirmationStatus: 'confirmed',
    };

    createBooking.mutate(data);
  };

  const getBookingTypeIcon = () => {
    switch (bookingType) {
      case 'flight':
        return <Plane className="h-4 w-4" />;
      case 'hotel':
        return <Hotel className="h-4 w-4" />;
      case 'package':
        return <Package className="h-4 w-4" />;
      default:
        return <Plane className="h-4 w-4" />;
    }
  };

  const currencyOptions = [
    { value: 'USD', label: 'USD ($)' },
    { value: 'EUR', label: 'EUR (€)' },
    { value: 'GBP', label: 'GBP (£)' },
    { value: 'JPY', label: 'JPY (¥)' },
    { value: 'CAD', label: 'CAD ($)' },
    { value: 'AUD', label: 'AUD ($)' },
    { value: 'CHF', label: 'CHF (CHF)' },
    { value: 'SEK', label: 'SEK (kr)' },
    { value: 'NOK', label: 'NOK (kr)' },
    { value: 'DKK', label: 'DKK (kr)' },
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="default" size="sm">
          <CheckCircle className="h-4 w-4 mr-2" />
          Confirm Booking
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Confirm Booking - {destinationName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="bookingType">Booking Type</Label>
            <Select value={bookingType} onValueChange={(value: any) => setBookingType(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select booking type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="flight">
                  <div className="flex items-center gap-2">
                    <Plane className="h-4 w-4" />
                    Flight
                  </div>
                </SelectItem>
                <SelectItem value="hotel">
                  <div className="flex items-center gap-2">
                    <Hotel className="h-4 w-4" />
                    Hotel
                  </div>
                </SelectItem>
                <SelectItem value="package">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Package Deal
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bookingReference">Booking Reference</Label>
            <Input
              id="bookingReference"
              value={bookingReference}
              onChange={(e) => setBookingReference(e.target.value)}
              placeholder="Enter booking reference number"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <Label htmlFor="totalAmount">Total Amount (Optional)</Label>
              <Input
                id="totalAmount"
                type="number"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger>
                  <SelectValue placeholder="Currency" />
                </SelectTrigger>
                <SelectContent>
                  {currencyOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bookingDetails">Booking Details (Optional)</Label>
            <Textarea
              id="bookingDetails"
              value={bookingDetails}
              onChange={(e) => setBookingDetails(e.target.value)}
              placeholder="Add booking details, flight numbers, hotel name, etc..."
              rows={3}
            />
          </div>

          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={createBooking.isPending}>
              {createBooking.isPending ? "Confirming..." : "Confirm Booking"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}