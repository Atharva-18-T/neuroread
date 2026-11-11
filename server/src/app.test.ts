import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { loadEnv } from './env.js';

/**
 * The start of the API suite. M1 covers the middleware stack and the error
 * contract; the ownership-isolation tests that plan section 12 calls for arrive
 * with the routers they guard, from M2 onward.
 */
const testEnv = loadEnv({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/neuroread_test?schema=public',
  SESSION_SECRET: 'test-only-session-secret-at-least-32-chars',
  AI_PROVIDER: 'mock',
});

const app = () => createApp(testEnv);

describe('GET /api/health', () => {
  it('reports status, environment and the active AI provider', async () => {
    const res = await request(app()).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', env: 'test', aiProvider: 'mock' });
    expect(Date.parse(res.body.time)).not.toBeNaN();
  });
});

describe('unknown API routes', () => {
  it('return the standard error shape, not an HTML page', async () => {
    const res = await request(app()).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.type).toBe('application/json');
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Not found.' } });
  });
});

describe('security headers', () => {
  it('does not advertise the server technology', async () => {
    const res = await request(app()).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('sets a content security policy that denies framing', async () => {
    const res = await request(app()).get('/api/health');
    const csp = res.headers['content-security-policy'];

    expect(csp).toBeDefined();
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  it("allows the OCR worker's blob: source", async () => {
    // Tesseract.js runs in a Web Worker created from a blob URL. Without this
    // the whole OCR module is silently blocked in production only.
    const res = await request(app()).get('/api/health');
    expect(res.headers['content-security-policy']).toContain('worker-src');
    expect(res.headers['content-security-policy']).toContain('blob:');
  });
});

describe('loadEnv', () => {
  it('rejects a session secret that is too short to be useful', () => {
    expect(() =>
      loadEnv({
        DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
        SESSION_SECRET: 'too-short',
      }),
    ).toThrow(/SESSION_SECRET/);
  });

  it('rejects a missing database url', () => {
    expect(() => loadEnv({ SESSION_SECRET: 'x'.repeat(40) })).toThrow(/DATABASE_URL/);
  });

  it('refuses a real AI provider with no API key', () => {
    // This combination fails on the first AI request, which in practice means
    // mid-demo. Boot-time is the right place to find out.
    expect(() =>
      loadEnv({
        DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
        SESSION_SECRET: 'x'.repeat(40),
        AI_PROVIDER: 'gemini',
        AI_API_KEY: '',
      }),
    ).toThrow(/AI_API_KEY/);
  });

  it('defaults to the mock provider so nothing needs a key to run', () => {
    const env = loadEnv({
      DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
      SESSION_SECRET: 'x'.repeat(40),
    });

    expect(env.AI_PROVIDER).toBe('mock');
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
  });
});
