import { PrismaClient } from '@prisma/client';

/**
 * Removes practice exercises that belong to nobody.
 *
 * Exercises gained an owner late. Rows written before that have a null userId
 * and a null documentId, and their payload holds words drawn from whichever
 * reader first practised that word — so they are someone's private vocabulary
 * with no one to attribute it to.
 *
 * The routes no longer serve them, so they are already unreachable. This
 * deletes them, because unreachable is not the same as gone.
 *
 * Deleting an exercise cascades to its attempts, so the practice history
 * attached to these rows goes with them. Run it with --dry-run first.
 *
 *   npx tsx scripts/prune-ownerless-exercises.ts --dry-run
 *   npx tsx scripts/prune-ownerless-exercises.ts
 */

const prisma = new PrismaClient();
const dryRun = process.argv.includes('--dry-run');

async function main() {
  const ownerless = await prisma.practiceExercise.findMany({
    where: { userId: null, documentId: null },
    select: { id: true, type: true, prompt: true },
  });

  if (ownerless.length === 0) {
    console.log('No ownerless exercises. Nothing to do.');
    return;
  }

  const attempts = await prisma.practiceAttempt.count({
    where: { exerciseId: { in: ownerless.map((row) => row.id) } },
  });

  console.log(`Found ${ownerless.length} ownerless exercise(s), with ${attempts} attempt(s).`);
  for (const row of ownerless.slice(0, 10)) {
    console.log(`  ${row.type}  ${row.prompt}`);
  }

  if (dryRun) {
    console.log('\nDry run: nothing was deleted. Re-run without --dry-run to delete them.');
    return;
  }

  const { count } = await prisma.practiceExercise.deleteMany({
    where: { userId: null, documentId: null },
  });

  console.log(`\nDeleted ${count} ownerless exercise(s) and their attempts.`);
}

main()
  .catch((error: unknown) => {
    console.error('Prune failed', error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
