const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const connectDB = require('./config/db');
const redis = require('./config/redis');
const User = require('./models/User');
const errorHandler = require('./middleware/errorHandler');
const logger = require('./utils/logger');
const { connectKafka } = require('./config/kafka');

const authRoutes = require('./routes/authRoutes');
const restaurantRoutes = require('./routes/restaurantRoutes');
const restaurantPortalRoutes = require('./routes/restaurantPortalRoutes');
const orderRoutes = require('./routes/orderRoutes');
const riderRoutes = require('./routes/riderRoutes');
const adminRoutes = require('./routes/adminRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const chatRoutes = require('./routes/chatRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const promotionRoutes = require('./routes/promotionRoutes');
const searchRoutes = require('./routes/searchRoutes');
const { saveMessage } = require('./controllers/chatController');
const initSocketServer = require('./socket/socketServer');

// Connect to database
connectDB();

const app = express();
const server = http.createServer(app);

// Socket.io setup
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'https://foodtiger-website.vercel.app',
    process.env.CLIENT_URL
].filter(Boolean);

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST'],
        credentials: true,
    },
    // Connection settings to prevent timeouts
    pingTimeout: 60000, // Wait 60s for pong before closing
    pingInterval: 25000, // Send ping every 25s
    connectTimeout: 30000, // Connection timeout 30s
    // Transport settings
    transports: ['websocket', 'polling'],
    // Allow upgrade from polling to websocket
    allowUpgrades: true,
    // Per-message deflation for better performance
    perMessageDeflate: {
        threshold: 1024, // Only compress messages > 1KB
    },
});

// Initialize socket server with all handlers (rider notifications, chat, etc.)
initSocketServer(io);

// Make io accessible to routes
app.set('io', io);

// ---------- Middleware ----------

// Security headers
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CORS - Allow multiple origins
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'https://foodtiger-website.vercel.app',
    process.env.CLIENT_URL
].filter(Boolean);

app.use(
    cors({
        origin: function (origin, callback) {
            // Allow requests with no origin (like mobile apps or curl requests)
            if (!origin) return callback(null, true);
            
            if (allowedOrigins.indexOf(origin) !== -1) {
                callback(null, true);
            } else {
                callback(new Error('CORS not allowed for this origin'));
            }
        },
        credentials: true,
    })
);

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    message: { success: false, message: 'Too many requests, please try again later' },
});
app.use('/api', limiter);

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Sanitize data (Prevent NoSQL Injection)
app.use(mongoSanitize());

// Prevent XSS attacks
app.use(xss());

// Cookie parser
app.use(cookieParser());

// Logging
if (process.env.NODE_ENV !== 'production') {
    app.use(morgan('dev'));
}

// ---------- Routes ----------

app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/restaurant', restaurantPortalRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/rider', riderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/search', searchRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'FoodTiger API is running',
        environment: process.env.NODE_ENV,
        timestamp: new Date().toISOString(),
    });
});

// ---------- Error Handler ----------

app.use(errorHandler);

// ---------- Start Server ----------

const PORT = process.env.PORT || 5000;

server.listen(PORT, async () => {
    console.log(`\n🐼 FoodTiger API Server`);
    console.log(`   Environment: ${process.env.NODE_ENV}`);
    console.log(`   Port: ${PORT}`);
    console.log(`   URL: http://localhost:${PORT}`);
    console.log(`   Client: ${process.env.CLIENT_URL}\n`);

    // Connect to Kafka
    await connectKafka();
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    logger.error(`Unhandled Rejection: ${err.message}`);
    server.close(() => process.exit(1));
});

module.exports = { app, server, io };
