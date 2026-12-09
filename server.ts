import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { runSeed } from './database/seed.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import adminRoutes from './routes/adminRoutes.ts';
import aiRoutes from './routes/aiRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import { circuitRouter, itineraryRouter } from './routes/itineraryRoutes.ts';
import placeRoutes from './routes/placeRoutes.ts';
import savedPlaceRoutes from './routes/savedPlaceRoutes.ts';
import suggestionRoutes from './routes/suggestionRoutes.ts';
import syncRoutes from './routes/syncRoutes.ts';
import tripPlanRoutes from './routes/tripPlanRoutes.ts';
import userRoutes from './routes/userRoutes.ts';

async function startServer() {
  // Initialize SQLite schema, indexes, and idempotent Braj catalog seed
  runSeed();

  const app = express();
  const port = Number(process.env.PORT) || 3000;

  const allowedOrigins = new Set(
    [
      process.env.CORS_ORIGIN,
      process.env.APP_URL,
      'http://localhost:3000',
      'http://localhost:5173',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173',
    ].filter((v): v is string => Boolean(v && v.trim()))
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // Health endpoint for connectivity & sync detection
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'mathura-safar', timestamp: new Date().toISOString() });
  });

  // Modular REST API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/places', placeRoutes);
  app.use('/api/circuits', circuitRouter);
  app.use('/api/itineraries', itineraryRouter);
  app.use('/api/saved-places', savedPlaceRoutes);
  app.use('/api/trip-plans', tripPlanRoutes);
  app.use('/api/suggestions', suggestionRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api/ai', aiRoutes);

  // API 404 fallback
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[Mathura Safar] Server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[Mathura Safar] Failed to start server:', err);
  process.exit(1);
});
