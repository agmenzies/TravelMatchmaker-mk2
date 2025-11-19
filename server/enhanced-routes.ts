import { Router } from 'express';
import { z } from 'zod';
import { enhancedCollaborativeService, createItinerarySchema } from './enhanced-collaborative-service';
import type { Request, Response } from 'express';
import { db, executeWithRetry } from './db';

const router = Router();

// Test endpoint to verify system is working - must come before parameterized routes
router.get('/api/itinerary/test', async (req: Request, res: Response) => {
  try {
    res.json({
      message: 'Enhanced collaborative itinerary system is working!',
      timestamp: new Date().toISOString(),
      status: 'healthy'
    });
  } catch (error) {
    res.status(500).json({
      error: 'Test endpoint failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Create new shared itinerary
router.post('/api/itinerary/create', async (req: Request, res: Response) => {
  try {
    const validatedData = createItinerarySchema.parse(req.body);

    const result = await enhancedCollaborativeService.createItinerary(validatedData);

    res.json({
      success: true,
      itinerary: result.itinerary,
      shareUrl: result.shareUrl,
      organizer: result.organizer,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: error.errors,
      });
    }

    console.error('Error creating itinerary:', error);
    res.status(500).json({
      error: 'Failed to create itinerary',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get shared itinerary by token
router.get('/api/itinerary/:shareToken', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const { password } = req.query;

    // Simple validation first
    if (!shareToken || typeof shareToken !== 'string') {
      return res.status(400).json({
        error: 'Invalid share token',
      });
    }

    const result = await enhancedCollaborativeService.getSharedItinerary(
      shareToken, 
      password as string
    );

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Itinerary not found') {
      return res.status(404).json({
        error: 'Itinerary not found',
      });
    }

    if (error instanceof Error && error.message === 'Invalid password') {
      return res.status(401).json({
        error: 'Invalid password',
      });
    }

    console.error('Error getting itinerary:', error);
    res.status(500).json({
      error: 'Failed to get itinerary',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Identify participant and link to user
router.post('/api/itinerary/:shareToken/identify/:participantId', async (req: Request, res: Response) => {
  try {
    const { participantId } = req.params;
    const validatedData = enhancedCollaborativeService.identifyGuestUserSchema.parse(req.body);

    const result = await enhancedCollaborativeService.identifyParticipant(
      parseInt(participantId),
      validatedData
    );

    res.json({
      success: true,
      participant: result.participant,
      user: result.user,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: error.errors,
      });
    }

    console.error('Error identifying participant:', error);
    res.status(500).json({
      error: 'Failed to identify participant',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Update participant status (booking, opt-out, etc.)
router.patch('/api/itinerary/:shareToken/participant/:participantId', async (req: Request, res: Response) => {
  try {
    const { participantId } = req.params;
    const validatedData = enhancedCollaborativeService.updateParticipantStatusSchema.parse(req.body);

    const result = await enhancedCollaborativeService.updateParticipantStatus(
      parseInt(participantId),
      validatedData
    );

    res.json({
      success: true,
      participant: result,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Invalid request data',
        details: error.errors,
      });
    }

    console.error('Error updating participant:', error);
    res.status(500).json({
      error: 'Failed to update participant',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get participation statistics
router.get('/api/itinerary/:shareToken/stats', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;

    if (!shareToken || typeof shareToken !== 'string') {
      return res.status(400).json({
        error: 'Invalid share token',
      });
    }

    // First get the itinerary
    const itinerary = await enhancedCollaborativeService.getSharedItinerary(shareToken);

    if (!itinerary.itinerary) {
      return res.status(404).json({
        error: 'Itinerary not found',
      });
    }

    const stats = await enhancedCollaborativeService.getParticipationStats(
      itinerary.itinerary.id
    );

    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    console.error('Error getting participation stats:', error);
    res.status(500).json({
      error: 'Failed to get participation stats',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});



// Search destinations reachable from all departure points via direct flights
router.post('/api/itinerary/:shareToken/search-destinations', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const { departureDate, returnDate } = req.body;

    if (!shareToken || typeof shareToken !== 'string') {
      return res.status(400).json({
        error: 'Invalid share token',
      });
    }

    const result = await enhancedCollaborativeService.searchDestinations(
      shareToken,
      departureDate,
      returnDate
    );

    res.json({
      success: true,
      destinations: result.destinations,
      totalFound: result.totalFound,
    });
  } catch (error) {
    console.error('Error searching destinations:', error);
    res.status(500).json({
      error: 'Failed to search destinations',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Vote on destination
router.post('/api/itinerary/:shareToken/vote', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const { participantId, destinationCity, destinationCountry, voteType } = req.body;

    if (!shareToken || typeof shareToken !== 'string') {
      return res.status(400).json({
        error: 'Invalid share token',
      });
    }

    const result = await enhancedCollaborativeService.submitDestinationVote(
      shareToken,
      participantId,
      destinationCity,
      destinationCountry,
      voteType
    );

    res.json({
      success: true,
      vote: result,
    });
  } catch (error) {
    console.error('Error submitting vote:', error);
    res.status(500).json({
      error: 'Failed to submit vote',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Get voting results
router.get('/api/itinerary/:shareToken/votes', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;

    if (!shareToken || typeof shareToken !== 'string') {
      return res.status(400).json({
        error: 'Invalid share token',
      });
    }

    const result = await enhancedCollaborativeService.getVotingResults(shareToken);

    res.json({
      success: true,
      votes: result.votes,
      summary: result.summary,
    });
  } catch (error) {
    console.error('Error getting votes:', error);
    res.status(500).json({
      error: 'Failed to get votes',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Book flight via Trip.com
router.post('/api/itinerary/:shareToken/book-flight', async (req: Request, res: Response) => {
  try {
    const { shareToken } = req.params;
    const { participantId, departureCity, destinationCity, departureDate, returnDate } = req.body;

    if (!shareToken || typeof shareToken !== 'string') {
      return res.status(400).json({
        error: 'Invalid share token',
      });
    }

    const result = await enhancedCollaborativeService.createFlightBookingUrl(
      shareToken,
      participantId,
      departureCity,
      destinationCity,
      departureDate,
      returnDate
    );

    res.json({
      success: true,
      bookingUrl: result.bookingUrl,
      trackingId: result.trackingId,
    });
  } catch (error) {
    console.error('Error creating booking URL:', error);
    res.status(500).json({
      error: 'Failed to create booking URL',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    await executeWithRetry(async () => {
      const result = await db.execute('SELECT 1 as health_check, NOW() as timestamp');
      return result;
    });

    res.json({ 
      status: 'healthy', 
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Health check failed:', error);
    res.status(503).json({ 
      status: 'unhealthy', 
      database: 'disconnected',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

export default router;