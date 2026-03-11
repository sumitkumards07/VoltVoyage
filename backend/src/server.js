import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import dotenv from 'dotenv';
import { initWebSocketServer } from './sockets/ChargingService.js';

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);

// Middleware
app.use(cors());
app.use(express.json());

// ── Routing ──
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'VoltVoyage Backend is running' });
});

// Mock user routes
import userRoutes from './routes/users.js';
app.use('/api/v1/users', userRoutes);

// Mock community routes
import communityRoutes from './routes/community.js';
app.use('/api/v1/community', communityRoutes);

// Mock routing engine routes
import tripRoutes from './routes/trips.js';
app.use('/api/v1/trips', tripRoutes);

// ── WebSocket Server (Live Charging & Payments) ──
initWebSocketServer(server);

// ── Start Server ──
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 VoltVoyage Backend running on port ${PORT}`);
  console.log(`🔌 Charging WebSocket service listening on ws://localhost:${PORT}`);
});
