
import { Router } from "express";
import { storage } from "../database-storage";
import { requireAuth } from "../auth";

const router = Router();

// User search history endpoints
router.get("/api/user/search-history", requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const history = await storage.getUserSearchHistory(userId);
    res.json(history);
  } catch (error) {
    console.error("Error fetching user search history:", error);
    res.status(500).json({ error: "Failed to fetch search history" });
  }
});

router.post("/api/user/search-history", requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const { searchData, searchResults, title, isFavorite } = req.body;

    // Ensure searchData is properly formatted and not null
    if (!searchData) {
      return res.status(400).json({ error: "Search data is required" });
    }

    const history = await storage.createUserSearchHistory({
      userId,
      searchData: typeof searchData === 'string' ? searchData : JSON.stringify(searchData),
      searchResults: searchResults ? (typeof searchResults === 'string' ? searchResults : JSON.stringify(searchResults)) : null,
      title: title || `Search from ${new Date().toLocaleDateString()}`,
      isFavorite: isFavorite || false
    });

    res.json({ history });
  } catch (error) {
    console.error("Error saving user search history:", error);
    res.status(500).json({ error: "Failed to save search history" });
  }
});

router.put("/api/user/search-history/:id", requireAuth, async (req: any, res) => {
  try {
    const { id } = req.params;
    const { title, isFavorite } = req.body;

    const history = await storage.updateUserSearchHistory(parseInt(id), {
      title,
      isFavorite
    });

    res.json({ history });
  } catch (error) {
    console.error("Error updating user search history:", error);
    res.status(500).json({ error: "Failed to update search history" });
  }
});

router.delete("/api/user/search-history/:id", requireAuth, async (req: any, res) => {
  try {
    const { id } = req.params;
    await storage.deleteUserSearchHistory(parseInt(id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting user search history:", error);
    res.status(500).json({ error: "Failed to delete search history" });
  }
});

router.get("/api/user/shared-trips", requireAuth, async (req: any, res) => {
  try {
    const userId = req.user.id;
    const sharedTrips = await storage.getUserSharedTrips(userId);
    res.json(sharedTrips);
  } catch (error) {
    console.error("Error fetching user shared trips:", error);
    res.status(500).json({ error: "Failed to fetch shared trips" });
  }
});

// Get user's collaborative plans
router.get('/api/user/collaborative-plans', requireAuth, async (req: any, res) => {
  try {
    const plans = await storage.getUserCollaborativePlans(req.user.id);
    res.json(plans);
  } catch (error) {
    console.error('Error fetching user collaborative plans:', error);
    res.status(500).json({ error: 'Failed to fetch collaborative plans' });
  }
});

// Get user's collaborative trips
router.get('/api/user/collaborative-trips', requireAuth, async (req: any, res) => {
  try {
    const userTrips = await storage.getUserCollaborativeTrips(req.user.id);
    res.json(userTrips);
  } catch (error) {
    console.error('Get user trips error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch user trips',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Recent searches endpoints
router.get("/api/search-history/recent", async (req: any, res) => {
  try {
    // For now, return empty array if not authenticated
    if (!req.user || !req.user.id) {
      return res.json([]);
    }

    const userId = req.user.id;
    const recentSearches = await storage.getRecentSearches(userId, 10);

    // Parse the JSON search data properly
    const parsedSearches = recentSearches.map(search => {
      try {
        let searchData = search.searchData;

        // Handle double-encoded JSON
        if (typeof searchData === 'string') {
          const parsed = JSON.parse(searchData);
          // If it's still a string, parse again
          if (typeof parsed === 'string') {
            searchData = JSON.parse(parsed);
          } else {
            searchData = parsed;
          }
        }

        return {
          ...search,
          searchData
        };
      } catch (parseError) {
        console.error("Error parsing search data:", parseError);
        return search;
      }
    });

    res.json(parsedSearches);
  } catch (error) {
    console.error("Error fetching recent searches:", error);
    res.status(500).json({ error: "Failed to fetch recent searches" });
  }
});

// Saved searches endpoints
router.get("/api/saved-searches", async (req: any, res) => {
  try {
    // For now, return empty array if not authenticated
    if (!req.user || !req.user.id) {
      return res.json([]);
    }

    const userId = req.user.id;
    const savedSearches = await storage.getSavedSearches(userId);
    res.json(savedSearches);
  } catch (error) {
    console.error("Error fetching saved searches:", error);
    res.status(500).json({ error: "Failed to fetch saved searches" });
  }
});

router.post("/api/saved-searches", async (req: any, res) => {
  try {
    // Require authentication for saving searches
    if (!req.user || !req.user.id) {
      console.log("❌ Unauthenticated user attempted to save search");
      return res.status(401).json({ error: "Authentication required to save searches" });
    }

    const userId = req.user.id;
    const { title, searchData, searchResults } = req.body;

    console.log(`💾 User ${userId} attempting to save search: "${title}"`);

    if (!title || !searchData) {
      console.log("❌ Missing required fields for save search");
      return res.status(400).json({ error: "Title and search data are required" });
    }

    const savedSearch = await storage.createSavedSearch({
      userId,
      title,
      searchData: typeof searchData === 'string' ? searchData : JSON.stringify(searchData),
      searchResults: searchResults ? (typeof searchResults === 'string' ? searchResults : JSON.stringify(searchResults)) : null,
      isPersonal: true
    });

    console.log(`✅ Successfully saved search for user ${userId}: "${title}"`);
    res.json(savedSearch);
  } catch (error) {
    console.error("❌ Error saving search:", error);
    res.status(500).json({ error: "Failed to save search" });
  }
});

router.put("/api/saved-searches/:id", async (req: any, res) => {
  try {
    // Require authentication for updating searches
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: "Authentication required to update searches" });
    }

    const { id } = req.params;
    const { title } = req.body;

    if (!title) {
      return res.status(400).json({ error: "Title is required" });
    }

    const savedSearch = await storage.updateSavedSearch(parseInt(id), { title });
    res.json(savedSearch);
  } catch (error) {
    console.error("Error updating saved search:", error);
    res.status(500).json({ error: "Failed to update saved search" });
  }
});

router.delete("/api/saved-searches/:id", async (req: any, res) => {
  try {
    // Require authentication for deleting searches
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: "Authentication required to delete searches" });
    }

    const { id } = req.params;
    await storage.deleteSavedSearch(parseInt(id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting saved search:", error);
    res.status(500).json({ error: "Failed to delete saved search" });
  }
});

// Update user preferences (starting point)
router.put('/api/user-preferences/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { preferredStartingPoint } = req.body;

    const updatedUser = await storage.updateUserPreferences(userId, { preferredStartingPoint });
    res.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error('Update user preferences error:', error);
    res.status(500).json({ error: 'Failed to update user preferences' });
  }
});

export default router;
