import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Clock, MapPin, DollarSign, Users, Plus, Edit2, Trash2, Save, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface ItineraryActivity {
  id?: number;
  type: string;
  title: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  cost?: number;
  currency?: string;
  assignedTo?: string[];
  status: string;
  priority: string;
}

interface ItineraryDay {
  id?: number;
  dayNumber: number;
  date: string;
  notes?: string;
  activities: ItineraryActivity[];
}

interface ItineraryBuilderProps {
  shareCode: string;
  members: Array<{ friendName: string; friendEmail: string }>;
}

export function ItineraryBuilder({ shareCode, members }: ItineraryBuilderProps) {
  const [itinerary, setItinerary] = useState<ItineraryDay[]>([]);
  const [editingActivity, setEditingActivity] = useState<{ dayIndex: number; activityIndex: number } | null>(null);
  const [newActivity, setNewActivity] = useState<ItineraryActivity>({
    type: 'activity',
    title: '',
    description: '',
    startTime: '',
    endTime: '',
    location: '',
    cost: 0,
    currency: 'USD',
    assignedTo: [],
    status: 'planned',
    priority: 'medium'
  });
  const [isAddingActivity, setIsAddingActivity] = useState(false);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch itinerary data
  const { data: itineraryData, isLoading } = useQuery({
    queryKey: [`/api/collaborative-trips/${shareCode}/itinerary`],
    enabled: !!shareCode
  });

  // Save itinerary mutation
  const saveItineraryMutation = useMutation({
    mutationFn: (data: { itinerary: ItineraryDay[] }) => 
      apiRequest(`/api/collaborative-trips/${shareCode}/itinerary`, {
        method: 'POST',
        body: data
      }),
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Itinerary saved successfully!"
      });
      queryClient.invalidateQueries({ queryKey: [`/api/collaborative-trips/${shareCode}/itinerary`] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to save itinerary. Please try again.",
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    if (itineraryData?.itinerary) {
      setItinerary(itineraryData.itinerary);
    }
  }, [itineraryData]);

  const addDay = () => {
    const newDay: ItineraryDay = {
      dayNumber: itinerary.length + 1,
      date: new Date(Date.now() + itinerary.length * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      notes: '',
      activities: []
    };
    setItinerary([...itinerary, newDay]);
  };

  const addActivity = (dayIndex: number) => {
    const updatedItinerary = [...itinerary];
    updatedItinerary[dayIndex].activities.push({
      ...newActivity,
      id: Date.now() // Temporary ID
    });
    setItinerary(updatedItinerary);
    setNewActivity({
      type: 'activity',
      title: '',
      description: '',
      startTime: '',
      endTime: '',
      location: '',
      cost: 0,
      currency: 'USD',
      assignedTo: [],
      status: 'planned',
      priority: 'medium'
    });
    setIsAddingActivity(false);
  };

  const updateActivity = (dayIndex: number, activityIndex: number, activity: ItineraryActivity) => {
    const updatedItinerary = [...itinerary];
    updatedItinerary[dayIndex].activities[activityIndex] = activity;
    setItinerary(updatedItinerary);
    setEditingActivity(null);
  };

  const deleteActivity = (dayIndex: number, activityIndex: number) => {
    const updatedItinerary = [...itinerary];
    updatedItinerary[dayIndex].activities.splice(activityIndex, 1);
    setItinerary(updatedItinerary);
  };

  const saveItinerary = () => {
    saveItineraryMutation.mutate({ itinerary });
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'flight': return '✈️';
      case 'hotel': return '🏨';
      case 'dining': return '🍽️';
      case 'activity': return '🎯';
      case 'transport': return '🚗';
      case 'free-time': return '⏰';
      default: return '📋';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'planned': return 'bg-blue-100 text-blue-800';
      case 'booked': return 'bg-green-100 text-green-800';
      case 'completed': return 'bg-gray-100 text-gray-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Trip Itinerary</CardTitle>
          <CardDescription>Loading itinerary...</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Trip Itinerary
          </CardTitle>
          <CardDescription>
            Plan your trip day by day with activities, bookings, and schedules
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-between items-center mb-6">
            <div className="flex gap-2">
              <Button onClick={addDay} variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                Add Day
              </Button>
              <Button onClick={saveItinerary} disabled={saveItineraryMutation.isPending}>
                <Save className="h-4 w-4 mr-2" />
                {saveItineraryMutation.isPending ? 'Saving...' : 'Save Itinerary'}
              </Button>
            </div>
          </div>

          <Tabs defaultValue="0" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              {itinerary.map((day, index) => (
                <TabsTrigger key={index} value={index.toString()}>
                  Day {day.dayNumber}
                </TabsTrigger>
              ))}
            </TabsList>

            {itinerary.map((day, dayIndex) => (
              <TabsContent key={dayIndex} value={dayIndex.toString()}>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Day {day.dayNumber} - {day.date}
                    </CardTitle>
                    <div className="flex gap-2">
                      <Input
                        type="date"
                        value={day.date}
                        onChange={(e) => {
                          const updatedItinerary = [...itinerary];
                          updatedItinerary[dayIndex].date = e.target.value;
                          setItinerary(updatedItinerary);
                        }}
                        className="w-auto"
                      />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor={`notes-${dayIndex}`}>Day Notes</Label>
                        <Textarea
                          id={`notes-${dayIndex}`}
                          placeholder="Add notes for this day..."
                          value={day.notes || ''}
                          onChange={(e) => {
                            const updatedItinerary = [...itinerary];
                            updatedItinerary[dayIndex].notes = e.target.value;
                            setItinerary(updatedItinerary);
                          }}
                        />
                      </div>

                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <h4 className="font-medium">Activities</h4>
                          <Dialog open={isAddingActivity} onOpenChange={setIsAddingActivity}>
                            <DialogTrigger asChild>
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => setSelectedDayIndex(dayIndex)}
                              >
                                <Plus className="h-4 w-4 mr-2" />
                                Add Activity
                              </Button>
                            </DialogTrigger>
                            <ActivityDialog
                              activity={newActivity}
                              setActivity={setNewActivity}
                              members={members}
                              onSave={() => addActivity(dayIndex)}
                              onCancel={() => setIsAddingActivity(false)}
                              title="Add New Activity"
                            />
                          </Dialog>
                        </div>

                        {day.activities.map((activity, activityIndex) => (
                          <Card key={activityIndex} className="p-4">
                            <div className="flex justify-between items-start">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-lg">{getActivityIcon(activity.type)}</span>
                                  <h5 className="font-medium">{activity.title}</h5>
                                  <Badge className={getStatusColor(activity.status)}>
                                    {activity.status}
                                  </Badge>
                                  <Badge className={getPriorityColor(activity.priority)}>
                                    {activity.priority}
                                  </Badge>
                                </div>
                                {activity.description && (
                                  <p className="text-sm text-gray-600 mb-2">{activity.description}</p>
                                )}
                                <div className="flex gap-4 text-sm text-gray-500">
                                  {activity.startTime && (
                                    <span className="flex items-center gap-1">
                                      <Clock className="h-3 w-3" />
                                      {activity.startTime} - {activity.endTime}
                                    </span>
                                  )}
                                  {activity.location && (
                                    <span className="flex items-center gap-1">
                                      <MapPin className="h-3 w-3" />
                                      {activity.location}
                                    </span>
                                  )}
                                  {activity.cost && (
                                    <span className="flex items-center gap-1">
                                      <DollarSign className="h-3 w-3" />
                                      {activity.cost} {activity.currency}
                                    </span>
                                  )}
                                </div>
                                {activity.assignedTo && activity.assignedTo.length > 0 && (
                                  <div className="flex items-center gap-1 mt-2">
                                    <Users className="h-3 w-3" />
                                    <span className="text-sm text-gray-500">
                                      Assigned to: {activity.assignedTo.join(', ')}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="flex gap-2">
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button variant="ghost" size="sm">
                                      <Edit2 className="h-4 w-4" />
                                    </Button>
                                  </DialogTrigger>
                                  <ActivityDialog
                                    activity={activity}
                                    setActivity={(updatedActivity) => {
                                      updateActivity(dayIndex, activityIndex, updatedActivity);
                                    }}
                                    members={members}
                                    onSave={() => {}}
                                    onCancel={() => {}}
                                    title="Edit Activity"
                                  />
                                </Dialog>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteActivity(dayIndex, activityIndex)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </Card>
                        ))}

                        {day.activities.length === 0 && (
                          <div className="text-center py-8 text-gray-500">
                            No activities planned for this day yet.
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>

          {itinerary.length === 0 && (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 mx-auto text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No itinerary yet</h3>
              <p className="text-gray-600 mb-4">Start planning your trip by adding your first day!</p>
              <Button onClick={addDay}>
                <Plus className="h-4 w-4 mr-2" />
                Add First Day
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface ActivityDialogProps {
  activity: ItineraryActivity;
  setActivity: (activity: ItineraryActivity) => void;
  members: Array<{ friendName: string; friendEmail: string }>;
  onSave: () => void;
  onCancel: () => void;
  title: string;
}

function ActivityDialog({ activity, setActivity, members, onSave, onCancel, title }: ActivityDialogProps) {
  const [localActivity, setLocalActivity] = useState<ItineraryActivity>(activity);

  const handleSave = () => {
    setActivity(localActivity);
    onSave();
  };

  return (
    <DialogContent className="max-w-2xl">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          Add details about this activity including time, location, and assignments.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Type</Label>
            <Select value={localActivity.type} onValueChange={(value) => setLocalActivity({...localActivity, type: value})}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="flight">Flight</SelectItem>
                <SelectItem value="hotel">Accommodation</SelectItem>
                <SelectItem value="dining">Dining</SelectItem>
                <SelectItem value="activity">Activity</SelectItem>
                <SelectItem value="transport">Transport</SelectItem>
                <SelectItem value="free-time">Free Time</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Status</Label>
            <Select value={localActivity.status} onValueChange={(value) => setLocalActivity({...localActivity, status: value})}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="planned">Planned</SelectItem>
                <SelectItem value="booked">Booked</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div>
          <Label>Title</Label>
          <Input
            value={localActivity.title}
            onChange={(e) => setLocalActivity({...localActivity, title: e.target.value})}
            placeholder="Activity title"
          />
        </div>

        <div>
          <Label>Description</Label>
          <Textarea
            value={localActivity.description}
            onChange={(e) => setLocalActivity({...localActivity, description: e.target.value})}
            placeholder="Activity description"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Start Time</Label>
            <Input
              type="time"
              value={localActivity.startTime}
              onChange={(e) => setLocalActivity({...localActivity, startTime: e.target.value})}
            />
          </div>
          <div>
            <Label>End Time</Label>
            <Input
              type="time"
              value={localActivity.endTime}
              onChange={(e) => setLocalActivity({...localActivity, endTime: e.target.value})}
            />
          </div>
        </div>

        <div>
          <Label>Location</Label>
          <Input
            value={localActivity.location}
            onChange={(e) => setLocalActivity({...localActivity, location: e.target.value})}
            placeholder="Location"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Cost</Label>
            <Input
              type="number"
              value={localActivity.cost}
              onChange={(e) => setLocalActivity({...localActivity, cost: parseFloat(e.target.value)})}
              placeholder="0.00"
            />
          </div>
          <div>
            <Label>Currency</Label>
            <Select value={localActivity.currency} onValueChange={(value) => setLocalActivity({...localActivity, currency: value})}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="USD">USD</SelectItem>
                <SelectItem value="EUR">EUR</SelectItem>
                <SelectItem value="GBP">GBP</SelectItem>
                <SelectItem value="JPY">JPY</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div>
          <Label>Priority</Label>
          <Select value={localActivity.priority} onValueChange={(value) => setLocalActivity({...localActivity, priority: value})}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            <X className="h-4 w-4 mr-2" />
            Cancel
          </Button>
          <Button onClick={handleSave}>
            <Save className="h-4 w-4 mr-2" />
            Save
          </Button>
        </div>
      </div>
    </DialogContent>
  );
}