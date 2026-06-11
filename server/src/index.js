/**
 * UNO Online Multiplayer - Server Entry Point
 * Express + Socket.IO server with in-memory game state
 */

require('dotenv').config();
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { setupSocketHandlers } = require('./socket/socketHandlers');
const gameRoutes = require('./routes/gameRoutes');
const { GameStore } = require('./models/GameStore');

const app = express();
const httpServer = createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const PORT = process.env.PORT || 3001;

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: CLIENT_URL,
  credentials: true,
  methods: ['GET', 'POST']
}));
app.use(express.json({ limit: '10kb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', limiter);

// ─── Socket.IO ─────────────────────────────────────────────────────────────────
const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// ─── Shared Game Store ─────────────────────────────────────────────────────────
const gameStore = new GameStore();

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api', gameRoutes(gameStore));

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    rooms: gameStore.getRoomCount(),
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ─── Socket Handlers ───────────────────────────────────────────────────────────
setupSocketHandlers(io, gameStore);

// ─── Cleanup stale rooms every 30 minutes ─────────────────────────────────────
setInterval(() => {
  gameStore.cleanupStaleRooms();
}, 30 * 60 * 1000);

// ─── Start Server ──────────────────────────────────────────────────────────────
httpServer.listen(PORT, () => {
  console.log(`\n🃏 UNO Online Server running on port ${PORT}`);
  console.log(`🌐 Accepting connections from: ${CLIENT_URL}\n`);
});

module.exports = { app, httpServer };
