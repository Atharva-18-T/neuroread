import { PrismaClient } from '@prisma/client';

/**
 * One Prisma client for the process.
 *
 * Held on globalThis so `tsx watch` reloading a module does not open a new
 * connection pool on every save and exhaust the database's connection limit —
 * which free Postgres tiers set low.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    datasources: {
      // An explicit url keeps the constructor from throwing when DATABASE_URL
      // is unset, which happens when the unit tests run without a database.
      // Connecting then fails at query time, which is what the integration
      // tests check for before skipping themselves.
      db: { url: process.env.DATABASE_URL ?? 'postgresql://unset:unset@127.0.0.1:1/unset' },
    },
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/** Used by /api/health and by the test harness to decide whether a database is reachable. */
export async function isDatabaseReachable(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
