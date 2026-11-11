import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * A guard against a regression that has now happened twice.
 *
 * Both /change-password and /reset-password shipped without a rate limiter,
 * and each was caught only in review. Every endpoint that verifies or sets a
 * password runs scrypt, which costs real CPU — so an unlimited one is a
 * password-guessing oracle, a CPU-exhaustion vector, or both.
 *
 * The limiters are disabled under NODE_ENV=test (otherwise they would make the
 * integration suite flaky), so this cannot be asserted by calling the routes.
 * It is asserted against the route definitions instead.
 */

const source = readFileSync(new URL('./auth.ts', import.meta.url), 'utf8');

interface RouteDefinition {
  method: string;
  path: string;
  middleware: string;
}

function routeDefinitions(): RouteDefinition[] {
  const pattern = /router\.(post|get)\(\s*'([^']+)',([\s\S]*?)handler\(/g;
  const found: RouteDefinition[] = [];

  for (const match of source.matchAll(pattern)) {
    found.push({ method: match[1]!, path: match[2]!, middleware: match[3]! });
  }
  return found;
}

/** Every route that runs scrypt, whether to check a password or to set one. */
const PASSWORD_ROUTES = ['/register', '/login', '/reset-password', '/change-password'] as const;

describe('auth route definitions', () => {
  const routes = routeDefinitions();

  it('parses the route table', () => {
    // If this fails the regex has drifted from the source, and the assertions
    // below would pass vacuously.
    expect(routes.length).toBeGreaterThanOrEqual(7);
    expect(routes.map((r) => r.path)).toEqual(
      expect.arrayContaining([...PASSWORD_ROUTES, '/logout', '/me', '/forgot-password']),
    );
  });

  it.each(PASSWORD_ROUTES)('%s is rate limited', (path) => {
    const route = routes.find((r) => r.path === path);

    expect(route, `no route definition found for ${path}`).toBeDefined();
    expect(route!.middleware).toMatch(/RateLimiter/);
  });

  it('rate limits the endpoint that issues reset tokens', () => {
    const route = routes.find((r) => r.path === '/forgot-password');
    expect(route!.middleware).toMatch(/RateLimiter/);
  });

  it('keeps /change-password behind authentication as well as a limiter', () => {
    const route = routes.find((r) => r.path === '/change-password');
    expect(route!.middleware).toMatch(/requireAuth/);
  });

  it('does not hash a password before the reset token has been checked', () => {
    // Ordering matters: hashing first means a junk token still costs a full
    // scrypt, which is the CPU-exhaustion path. The cheap read must come first.
    const body = source.slice(source.indexOf("'/reset-password'"));
    const readAt = body.indexOf('passwordResetToken.findUnique');
    const hashAt = body.indexOf('await hashPassword(');

    expect(readAt).toBeGreaterThan(-1);
    expect(hashAt).toBeGreaterThan(-1);
    expect(readAt).toBeLessThan(hashAt);
  });

  it('still claims the reset token with a conditional write, not a read', () => {
    // The cheap pre-check above must not be mistaken for the real guarantee.
    const body = source.slice(source.indexOf("'/reset-password'"));
    expect(body).toMatch(/passwordResetToken\.updateMany/);
    expect(body).toMatch(/usedAt: null/);
    expect(body).toMatch(/claimed\.count !== 1/);
  });
});
