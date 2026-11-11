import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app.js';
import { env } from './env.js';

const here = dirname(fileURLToPath(import.meta.url));
const config = env();
const app = createApp(config);

/**
 * Stack deviation 3: in production this server also serves the built client, so
 * the whole app is one origin. That removes CORS configuration and
 * SameSite=None cookie handling entirely.
 *
 * In development the client runs on Vite's dev server and proxies /api here.
 */
if (config.NODE_ENV === 'production') {
  const clientDist = resolve(here, '../../client/dist');

  if (!existsSync(clientDist)) {
    throw new Error(
      `Client build not found at ${clientDist}. Run "npm run build" before starting in production.`,
    );
  }

  app.use(express.static(clientDist, { index: false, maxAge: '1y' }));

  // SPA fallback: anything not matched above and not under /api is a client route.
  app.get('*', (_req, res) => {
    res.sendFile(join(clientDist, 'index.html'));
  });
}

const server = app.listen(config.PORT, () => {
  console.log(`NeuroRead AI server listening on http://localhost:${config.PORT}`);
  console.log(`  env         ${config.NODE_ENV}`);
  console.log(`  ai provider ${config.AI_PROVIDER}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    console.log(`\n${signal} received, shutting down.`);
    server.close(() => process.exit(0));
  });
}
