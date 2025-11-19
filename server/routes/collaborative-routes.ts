
import { Router } from "express";
import { z } from "zod";
import { storage } from "../database-storage";
import { requireAuth } from "../auth";

const router = Router();

const shareSearchSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  creatorVotes: z.record(z.boolean()).optional(),
  searchData: z.object({
    departureCities: z.array(z.object({
      city: z.string(),
      adults: z.number().default(1),
      children: z.number().default(0)
    })),
    hotelBrands: z.array(z.string()).optional(),
    departureDate: z.string(),
    returnDate: z.string().optional(),
    friendTags: z.array(z.object({
      name: z.string(),
      email: z.string()
    })).optional()
  }),
  searchResults: z.any(), // The search results
  createdBy: z.string().optional()
});

const destinationVoteSchema = z.object({
  shareCode: z.string(),
  voterName: z.string().min(1),
  voterEmail: z.string().email(),
  destinationData: z.object({
    cityId: z.number(),
    cityName: z.string(),
    country: z.string().optional(),
    flights: z.array(z.any()).optional(),
    hotels: z.array(z.any()).optional(),
  }),
  voteType: z.enum(['like', 'love', 'maybe', 'dislike', 'thumbs_up']),
  priority: z.number().min(1).max(10).default(5),
  comment: z.string().optional(),
});

// Share search results (Stage 3) - Store complete results in database for cached access
router.post("/api/share", requireAuth, async (req: any, res) => {
  try {
    console.log("💾 Storing search results in database for cached sharing");

    const user = req.user as any;
    
    // Generate unique share code
    const shareCode = `vote-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

    // Ensure departure cities are properly included in search results
    const searchResults = req.body.searchResults || {};
    if (req.body.searchData?.departureCities && !searchResults.departureCities) {
      searchResults.departureCities = req.body.searchData.departureCities.map((cityData: any) => cityData.city || cityData);
    }

    console.log(`📍 Storing departure cities: ${JSON.stringify(searchResults.departureCities)}`);

    // Create collaborative travel plan with cached search data
    const collaborativePlan = await storage.createCollaborativeTravelPlan({
      shareCode,
      initiatorName: user.name || "Trip Organizer",
      initiatorEmail: user.email || null,
      ownerUserId: user.id,  // Associate with authenticated user
      title: req.body.title || "Destination Voting",
      description: req.body.description || "Vote on your preferred destinations",
      searchData: req.body.searchData || {},
      searchResults: searchResults,
      status: "voting",
      selectedDestination: null,
      votingDeadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    });

    // Add organizer as first participant with admin role
    await storage.addTravelPlanMember({
      travelPlanId: collaborativePlan.id,
      friendName: user.name || "Trip Organizer",
      friendEmail: user.email || "organizer@example.com",
      role: "admin",
      profileImageUrl: user.profileImageUrl || null
    });

    // Add friends as travel plan members if provided
    if (req.body.friends && Array.isArray(req.body.friends)) {
      for (const friend of req.body.friends) {
        await storage.addTravelPlanMember({
          travelPlanId: collaborativePlan.id,
          friendName: friend.name,
          friendEmail: friend.email,
          role: "member"
        });
      }
    }

    // Submit creator votes if provided
    if (req.body.creatorVotes && req.body.searchResults?.destinations) {
      const destinations = req.body.searchResults.destinations;
      const creatorVotes = req.body.creatorVotes;

      for (const [cityIdStr, hasVoted] of Object.entries(creatorVotes)) {
        if (hasVoted) {
          const cityId = parseInt(cityIdStr);
          const destination = destinations.find((d: any) => d.city?.id === cityId);

          if (destination) {
            await storage.submitDestinationVote({
              travelPlanId: collaborativePlan.id,
              memberId: null,
              voterName: req.body.initiatorName || "Trip Organizer",
              voterEmail: req.body.initiatorEmail || "organizer@example.com",
              destinationData: {
                cityId: destination.city.id,
                cityName: destination.city.name,
                country: destination.city.country,
                flights: destination.flights || [],
                hotels: destination.hotels || [],
              },
              voteType: 'thumbs_up',
              priority: 5,
              comment: undefined,
            });
          }
        }
      }

      console.log(`✅ Creator votes submitted for ${Object.keys(creatorVotes).length} destinations`);
    }

    console.log(`✅ Shared plan created: ${shareCode} - Search results cached in database`);

    res.json({ shareCode, collaborativePlan });
  } catch (error) {
    console.error("Error creating shared plan:", error);
    res.status(500).json({ error: "Failed to create shared plan" });
  }
});

// Get shared travel plan with cached search results
router.get("/api/share/:shareCode", async (req, res) => {
  try {
    console.log(`🔍 Retrieving cached search results for share code: ${req.params.shareCode}`);

    const { shareCode } = req.params;
    const sharedPlan = await storage.getCollaborativeTravelPlan(shareCode);

    if (!sharedPlan) {
      return res.status(404).json({ error: "Shared plan not found" });
    }

    // Check if plan has expired
    if (sharedPlan.votingDeadline && sharedPlan.votingDeadline < new Date()) {
      return res.status(410).json({ error: "Shared plan has expired" });
    }

    // Get travel plan members and votes
    const members = await storage.getTravelPlanMembers(sharedPlan.id);
    const votes = await storage.getDestinationVotes(sharedPlan.id);

    console.log(`✅ Serving cached results: ${sharedPlan.searchResults?.destinations?.length || 0} destinations from database`);

    res.json({ 
      sharedPlan, 
      members,
      votes,
      // Important: searchResults are served from database cache, not real-time APIs
      isCached: true,
      message: "Results served from database cache for optimal performance"
    });
  } catch (error) {
    console.error("Error fetching shared plan:", error);
    res.status(500).json({ error: "Failed to fetch shared plan" });
  }
});

// Get collaborative trip by share code
router.get('/api/collaborative-trips/:shareCode', async (req, res) => {
  try {
    const { shareCode } = req.params;
    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);

    if (!collaborativePlan) {
      return res.status(404).json({ error: 'Collaborative trip not found' });
    }

    res.json(collaborativePlan);
  } catch (error) {
    console.error('Get collaborative trip error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch collaborative trip',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Submit destination vote
router.post('/api/collaborative-trips/:shareCode/votes', async (req, res) => {
  try {
    const { shareCode } = req.params;
    const { voterName, voterEmail, destinationData, voteType, priority, comment } = req.body;

    // Validate required fields
    if (!voterName || !voterEmail) {
      return res.status(400).json({ 
        error: 'Voter name and email are required',
        details: 'Missing voterName or voterEmail in request body'
      });
    }

    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);

    if (!collaborativePlan) {
      return res.status(404).json({ error: 'Collaborative trip not found' });
    }

    const vote = await storage.submitDestinationVote({
      travelPlanId: collaborativePlan.id,
      voterName: voterName.trim(),
      voterEmail: voterEmail.trim(),
      destinationData,
      voteType,
      priority: priority || 5,
      comment: comment?.trim() || undefined,
    });

    res.json(vote);
  } catch (error) {
    console.error('Submit destination vote error:', error);
    res.status(500).json({ 
      error: 'Failed to submit destination vote',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get destination votes for a collaborative trip
router.get('/api/collaborative-trips/:shareCode/votes', async (req, res) => {
  try {
    const { shareCode } = req.params;
    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);

    if (!collaborativePlan) {
      return res.status(404).json({ error: 'Collaborative trip not found' });
    }

    const votes = await storage.getDestinationVotes(collaborativePlan.id);
    res.json(votes);
  } catch (error) {
    console.error('Get destination votes error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch destination votes',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get trip participants
router.get('/api/collaborative-trips/:shareCode/participants', async (req, res) => {
  try {
    const { shareCode } = req.params;
    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);

    if (!collaborativePlan) {
      return res.status(404).json({ error: 'Collaborative trip not found' });
    }

    const participants = await storage.getTravelPlanMembers(collaborativePlan.id);
    res.json({ participants });
  } catch (error) {
    console.error('Get trip participants error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch trip participants',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Add participant to trip
router.post('/api/collaborative-trips/:shareCode/participants', async (req, res) => {
  try {
    const { shareCode } = req.params;
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Name and email are required' });
    }

    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);

    if (!collaborativePlan) {
      return res.status(404).json({ error: 'Collaborative trip not found' });
    }

    // Check if participant already exists
    const existingParticipants = await storage.getTravelPlanMembers(collaborativePlan.id);
    const existingParticipant = existingParticipants.find(p => p.friendEmail === email);

    if (existingParticipant) {
      return res.status(400).json({ error: 'Participant already joined this trip' });
    }

    // Add participant
    const participant = await storage.addTravelPlanMember({
      travelPlanId: collaborativePlan.id,
      friendName: name,
      friendEmail: email,
      role: 'participant',
      joinedAt: new Date()
    });

    res.json({ participant, message: 'Successfully joined the trip' });
  } catch (error) {
    console.error('Add participant error:', error);
    res.status(500).json({ 
      error: 'Failed to add participant',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Close voting (organizer only)
router.post('/api/collaborative-trips/:shareCode/close-voting', requireAuth, async (req: any, res) => {
  try {
    const { shareCode } = req.params;
    const user = req.user as any;
    
    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);
    if (!collaborativePlan) {
      return res.status(404).json({ error: 'Collaborative trip not found' });
    }

    // Check if user is the organizer
    if (collaborativePlan.ownerUserId !== user.id) {
      return res.status(403).json({ error: 'Only the trip organizer can close voting' });
    }

    // Update trip status to voting_closed
    const updatedPlan = await storage.updateCollaborativeTravelPlan(collaborativePlan.id, {
      status: 'voting_closed',
      votingClosedAt: new Date(),
      votingClosedBy: user.email || user.name
    });

    res.json({ 
      success: true, 
      message: 'Voting has been closed',
      collaborativePlan: updatedPlan 
    });
  } catch (error) {
    console.error('Error closing voting:', error);
    res.status(500).json({ error: 'Failed to close voting' });
  }
});

// Select destination for a collaborative trip
router.post('/api/collaborative-trips/:shareCode/select-destination', requireAuth, async (req: any, res) => {
  try {
    const { shareCode } = req.params;
    const { destination, destinationData } = req.body;
    const selectedDestination = destination || destinationData;
    
    if (!selectedDestination) {
      return res.status(400).json({ error: 'Destination is required' });
    }

    const collaborativePlan = await storage.getCollaborativeTravelPlan(shareCode);
    if (!collaborativePlan) {
      return res.status(404).json({ error: 'Collaborative trip not found' });
    }

    // Check if user is the owner
    if (collaborativePlan.ownerUserId !== req.user.id) {
      return res.status(403).json({ error: 'Only the trip organizer can select destination' });
    }

    // Check if voting is closed
    if (collaborativePlan.status !== 'voting_closed') {
      return res.status(400).json({ error: 'Voting must be closed before selecting destination' });
    }

    const updatedPlan = await storage.selectDestination(shareCode, selectedDestination, req.user.email || req.user.id);
    res.json(updatedPlan);
  } catch (error) {
    console.error('Error selecting destination:', error);
    res.status(500).json({ error: 'Failed to select destination' });
  }
});

export default router;
