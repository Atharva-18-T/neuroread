import { describe, expect, it } from 'vitest';
import {
  SESSION_COOKIE_NAME,
  hashToken,
  isExpired,
  sessionCookieOptions,
  sessionExpiryFrom,
} from './session.js';
import { loadEnv } from '../env.js';

const baseEnv = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  SESSION_SECRET: 'x'.repeat(40),
};

describe('hashToken', () => {
  it('is deterministic', () => {
    expect(hashToken('abc')).toBe(hashToken('abc'));
  });

  it('differs for different tokens', () => {
    expect(hashToken('abc')).not.toBe(hashToken('abd'));
  });

  it('never contains the token', () => {
    const token = 'a-recognisable-session-token';
    expect(hashToken(token)).not.toContain(token);
  });

  it('is a 64-character hex digest', () => {
    expect(hashToken('abc')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('isExpired', () => {
  const now = new Date('2026-11-11T12:00:00Z');

  it('is false for a future expiry', () => {
    expect(isExpired(new Date('2026-11-12T12:00:00Z'), now)).toBe(false);
  });

  it('is true for a past expiry', () => {
    expect(isExpired(new Date('2026-11-10T12:00:00Z'), now)).toBe(true);
  });

  it('treats the exact moment of expiry as expired', () => {
    expect(isExpired(new Date('2026-11-11T12:00:00Z'), now)).toBe(true);
  });
});

describe('sessionExpiryFrom', () => {
  it('adds whole days', () => {
    const now = new Date('2026-11-11T12:00:00Z');
    expect(sessionExpiryFrom(30, now).toISOString()).toBe('2026-12-11T12:00:00.000Z');
  });
});

describe('sessionCookieOptions', () => {
  it('is httpOnly and lax everywhere', () => {
    const options = sessionCookieOptions(loadEnv(baseEnv));
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe('lax');
    expect(options.path).toBe('/');
  });

  it('is not secure in development, so http://localhost works', () => {
    expect(sessionCookieOptions(loadEnv({ ...baseEnv, NODE_ENV: 'development' })).secure).toBe(
      false,
    );
  });

  it('is secure in production', () => {
    expect(sessionCookieOptions(loadEnv({ ...baseEnv, NODE_ENV: 'production' })).secure).toBe(true);
  });

  it('expires in line with SESSION_TTL_DAYS', () => {
    const options = sessionCookieOptions(loadEnv({ ...baseEnv, SESSION_TTL_DAYS: '7' }));
    expect(options.maxAge).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('uses a cookie name that is not guessable as a framework default', () => {
    expect(SESSION_COOKIE_NAME).toBe('nr_session');
  });
});
