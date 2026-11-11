import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { API } from '@neuroread/shared';
import { errorHandler, notFoundHandler } from './http/errors.js';
import { attachUser } from './http/middleware.js';
import { aiRouter } from './routes/ai.js';
import { analyticsRouter } from './routes/analytics.js';
import { annotationsRouter } from './routes/annotations.js';
import { authRouter } from './routes/auth.js';
import { documentsRouter } from './routes/documents.js';
import { practiceRouter } from './routes/practice.js';
import { preferencesRouter } from './routes/preferences.js';
import { progressRouter, readingSessionsRouter } from './routes/reading.js';
import type { Env } from './env.js';

/**
 * Builds the Express app. Kept separate from index.ts so Supertest can mount it
 * without binding a port (plan section 12).
 *
 * M1 wires only the middleware stack and /api/health. Feature routers land in
 * M2-M5; each is mounted here.
 */
export function createApp(config: Env): Express {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // The client is served from this same origin in production, so the
      // default same-origin policies are what we want. Loosened only for the
      // Tesseract worker, which needs a blob: worker source.
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          workerSrc: ["'self'", 'blob:'],
          imgSrc: ["'self'", 'data:', 'blob:'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  app.get(API.health, (_req, res) => {
    res.json({
      status: 'ok',
      env: config.NODE_ENV,
      aiProvider: config.AI_PROVIDER,
      time: new Date().toISOString(),
    });
  });

  // Resolves the session cookie for every request; the guard is per-router.
  app.use(attachUser);

  // --- Feature routers --------------------------------------------------
  app.use('/api/auth', authRouter(config));
  app.use('/api/preferences', preferencesRouter());
  app.use('/api/documents', documentsRouter());
  app.use('/api/annotations', annotationsRouter());
  app.use('/api/ai', aiRouter(config));
  app.use('/api/practice', practiceRouter());
  app.use('/api/analytics', analyticsRouter());
  app.use('/api/reading-sessions', readingSessionsRouter());
  app.use('/api/progress', progressRouter());

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
