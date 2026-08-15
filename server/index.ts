import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { cronJobManager } from "./cron-jobs";
import { amadeusCache } from "./amadeus-cache";
import { db, executeWithRetry } from './db'; // Added executeWithRetry
import { bookingRouter } from './booking-router';
// Commented out problematic route imports to fix startup
// import flightRoutes from './routes/flight-routes';
// import userRoutes from './routes/user-routes';
// import searchRoutes from './routes/search-routes';
// import collaborativeRoutes from './routes/collaborative-routes';
// import adminRoutes from './routes/admin-routes';


const app = express();

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }

  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// HTML integrity middleware to prevent malformed HTML in production
app.use((req, res, next) => {
  // Only apply to HTML requests
  if (req.path === '/' || req.path.endsWith('.html') || req.accepts('html')) {
    // Store original send method
    const originalSend = res.send;

    res.send = function(body) {
      // Check if this is HTML content
      if (typeof body === 'string' && body.includes('<!DOCTYPE html>')) {
        try {
          // Basic HTML validation - check for duplicate DOCTYPE, html, head, or body tags
          const doctypeCount = (body.match(/<!DOCTYPE html>/gi) || []).length;
          const htmlCount = (body.match(/<html[^>]*>/gi) || []).length;
          const headCount = (body.match(/<head[^>]*>/gi) || []).length;
          const bodyCount = (body.match(/<body[^>]*>/gi) || []).length;

          if (doctypeCount > 1 || htmlCount > 1 || headCount > 1 || bodyCount > 1) {
            console.error('❌ Malformed HTML detected:', {
              doctypeCount, htmlCount, headCount, bodyCount
            });
            console.error('❌ HTML content length:', body.length);

            // In production, try to serve a clean fallback
            if (process.env.NODE_ENV === 'production') {
              const cleanHTML = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>High Flyve - Where's best for you?</title>
    <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
        .error { color: #666; }
        .retry { background: #0ea5e9; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer; }
    </style>
</head>
<body>
    <h1>High Flyve</h1>
    <p class="error">Application is loading...</p>
    <button class="retry" onclick="window.location.reload()">Retry</button>
    <script>
        // Retry loading after 2 seconds
        setTimeout(() => {
            window.location.reload();
        }, 2000);
    </script>
</body>
</html>`;
              return originalSend.call(this, cleanHTML);
            }
          }
        } catch (error) {
          console.error('❌ HTML validation error:', error);
        }
      }

      return originalSend.call(this, body);
    };
  }

  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error('❌ Server error:', {
      status,
      message,
      url: _req.url,
      method: _req.method,
      userAgent: _req.get('User-Agent'),
      stack: err.stack
    });

    // Only send response if not already sent
    if (!res.headersSent) {
      res.status(status).json({ message });
    }

    // DO NOT throw err here - this crashes the server!
    // The error has been logged and response sent
    console.error('🔧 Error handled, server continues running');
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  const host = process.env.NODE_ENV === 'development' ? 'localhost' : '0.0.0.0';
  server.listen(port, host, () => {
    log(`serving on ${host}:${port}`);

    // Start cron jobs for periodic data updates (only in production)
    if (process.env.NODE_ENV === 'production') {
      cronJobManager.start();
      console.log('✅ Cron jobs started for production');
    } else {
      console.log('⚠️ Cron jobs disabled in development for better performance');
    }

    // Start Amadeus cache cleanup
    amadeusCache.startPeriodicCleanup();
    console.log('🔄 Amadeus cache cleanup started');

    // Graceful shutdown
    process.on('SIGTERM', () => {
      log('Received SIGTERM, shutting down gracefully...');
      cronJobManager.stop();
      process.exit(0);
    });

    process.on('SIGINT', () => {
      log('Received SIGINT, shutting down gracefully...');
      cronJobManager.stop();
      process.exit(0);
    });
  });

  // Database health check with retry and recovery
  async function checkDatabaseHealth() {
    try {
      await executeWithRetry(async () => {
        const result = await db.execute('SELECT 1 as health_check');
        return result;
      });
      console.log('✅ Database connection healthy');
      return true;
    } catch (error) {
      console.error('❌ Database health check failed:', error);
      return false;
    }
  }

  // Periodic health check to wake up sleeping database
  setInterval(async () => {
    try {
      await checkDatabaseHealth();
    } catch (error) {
      console.log('🔄 Periodic health check failed, database may be sleeping');
    }
  }, 4 * 60 * 1000); // Every 4 minutes to prevent 5-minute sleep

  // Perform initial database health check
  checkDatabaseHealth();

  // Global error handler for unhandled database errors
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Promise Rejection at:', promise, 'reason:', reason);

    // Check if it's a database connection error
    if (reason && typeof reason === 'object' && 'code' in reason) {
      const error = reason as any;
      if (error.code === '57P01' || error.message?.includes('terminating connection')) {
        console.log('🔄 Database connection terminated, will reconnect on next request');
        return; // Don't crash the server for expected database sleep
      }
    }
  });

  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('❌ Uncaught Exception:', error);

    // Check if it's a database connection error
    if (error && typeof error === 'object' && 'code' in error) {
      const dbError = error as any;
      if (dbError.code === '57P01' || dbError.message?.includes('terminating connection')) {
        console.log('🔄 Database connection terminated, will reconnect on next request');
        return; // Don't crash the server for expected database sleep
      }
    }

    // For other critical errors, log but try to continue
    console.error('💥 Critical error occurred, but attempting to continue...');
    // Only exit in extreme cases - most errors can be recovered from
  });

  app.use(bookingRouter); // attaches all /api/* handlers
  // Routes commented out due to import issues - functionality moved to main routes.ts
  // app.use('/api/flights', flightRoutes);
  // app.use('/api/users', userRoutes); 
  // app.use('/api/search', searchRoutes);
  // app.use('/api/collaborative', collaborativeRoutes);
  // app.use('/api/admin', adminRoutes);

  // Cron jobs managed by cronJobManager
})();