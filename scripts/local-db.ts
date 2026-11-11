import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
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

/**
 * True when this file is the script node was asked to run.
 *
 * Comparing `import.meta.url` to `process.argv[1]` as strings does not work:
 * the URL is percent-encoded, so a project path containing a space or an
 * apostrophe never matches and the launcher below silently does nothing —
 * `npm run db:local` exits 0, prints not a word, and starts no database.
 * Converting the URL back to a path first makes the comparison honest.
 */
function runningDirectly(): boolean {
  if (!process.argv[1]) return false;

  try {
    return resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]);
  } catch {
    return false;
  }
}

// Run directly: start it and stay up until interrupted.
if (runningDirectly()) {
  startLocalDatabase()
    .then((postgres) => {
      console.log(`\nLocal PostgreSQL is up.\n`);
      console.log(`  DATABASE_URL=${LOCAL_DATABASE_URL}\n`);
      console.log('Copy that line into your local settings file, then run the app in');
      console.log('another terminal. Leave this running; Ctrl+C stops it.\n');

      // The keep-alive matters. embedded-postgres leaves no handle that keeps
      // the event loop busy, so without it node exits the moment the promise
      // settles and takes the database down with it — the script looks like it
      // worked, and then nothing can connect.
      const heartbeat = setInterval(() => undefined, 1 << 30);

      const shutDown = () => {
        clearInterval(heartbeat);
        console.log('\nStopping the database.');
        void postgres.stop().finally(() => process.exit(0));
      };

      process.on('SIGINT', shutDown);
      process.on('SIGTERM', shutDown);
    })
    .catch((error: unknown) => {
      console.error('Could not start the local database', error);
      process.exitCode = 1;
    });
}
