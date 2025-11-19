import { useState } from 'react';
import { X, Users, Mail, Phone, Calendar, Heart, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

interface Friend {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

interface ShareTripModalProps {
  isOpen: boolean;
  onClose: () => void;
  searchData: any;
  searchResults: any;
  onShare: (shareData: any) => void;
}

export default function ShareTripModal({ isOpen, onClose, searchData, searchResults, onShare }: ShareTripModalProps) {
  const [step, setStep] = useState(1);
  const [tripTitle, setTripTitle] = useState('');
  const [description, setDescription] = useState('');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [newFriend, setNewFriend] = useState({ name: '', email: '', phone: '' });
  const [votingDeadline, setVotingDeadline] = useState('');
  const [initiatorName, setInitiatorName] = useState('');
  const [initiatorEmail, setInitiatorEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const addFriend = () => {
    if (newFriend.name && newFriend.email) {
      setFriends([...friends, { ...newFriend, id: Date.now().toString() }]);
      setNewFriend({ name: '', email: '', phone: '' });
    }
  };

  const removeFriend = (id: string) => {
    setFriends(friends.filter(f => f.id !== id));
  };

  const handleShare = async () => {
    setIsLoading(true);
    
    const shareData = {
      title: tripTitle,
      description,
      initiatorName,
      initiatorEmail,
      friends,
      votingDeadline: votingDeadline ? new Date(votingDeadline) : null,
      searchData,
      searchResults
    };

    try {
      await onShare(shareData);
    } catch (error) {
      console.error('Error sharing trip:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Share Your Trip</h2>
              <p className="text-gray-600 mt-1">Collaborate with friends on your travel plans</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          
          {/* Progress Steps */}
          <div className="flex items-center mt-6 space-x-4">
            {[1, 2, 3].map((stepNumber) => (
              <React.Fragment key={stepNumber}>
                <div className={`flex items-center justify-center w-8 h-8 rounded-full ${
                  step >= stepNumber ? 'bg-electric-blue text-white' : 'bg-gray-200 text-gray-600'
                }`}>
                  {stepNumber}
                </div>
                {stepNumber < 3 && (
                  <div className={`flex-1 h-1 ${
                    step > stepNumber ? 'bg-electric-blue' : 'bg-gray-200'
                  }`} />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>

        <div className="p-6">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Trip Details</h3>
                
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="tripTitle" className="text-sm font-medium text-gray-700">
                      Trip Title *
                    </Label>
                    <Input
                      id="tripTitle"
                      value={tripTitle}
                      onChange={(e) => setTripTitle(e.target.value)}
                      placeholder="e.g., Summer Europe Adventure"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="description" className="text-sm font-medium text-gray-700">
                      Description
                    </Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Tell your friends about this amazing trip..."
                      rows={3}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="initiatorName" className="text-sm font-medium text-gray-700">
                      Your Name *
                    </Label>
                    <Input
                      id="initiatorName"
                      value={initiatorName}
                      onChange={(e) => setInitiatorName(e.target.value)}
                      placeholder="Your full name"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <Label htmlFor="initiatorEmail" className="text-sm font-medium text-gray-700">
                      Your Email *
                    </Label>
                    <Input
                      id="initiatorEmail"
                      type="email"
                      value={initiatorEmail}
                      onChange={(e) => setInitiatorEmail(e.target.value)}
                      placeholder="your.email@example.com"
                      className="mt-1"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={() => setStep(2)}
                  disabled={!tripTitle || !initiatorName || !initiatorEmail}
                  className="bg-electric-blue hover:bg-blue-600 text-white px-8"
                >
                  Next: Add Friends
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  <Users className="inline-block mr-2 h-5 w-5" />
                  Invite Friends
                </h3>
                
                <Card className="mb-4">
                  <CardHeader>
                    <CardTitle className="text-base">Add New Friend</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="friendName" className="text-sm font-medium text-gray-700">
                          Name *
                        </Label>
                        <Input
                          id="friendName"
                          value={newFriend.name}
                          onChange={(e) => setNewFriend({...newFriend, name: e.target.value})}
                          placeholder="Friend's name"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label htmlFor="friendEmail" className="text-sm font-medium text-gray-700">
                          Email *
                        </Label>
                        <Input
                          id="friendEmail"
                          type="email"
                          value={newFriend.email}
                          onChange={(e) => setNewFriend({...newFriend, email: e.target.value})}
                          placeholder="friend@example.com"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <Label htmlFor="friendPhone" className="text-sm font-medium text-gray-700">
                          Phone (optional)
                        </Label>
                        <Input
                          id="friendPhone"
                          value={newFriend.phone}
                          onChange={(e) => setNewFriend({...newFriend, phone: e.target.value})}
                          placeholder="Phone number"
                          className="mt-1"
                        />
                      </div>
                    </div>
                    <Button
                      onClick={addFriend}
                      disabled={!newFriend.name || !newFriend.email}
                      className="mt-4 bg-emerald-green hover:bg-green-600 text-white"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Friend
                    </Button>
                  </CardContent>
                </Card>

                {friends.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-3">
                      Friends to Invite ({friends.length})
                    </h4>
                    <div className="space-y-2">
                      {friends.map((friend) => (
                        <div key={friend.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-vibrant-purple text-white rounded-full flex items-center justify-center font-medium">
                              {friend.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{friend.name}</p>
                              <p className="text-sm text-gray-600">{friend.email}</p>
                              {friend.phone && (
                                <p className="text-xs text-gray-500">{friend.phone}</p>
                              )}
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFriend(friend.id)}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => setStep(1)}
                  className="px-8"
                >
                  Back
                </Button>
                <Button
                  onClick={() => setStep(3)}
                  className="bg-electric-blue hover:bg-blue-600 text-white px-8"
                >
                  Next: Voting Settings
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  <Heart className="inline-block mr-2 h-5 w-5" />
                  Voting & Collaboration
                </h3>
                
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Voting Settings</CardTitle>
                    <CardDescription>
                      Set up how your friends will vote on destinations
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="votingDeadline" className="text-sm font-medium text-gray-700">
                          Voting Deadline (optional)
                        </Label>
                        <Input
                          id="votingDeadline"
                          type="datetime-local"
                          value={votingDeadline}
                          onChange={(e) => setVotingDeadline(e.target.value)}
                          className="mt-1"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          Leave empty for open-ended voting
                        </p>
                      </div>

                      <div className="bg-blue-50 p-4 rounded-lg">
                        <h4 className="font-medium text-blue-900 mb-2">How it works:</h4>
                        <ul className="text-sm text-blue-800 space-y-1">
                          <li>• Friends receive email invitations with a unique link</li>
                          <li>• They can view all destination options and vote</li>
                          <li>• Vote types: Love, Like, Maybe, or Pass</li>
                          <li>• Everyone can see voting results and add comments</li>
                          <li>• Track who clicks "Book Flight" and confirm bookings</li>
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Trip Summary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Trip Title:</span>
                        <span className="font-medium">{tripTitle}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Organizer:</span>
                        <span className="font-medium">{initiatorName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Friends Invited:</span>
                        <span className="font-medium">{friends.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Destinations:</span>
                        <span className="font-medium">{searchResults?.totalResults || 0}</span>
                      </div>
                      {votingDeadline && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Voting Deadline:</span>
                          <span className="font-medium">
                            {new Date(votingDeadline).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => setStep(2)}
                  className="px-8"
                >
                  Back
                </Button>
                <Button
                  onClick={handleShare}
                  disabled={isLoading}
                  className="bg-gradient-to-r from-electric-blue to-vibrant-purple text-white px-8"
                >
                  {isLoading ? 'Creating Trip...' : 'Share Trip'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}