import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Resolved once, at config load, and logged. A silently wrong proxy target
// looks exactly like a missing route: the request 404s and nothing says why.
const apiPort = process.env.API_PORT ?? '4000';
console.log(`[vite] proxying /api to http://localhost:${apiPort}`);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Consume the shared workspace from TypeScript source, so there is no
      // build-order dependency between packages.
      '@neuroread/shared': fileURLToPath(new URL('../shared/src/index.ts', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // In development the API lives on its own port; in production the server
      // serves this build from the same origin, so no proxy is involved.
      // API_PORT lets a second instance run alongside the first, which matters
      // when the usual port is already taken.
      '/api': {
        target: `http://localhost:${apiPort}`,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    // Source maps are off for the production build. Together with the PDF,
    // DOCX and OCR libraries they produced several multi-megabyte map files,
    // and minifying that much at once crashed esbuild's worker outright. They
    // also tripled the size of a deploy that has to fit a free tier.
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Keeps the libraries that change rarely in their own chunks, so a
        // code change does not invalidate the reader's cached copy of them.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          query: ['@tanstack/react-query'],
        },
      },
    },
  },
});
