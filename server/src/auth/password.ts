import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

/**
 * Password hashing with node's built-in scrypt.
 *
 * The plan originally named argon2id. scrypt is the chosen implementation
 * because argon2 bindings need a native build toolchain, which is a common
 * install failure on Windows machines - and a dependency that will not install
 * on the project owner's laptop is a worse outcome than the difference between
 * two memory-hard functions that are both on OWASP's recommended list.
 *
 * Stored format: scrypt$N$r$p$<salt hex>$<hash hex>
 * The parameters travel with the hash so they can be raised later without
 * invalidating existing passwords.
 */
const PARAMS = { N: 16_384, r: 8, p: 1, keylen: 64, saltBytes: 16 } as const;

export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(PARAMS.saltBytes);
  const derived = await scrypt(plain.normalize('NFKC'), salt, PARAMS.keylen);
  return [
    'scrypt',
    PARAMS.N,
    PARAMS.r,
    PARAMS.p,
    salt.toString('hex'),
    derived.toString('hex'),
  ].join('$');
}

export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, , , , saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;

  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(saltHex, 'hex');
    expected = Buffer.from(hashHex, 'hex');
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;

  const derived = await scrypt(plain.normalize('NFKC'), salt, expected.length);
  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

/** Opaque session / reset token. The plaintext goes to the client once. */
export function generateToken(): string {
  return randomBytes(32).toString('base64url');
}
