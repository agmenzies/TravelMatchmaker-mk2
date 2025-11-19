import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import { Strategy as MicrosoftStrategy } from 'passport-microsoft';
import session from 'express-session';
import connectPg from 'connect-pg-simple';
import { storage } from './database-storage';
import type { Express } from 'express';

// Initialize session store
const PgStore = connectPg(session);

export function setupAuth(app: Express) {
  // Session configuration
  app.use(session({
    store: new PgStore({
      conString: process.env.DATABASE_URL,
      createTableIfMissing: true,
      tableName: 'sessions',
    }),
    secret: process.env.SESSION_SECRET || 'your-secret-key-here',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set to false for development on HTTP
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  }));

  // Initialize passport
  app.use(passport.initialize());
  app.use(passport.session());

  // Generic OAuth handler
  async function handleOAuthLogin(provider: string, profile: any, done: any) {
    try {
      // Check if user exists with this provider
      let user = await storage.getUserByProviderId(provider, profile.id);

      if (!user) {
        // Check if user exists with another provider using the same email
        const email = profile.emails?.[0]?.value;
        if (email) {
          const existingUser = await storage.getUserByEmail(email);
          if (existingUser) {
            return done(new Error(`Account already exists with ${existingUser.provider} provider. Please sign in with ${existingUser.provider} instead.`), null);
          }
        }

        // Create new user
        const profileImageUrl = profile.photos?.[0]?.value || profile.profileUrl || null;
        console.log(`Creating new ${provider} user with profile image:`, profileImageUrl);
        
        user = await storage.createUser({
          id: `${provider}_${profile.id}`,
          email: email || null,
          firstName: profile.name?.givenName || profile.first_name || profile.name?.familyName?.split(' ')[0] || null,
          lastName: profile.name?.familyName || profile.last_name || profile.name?.familyName?.split(' ').slice(1).join(' ') || null,
          profileImageUrl: profileImageUrl,
          provider: provider,
          providerId: profile.id,
        });
      } else {
        // Update existing user's profile image if not set
        const profileImageUrl = profile.photos?.[0]?.value || profile.profileUrl || null;
        if (!user.profileImageUrl && profileImageUrl) {
          console.log(`Updating existing ${provider} user with profile image:`, profileImageUrl);
          user = await storage.updateUser(user.id, { profileImageUrl });
        }
      }

      return done(null, user);
    } catch (error) {
      return done(error, null);
    }
  }

  // Google OAuth strategy
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    callbackURL: "/api/auth/google/callback"
  }, async (accessToken, refreshToken, profile, done) => {
    return handleOAuthLogin('google', profile, done);
  }));

  // Facebook OAuth strategy (only if credentials are provided)
  if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
    passport.use(new FacebookStrategy({
      clientID: process.env.FACEBOOK_APP_ID,
      clientSecret: process.env.FACEBOOK_APP_SECRET,
      callbackURL: "/api/auth/facebook/callback",
      profileFields: ['id', 'emails', 'name', 'picture.type(large)']
    }, async (accessToken, refreshToken, profile, done) => {
      return handleOAuthLogin('facebook', profile, done);
    }));
  }

  // Microsoft OAuth strategy (only if credentials are provided)
  if (process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET) {
    const baseUrl = process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : 'http://localhost:5000';
    passport.use(new MicrosoftStrategy({
      clientID: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
      callbackURL: `${baseUrl}/api/auth/microsoft/callback`,
      scope: ['user.read']
    }, async (accessToken: string, refreshToken: string, profile: any, done: any) => {
      return handleOAuthLogin('microsoft', profile, done);
    }));
  }

  // Serialize user for session
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  // Deserialize user from session
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUserById(id);
      if (!user) {
        console.log(`User not found for ID: ${id}`);
        return done(null, null);
      }
      done(null, user);
    } catch (error) {
      console.error("Error deserializing user:", error);
      done(error, null);
    }
  });

  // Auth routes
  // Google OAuth routes
  app.get('/api/auth/google',
    passport.authenticate('google', { scope: ['profile', 'email'] })
  );

  app.get('/api/auth/google/callback',
    passport.authenticate('google', { failureRedirect: '/?error=google_auth_failed' }),
    (req, res) => {
      res.redirect('/');
    }
  );

  // Facebook OAuth routes
  app.get('/api/auth/facebook',
    passport.authenticate('facebook', { scope: ['email'] })
  );

  app.get('/api/auth/facebook/callback',
    passport.authenticate('facebook', { failureRedirect: '/?error=facebook_auth_failed' }),
    (req, res) => {
      res.redirect('/');
    }
  );

  // Microsoft OAuth routes
  app.get('/api/auth/microsoft',
    passport.authenticate('microsoft')
  );

  app.get('/api/auth/microsoft/callback',
    passport.authenticate('microsoft', { failureRedirect: '/?error=microsoft_auth_failed' }),
    (req, res) => {
      res.redirect('/');
    }
  );

  app.get('/api/auth/logout', (req, res) => {
    req.logout(() => {
      res.redirect('/');
    });
  });

  app.get('/api/auth/user', (req, res) => {
    if (req.isAuthenticated()) {
      res.json(req.user);
    } else {
      res.status(401).json({ error: 'Not authenticated' });
    }
  });

  // Get available OAuth providers
  app.get('/api/auth/providers', (req, res) => {
    const providers = {
      google: {
        enabled: true,
        displayName: 'Google',
        color: 'bg-blue-600 hover:bg-blue-700',
        authUrl: '/api/auth/google'
      },
      facebook: {
        enabled: !!(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
        displayName: process.env.FACEBOOK_APP_ID ? 'Facebook' : 'Facebook (coming soon)',
        color: process.env.FACEBOOK_APP_ID ? 'bg-blue-700 hover:bg-blue-800' : 'bg-gray-300',
        authUrl: '/api/auth/facebook'
      },
      microsoft: {
        enabled: !!(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET),
        displayName: process.env.MICROSOFT_CLIENT_ID ? 'Microsoft' : 'Microsoft (Setup Required)',
        color: process.env.MICROSOFT_CLIENT_ID ? 'bg-gray-800 hover:bg-gray-900' : 'bg-gray-300',
        authUrl: '/api/auth/microsoft'
      }
    };
    
    res.json(providers);
  });

  // Update user preferences
  app.patch('/api/auth/user/preferences', async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    try {
      const { preferredStartingPoint } = req.body;
      
      if (preferredStartingPoint !== undefined) {
        await storage.updateUserPreferences((req.user as any).id, {
          preferredStartingPoint: preferredStartingPoint
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Error updating user preferences:', error);
      res.status(500).json({ error: 'Failed to update preferences' });
    }
  });
}

// Middleware to check if user is authenticated
export function requireAuth(req: any, res: any, next: any) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ error: 'Authentication required' });
}