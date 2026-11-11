import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

/**
 * A throwaway PostgreSQL for local work.
 *
 * The integration tests need a real database, because what they prove — that
 * one reader cannot reach another's rows — lives in the queries themselves.
 * CI starts a Postgres service for that. This is the equivalent for a laptop
 * with no Docker and no Postgres installed: it downloads a real server the
 * first time and runs it from a folder inside the project.
 *
 * It is for development only. The data directory is gitignored and the
 * password is fixed and public, so never point this at anything real.
 */

const DATA_DIR = resolve(process.cwd(), '.local-postgres');
const PORT = 55432;

export const LOCAL_DATABASE_URL = `postgresql://neuroread:neuroread@localhost:${PORT}/neuroread?schema=public`;

export async function startLocalDatabase(): Promise<EmbeddedPostgres> {
  mkdirSync(DATA_DIR, { recursive: true });

  const postgres = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    user: 'neuroread',
    password: 'neuroread',
    port: PORT,
    persistent: true,
  });

  try {
    await postgres.initialise();
  } catch {
    // Already initialised from a previous run, which is the normal case.
  }

  await postgres.start();

  try {
    await postgres.createDatabase('neuroread');
  } catch {
    // Already there.
  }

  return postgres;
}

// Run directly: start it and stay up until interrupted.
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  startLocalDatabase()
    .then(() => {
      console.log(`Local PostgreSQL is up.\n\n  DATABASE_URL=${LOCAL_DATABASE_URL}\n`);
      console.log('Leave this running. Press Ctrl+C to stop it.');
    })
    .catch((error: unknown) => {
      console.error('Could not start the local database', error);
      process.exitCode = 1;
    });
}
