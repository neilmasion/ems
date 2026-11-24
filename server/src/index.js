import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import eventsRoutes from './routes/events.js';
import staffRoutes from './routes/staff.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Client origin for CORS (e.g. Vite frontend at http://localhost:5173)
const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

// CORS Configuration
app.use(
  cors({
    origin: clientUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// Body Parsing Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// General Rate Limiter: 100 requests per 15 minutes
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false
});

app.use(generalLimiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'ems-server',
    timestamp: new Date().toISOString()
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/staff', staffRoutes);

// 404 Route Handler
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Global Error Handling Middleware
app.use(errorHandler);

// Server Listening
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`[EMS Server] Running on http://localhost:${PORT}`);
  console.log(`[EMS Server] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[EMS Server] Allowed CORS Origin: ${clientUrl}`);
});

export default app;
