import { PrismaClient, type Document } from '@prisma/client';
import {
  generateQuestions,
  nextDueDate,
  scoreReadability,
  simplifyText,
  splitWords,
} from '@neuroread/shared';
import { hashPassword } from '../src/auth/password.js';

/**
 * The demo account (brief section 4.19).
 *
 * Gives a reviewer something to look at without uploading anything of their
 * own and without configuring a paid AI service. Everything here is written
 * through the same derivations the API uses, so the numbers on screen are real
 * aggregates rather than decoration — a seeded chart that could not have been
 * produced by using the app would be a lie told in the demo.
 *
 * Idempotent: it deletes the demo user first, so it can be run repeatedly, and
 * it touches no other account.
 */

const prisma = new PrismaClient();

const DEMO_EMAIL = 'demo@neuroread.test';
const DEMO_PASSWORD = 'read-with-me-today';

const DOCUMENTS = [
  {
    title: 'The water cycle',
    sourceType: 'PASTE' as const,
    text: `Water moves around the Earth in a cycle that never stops. It has been going round this way for billions of years, and the rain that falls today fell on the dinosaurs.

The sun heats the surface of oceans, lakes and rivers. As the water warms it turns into vapour, which is water in the form of a gas, and rises into the air. This part of the cycle is called evaporation. Plants add to it too, letting water out through their leaves in a process called transpiration.

Higher up, the air is colder. The vapour cools and gathers into tiny droplets around specks of dust, and those droplets make clouds. This is condensation. A cloud looks solid from the ground, but it is mostly air with a great many very small drops of water held up inside it.

When the drops in a cloud join together and grow heavy enough, they fall. Depending on how cold it is on the way down, they arrive as rain, sleet, hail or snow. This is precipitation, and it is the part of the cycle people notice.

Some of that water soaks into the ground, where plants drink it and where it slowly fills the spaces between grains of soil and rock. Some of it runs across the surface into streams, and the streams run into rivers, and the rivers run back to the sea. Water that sinks deep underground can stay there for thousands of years before it comes out again at a spring.

Then the sun warms the sea once more, and the whole cycle begins again.`,
  },
  {
    title: 'A paragraph of committee writing',
    sourceType: 'PASTE' as const,
    text: `The committee determined that implementation of the recommended accessibility modifications necessitated additional expenditure, and the principal objective was therefore to ascertain whether sufficient funds were available within the current period.

It was further observed that numerous participants had previously indicated considerable difficulty comprehending documentation of this nature, which consequently suggests that simplification of such material would facilitate improved understanding among the intended readership.

Accordingly, the committee resolved to commence a review, the objective of which is to establish whether existing documentation can be modified so as to reduce the burden placed upon readers.`,
  },
  {
    title: 'History notes, page 2',
    sourceType: 'IMAGE' as const,
    text: `The Mughal empire was founded in 1526 by Babur, who came from Central Asia and won the battle of Panipat against the last of the Delhi sultans.

His grandson Akbar came to the throne as a boy and ruled for almost fifty years. He expanded the empire across northern India, partly by war and partly by marriage and alliance with the Rajput kingdoms.

Akbar was known for military reform, for a tax system that took account of what the harvest had actually been, and for his interest in different religions. He held debates at court between scholars of several faiths, which was unusual for a ruler of his time.

Trade grew, cities grew, and the arts were supported by the court. Painting, architecture and music all flourished, and the buildings put up in this period are still standing.`,
  },
];

/** Words a reader might plausibly have looked up, at different stages. */
/**
 * The interval has to match the number of successes, because that is the only
 * combination SM-2 can actually produce: one success is a day, two is six,
 * and after that it multiplies. A row with a streak but a zero interval is
 * state the algorithm could never have written.
 */
const PRACTICE_WORDS: Array<{
  word: string;
  repetitions: number;
  intervalDays: number;
  dueInDays: number;
}> = [
  { word: 'thorough', repetitions: 2, intervalDays: 6, dueInDays: 0 },
  { word: 'condensation', repetitions: 0, intervalDays: 1, dueInDays: 0 },
  { word: 'particular', repetitions: 3, intervalDays: 15, dueInDays: 0 },
  { word: 'expenditure', repetitions: 1, intervalDays: 1, dueInDays: 0 },
  { word: 'religions', repetitions: 4, intervalDays: 36, dueInDays: 12 },
  { word: 'documentation', repetitions: 1, intervalDays: 1, dueInDays: 3 },
];

async function main() {
  console.log('Seeding the demo account…');

  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const user = await prisma.user.create({
    data: {
      name: 'Demo Reader',
      email: DEMO_EMAIL,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      preference: {
        create: {
          fontFamily: 'Atkinson Hyperlegible',
          fontSizePx: 22,
          lineHeight: 1.9,
          letterSpacingEm: 0.06,
          theme: 'LIGHT',
          rulerEnabled: true,
          syllableSplit: false,
        },
      },
    },
  });

  const createdDocuments: Document[] = [];

  for (const source of DOCUMENTS) {
    const readability = scoreReadability(source.text);
    const words = splitWords(source.text);

    const document = await prisma.document.create({
      data: {
        userId: user.id,
        title: source.title,
        sourceType: source.sourceType,
        extractedText: source.text,
        charCount: source.text.length,
        wordCount: words.length,
        fleschReadingEase: readability.fleschReadingEase,
        fleschKincaidGrade: readability.fleschKincaidGrade,
        status: 'READY',
        versions: {
          create: {
            kind: 'ORIGINAL',
            text: source.text,
            fleschKincaidGrade: readability.fleschKincaidGrade,
          },
        },
      },
    });

    createdDocuments.push(document);
  }

  // A simplified version of the hardest document, produced by the same code
  // the app runs, so the grade-level drop on the progress page is genuine.
  const dense = createdDocuments[1]!;
  const simplified = simplifyText(dense.extractedText);

  await prisma.documentVersion.create({
    data: {
      documentId: dense.id,
      kind: 'SIMPLIFIED',
      text: simplified,
      provider: 'mock',
      fleschKincaidGrade: scoreReadability(simplified).fleschKincaidGrade,
    },
  });

  // Reading sessions over the past fortnight.
  //
  // The duration is derived from how many words were read at a believable
  // pace, rather than chosen first and left to imply a nonsense reading
  // speed. A demo whose own numbers do not hold together invites exactly the
  // question it cannot answer.
  const schedule: Array<{ daysAgo: number; documentIndex: number; share: number; wpm: number }> = [
    { daysAgo: 13, documentIndex: 0, share: 0.45, wpm: 98 },
    { daysAgo: 12, documentIndex: 0, share: 0.55, wpm: 104 },
    { daysAgo: 10, documentIndex: 2, share: 0.8, wpm: 96 },
    { daysAgo: 9, documentIndex: 1, share: 1, wpm: 88 },
    { daysAgo: 8, documentIndex: 0, share: 0.9, wpm: 112 },
    { daysAgo: 6, documentIndex: 2, share: 1, wpm: 108 },
    { daysAgo: 5, documentIndex: 1, share: 0.7, wpm: 94 },
    { daysAgo: 4, documentIndex: 0, share: 1, wpm: 121 },
    { daysAgo: 2, documentIndex: 2, share: 0.6, wpm: 118 },
    { daysAgo: 1, documentIndex: 0, share: 0.75, wpm: 126 },
    { daysAgo: 0, documentIndex: 1, share: 0.5, wpm: 131 },
  ];

  for (const entry of schedule) {
    const document = createdDocuments[entry.documentIndex]!;
    const wordsRead = Math.round(document.wordCount * entry.share);
    const durationSec = Math.round((wordsRead / entry.wpm) * 60);

    const startedAt = new Date();
    startedAt.setDate(startedAt.getDate() - entry.daysAgo);
    startedAt.setHours(18, 30, 0, 0);

    await prisma.readingSession.create({
      data: {
        userId: user.id,
        documentId: document.id,
        startedAt,
        endedAt: new Date(startedAt.getTime() + durationSec * 1000),
        durationSec,
        wordsRead,
        wpm: entry.wpm,
        completed: entry.share >= 0.9,
      },
    });
  }

  await prisma.readingProgress.create({
    data: {
      userId: user.id,
      documentId: createdDocuments[0]!.id,
      lastCharOffset: 180,
      lastParagraphIndex: 1,
      percentComplete: 42,
    },
  });

  for (const entry of PRACTICE_WORDS) {
    await prisma.wordDifficulty.create({
      data: {
        userId: user.id,
        word: entry.word,
        repetitions: entry.repetitions,
        intervalDays: entry.intervalDays,
        easeFactor: 2.5 - entry.repetitions * 0.05,
        lapses: entry.repetitions === 0 ? 1 : 0,
        dueAt: nextDueDate(entry.dueInDays),
      },
    });
  }

  // Comprehension questions for the first document, so practice has content
  // without needing a provider call.
  const questions = generateQuestions(createdDocuments[0]!.extractedText, 4);
  if (questions.length > 0) {
    await prisma.practiceExercise.createMany({
      data: questions.map((question) => ({
        documentId: createdDocuments[0]!.id,
        type: 'COMPREHENSION_MCQ' as const,
        prompt: question.prompt,
        payloadJson: question,
        difficulty: 2,
        source: 'AI_GENERATED' as const,
      })),
    });
  }

  console.log(`
Demo account ready.

  email     ${DEMO_EMAIL}
  password  ${DEMO_PASSWORD}

  ${createdDocuments.length} documents, ${schedule.length} reading sessions,
  ${PRACTICE_WORDS.length} words in practice, ${questions.length} generated questions.

This account is for demonstration. Do not put anything private in it.
`);
}

main()
  .catch((error: unknown) => {
    console.error('Seeding failed', error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
