require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const WebSocketServer = require('./websocketServer');
const cookieParser = require('cookie-parser');

const app = express();

app.use('/uploads', express.static('uploads'));
app.use('/public', express.static('public'));
app.use('/invoices', express.static('public/invoices')); // Direct access to invoices

// Middleware - CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    
    // Allow requests with no origin (mobile apps, curl, Postman)
    if (!origin) {
      return callback(null, true);
    }

    const allowedOrigins = [
      'https://ridodrop-dashboard.vercel.app',
      'https://rido-drop-dashboard.vercel.app',
      'http://localhost:3000',
      'http://localhost:3001'
    ];

    // Check if origin is in allowed list
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    // Allow any localhost with port
    if (origin.match(/^https?:\/\/(localhost|127\.0\.0\.1):\d+$/)) {
      return callback(null, true);
    }

    // Allow any vercel.app domain
    if (origin.match(/^https?:\/\/.+\.vercel\.app$/)) {
      return callback(null, true);
    }

    // For development, allow all origins
    console.log('Allowing origin:', origin);
    return callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers'
  ],
  exposedHeaders: ['Authorization', 'Set-Cookie'],
  optionsSuccessStatus: 200,
  preflightContinue: false,
  maxAge: 86400 // 24 hours
};

app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json());

// Connect to MongoDB
mongoose
  .connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  })
  .then(async () => {
    console.log('MongoDB connected');

    // Clean up problematic indexes on startup
    try {
      const db = mongoose.connection.db;
      const collections = await db.listCollections().toArray();

      // Check if raidodropusers collection exists
      const userCollection = collections.find((col) => col.name === 'raidodropusers');
      if (userCollection) {
        // Get all indexes and drop problematic ones
        try {
          const indexes = await db.collection('raidodropusers').indexes();
          const problematicIndexes = ['customerId_1', 'referralCode_1', 'email_1'];

          for (const indexName of problematicIndexes) {
            const indexExists = indexes.find((idx) => idx.name === indexName);
            if (indexExists) {
              try {
                await db.collection('raidodropusers').dropIndex(indexName);
                console.log(`Dropped problematic ${indexName} index`);
              } catch (indexErr) {
                console.log(`Failed to drop ${indexName}: ${indexErr.message}`);
              }
            } else {
              console.log(`${indexName} index not found`);
            }
          }
        } catch (listErr) {
          console.log('Could not list indexes:', listErr.message);
        }
      }
    } catch (cleanupErr) {
      console.log('Index cleanup completed');
    }
  })
  .catch((err) => console.error('MongoDB connection error:', err));

// Handle preflight requests explicitly
app.options('*', cors());

// Route placeholders
app.use('/api/v1', require('./routes/auth'));
app.use('/api/v1', require('./routes/users'));
app.use('/api/v1', require('./routes/bookings'));
app.use('/api/v1/wallet', require('./routes/wallet'));
app.use('/api/v1/rider-wallet', require('./routes/riderWallet'));
app.use('/api/v1/riders', require('./routes/riderRouter'));
app.use('/api/v1/notification', require('./routes/notification'));
app.use('/api/v1/prices', require('./routes/prices'));
app.use('/api/v1/services', require('./routes/services'));
app.use('/api/v1/coupons', require('./routes/coupons'));
app.use('/api/v1/vehicles', require('./routes/vehicles'));
app.use('/api/v1/referrals', require('./routes/referral'));
app.use('/api/v1/customer-referral-settings', require('./routes/customerReferralSettings'));
app.use('/api/v1/trip-sharing', require('./routes/tripSharing'));
app.use('/api/v1/settings', require('./routes/settings'));
app.use('/api/v1', require('./routes/tickets'));
app.use('/api/v1/dynamic-pricing', require('./routes/dynamicPricing'));
app.use('/api/v1/app-settings', require('./routes/appSettings'));
app.use('/api/v1/saved-addresses', require('./routes/savedAddresses'));

// ...existing code...

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'RaidoDrop Backend API',
    status: 'running',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// Serve trip tracking page
app.get('/track-trip/:token', (req, res) => {
  res.sendFile(__dirname + '/public/track-trip.html');
});

// Test endpoint for diagnostics
app.get('/api/v1/test', (req, res) => {
  res.json({
    message: 'API endpoint working',
    status: 'success',
    timestamp: new Date().toISOString()
  });
});

// Test connection endpoint for app connectivity checks
app.get('/api/v1/test-connection', (req, res) => {
  res.json({
    message: 'Connection successful',
    status: 'success',
    timestamp: new Date().toISOString(),
    server: 'RaidoDrop Backend API'
  });
});

// Health check endpoint
app.get('/api/v1/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'RaidoDrop Backend API',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Create HTTP server
const server = http.createServer(app);

// Initialize WebSocket server
const wss = new WebSocketServer(server);
// Make WebSocket server globally available for review notifications
global.webSocketServer = wss;

// Make WebSocket server accessible globally
global.wsServer = wss;

// ✅ AUTO-CLEANUP JOB: Cancel stale bookings every 2 minutes
const Booking = require('./models/Booking');
setInterval(async () => {
  try {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    // Find pending bookings older than 5 minutes
    const staleBookings = await Booking.find({
      status: 'pending',
      $or: [{ rider: { $exists: false } }, { rider: null }, { rider: '' }],
      createdAt: { $lt: fiveMinutesAgo },
      bookingStatus: { $nin: ['Completed', 'Cancelled', 'cancelled'] }
    });
    
    if (staleBookings.length > 0) {
      console.log(`🧹 Auto-cleanup: Found ${staleBookings.length} stale bookings to cancel`);
      
      for (const booking of staleBookings) {
        try {
          await Booking.updateOne(
            { _id: booking._id },
            { 
              $set: {
                status: 'cancelled',
                bookingStatus: 'Cancelled',
                cancelledBy: 'system',
                cancellationReason: 'No driver available - Auto-cancelled',
                cancelledAt: new Date()
              }
            },
            { runValidators: false } // Skip validation to avoid userId required error
          );
          
          console.log(`✅ Auto-cancelled stale booking: ${booking._id}`);
        } catch (bookingErr) {
          console.error(`❌ Error cancelling booking ${booking._id}:`, bookingErr.message);
        }
      }
    }
  } catch (err) {
    console.error('❌ Error in auto-cleanup job:', err.message);
  }
}, 2 * 60 * 1000); // Run every 2 minutes

console.log('🤖 Auto-cleanup job started - will cancel bookings older than 5 minutes');

// ============================================
// SCHEDULED JOB: AUTO-REFUND EXPIRED BOOKINGS
// ============================================
const refundExpiredBookings = require('./jobs/refundExpiredBookings');

// Run every hour
setInterval(async () => {
  await refundExpiredBookings();
}, 60 * 60 * 1000); // 60 minutes

// Also run once on startup (after 30 seconds to allow DB to be ready)
setTimeout(async () => {
  console.log('🚀 Running initial refund job...');
  await refundExpiredBookings();
}, 30 * 1000);

console.log('🤖 Auto-refund job started - will run every hour to refund expired bookings');

// ============================================
// PERIODIC RE-BROADCAST: Pending Bookings
// ============================================
// Every 30 seconds, re-broadcast all pending bookings to online riders
// This ensures riders see orders even if they:
// 1. Came online after booking was created
// 2. Ignored the order (didn't accept or decline)
// 3. Dismissed the notification accidentally

setInterval(async () => {
  try {
    const Booking = require('./models/Booking');
    
    // Find all bookings that are:
    // 1. Status = 'pending' (not accepted yet)
    // 2. No rider assigned
    // 3. Created less than 10 minutes ago (before auto-cancel)
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const pendingBookings = await Booking.find({
      status: 'pending',
      rider: null,
      createdAt: { $gte: tenMinutesAgo }
    });
    
    if (pendingBookings.length > 0) {
      console.log(`🔄 [Re-Broadcast] Found ${pendingBookings.length} pending bookings to re-broadcast`);
      
      // Re-broadcast each booking to ALL online riders
      for (const booking of pendingBookings) {
        if (global.wsServer && typeof global.wsServer.broadcastNewBooking === 'function') {
          try {
            await global.wsServer.broadcastNewBooking(booking);
            console.log(`✅ [Re-Broadcast] Booking ${booking._id} re-broadcasted`);
          } catch (broadcastErr) {
            console.error(`❌ [Re-Broadcast] Error broadcasting ${booking._id}:`, broadcastErr.message);
          }
        }
      }
    }
  } catch (err) {
    console.error('❌ Error in re-broadcast job:', err.message);
  }
}, 30000); // Every 30 seconds

console.log('🔄 Periodic re-broadcast job started - will re-broadcast pending bookings every 30 seconds');

const PORT = process.env.PORT || 3000;

// Start server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`WebSocket server is running on port ${PORT}`);
});
