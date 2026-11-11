import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { API } from '@neuroread/shared';
import { errorHandler, notFoundHandler } from './http/errors.js';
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

  // --- Feature routers (M2-M5) ------------------------------------------
  // app.use(API.auth.register, authRouter)        M2
  // app.use(API.preferences, preferencesRouter)   M2
  // app.use('/api/documents', documentsRouter)    M4
  // app.use('/api/ai', aiRouter)                  M5
  // app.use('/api/practice', practiceRouter)      M5
  // app.use('/api/analytics', analyticsRouter)    M6

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
