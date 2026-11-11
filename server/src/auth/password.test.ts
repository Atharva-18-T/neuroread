import { describe, expect, it } from 'vitest';
import { generateToken, hashPassword, verifyPassword } from './password.js';

describe('hashPassword', () => {
  it('produces a parameterised scrypt string, never the plaintext', async () => {
    const hash = await hashPassword('correct horse battery');

    expect(hash).not.toContain('correct horse battery');
    expect(hash.split('$')).toHaveLength(6);
    expect(hash.startsWith('scrypt$')).toBe(true);
  });

  it('salts, so the same password hashes differently each time', async () => {
    const a = await hashPassword('same password');
    const b = await hashPassword('same password');

    expect(a).not.toBe(b);
    expect(await verifyPassword('same password', a)).toBe(true);
    expect(await verifyPassword('same password', b)).toBe(true);
  });
});

describe('verifyPassword', () => {
  it('accepts the right password', async () => {
    const hash = await hashPassword('a-long-enough-password');
    expect(await verifyPassword('a-long-enough-password', hash)).toBe(true);
  });

  it('rejects the wrong password', async () => {
    const hash = await hashPassword('a-long-enough-password');
    expect(await verifyPassword('a-long-enough-passworD', hash)).toBe(false);
    expect(await verifyPassword('', hash)).toBe(false);
  });

  it('treats unicode-equivalent input as the same password', async () => {
    // Composed vs decomposed "e-acute": different bytes, the same password
    // to a user, and which form the browser sends depends on their keyboard
    // and OS. The inequality assertion guards the test itself - if a tool
    // ever normalises this file, the guard fails loudly instead of the test
    // quietly comparing a string to itself.
    const composed = 'café-password';
    const decomposed = 'café-password';

    expect(decomposed).not.toBe(composed);
    expect(decomposed.normalize('NFC')).toBe(composed);

    const hash = await hashPassword(composed);
    expect(await verifyPassword(decomposed, hash)).toBe(true);
  });

  it('returns false rather than throwing on a malformed stored hash', async () => {
    for (const bad of [
      '',
      'nonsense',
      'scrypt$1$2$3',
      'bcrypt$1$1$1$aa$bb',
      'scrypt$1$1$1$zz$zz',
    ]) {
      expect(await verifyPassword('anything', bad)).toBe(false);
    }
  });
});

describe('generateToken', () => {
  it('returns a url-safe token of useful length', () => {
    const token = generateToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeGreaterThanOrEqual(40);
  });

  it('does not repeat', () => {
    const tokens = new Set(Array.from({ length: 100 }, () => generateToken()));
    expect(tokens.size).toBe(100);
  });
});
