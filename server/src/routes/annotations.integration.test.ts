import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  app,
  createDocument,
  databaseAvailable,
  registerUser,
  resetDatabase,
  type TestUser,
} from '../test/helpers.js';
import { prisma } from '../db.js';

/**
 * Highlights are private reading material in the same way a document is, so
 * the ownership checks here matter as much as the feature does.
 */

const hasDb = await databaseAvailable();

const TEXT = 'Water moves around the Earth in a cycle that never stops. The sun heats the sea.';

describe.skipIf(!hasDb)('annotations (needs a database)', () => {
  const instance = app();
  let alice: TestUser;
  let bob: TestUser;
  let aliceDoc: string;

  beforeAll(async () => {
    await resetDatabase();
    alice = await registerUser(instance, 'Alice');
    bob = await registerUser(instance, 'Bob');
    aliceDoc = await createDocument(alice, "Alice's reading", TEXT);
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  const highlight = (documentId: string) => ({
    documentId,
    startOffset: 0,
    endOffset: 11,
    quotedText: 'Water moves',
    color: '#ffd166',
  });

  it('saves a highlight and reads it back', async () => {
    const created = await alice.agent.post('/api/annotations').send(highlight(aliceDoc));

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ quotedText: 'Water moves', documentId: aliceDoc });

    const listed = await alice.agent.get('/api/annotations').query({ documentId: aliceDoc });
    expect(listed.status).toBe(200);
    expect(listed.body.annotations).toHaveLength(1);
  });

  it('accepts a note alongside the highlight', async () => {
    const res = await alice.agent.post('/api/annotations').send({
      ...highlight(aliceDoc),
      startOffset: 12,
      endOffset: 18,
      quotedText: 'around',
      note: 'check this',
    });

    expect(res.status).toBe(201);
    expect(res.body.note).toBe('check this');
  });

  it('returns them in document order, not insertion order', async () => {
    const res = await alice.agent.get('/api/annotations').query({ documentId: aliceDoc });
    const offsets = (res.body.annotations as Array<{ startOffset: number }>).map(
      (row) => row.startOffset,
    );

    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
  });

  it('refuses a highlight on a document the caller does not own', async () => {
    const res = await bob.agent.post('/api/annotations').send(highlight(aliceDoc));

    expect(res.status).toBe(404);
    expect(await prisma.annotation.count({ where: { userId: bob.id } })).toBe(0);
  });

  it('shows the other reader nothing for that document', async () => {
    const res = await bob.agent.get('/api/annotations').query({ documentId: aliceDoc });

    expect(res.status).toBe(200);
    expect(res.body.annotations).toEqual([]);
  });

  it('refuses a highlight that runs past the end of the text', async () => {
    const res = await alice.agent
      .post('/api/annotations')
      .send({ ...highlight(aliceDoc), startOffset: 0, endOffset: 99_999 });

    expect(res.status).toBe(400);
  });

  it('rejects an end offset that is not after the start', async () => {
    const res = await alice.agent
      .post('/api/annotations')
      .send({ ...highlight(aliceDoc), startOffset: 10, endOffset: 10 });

    expect(res.status).toBe(400);
  });

  it('requires a documentId when listing', async () => {
    expect((await alice.agent.get('/api/annotations')).status).toBe(400);
  });

  it('deletes only the caller’s own highlight', async () => {
    const created = await alice.agent
      .post('/api/annotations')
      .send({ ...highlight(aliceDoc), startOffset: 20, endOffset: 25, quotedText: 'Earth' });

    const id = created.body.id as string;

    // Bob cannot delete it, and it survives.
    await bob.agent.delete(`/api/annotations/${id}`).expect(404);
    expect(await prisma.annotation.count({ where: { id } })).toBe(1);

    await alice.agent.delete(`/api/annotations/${id}`).expect(204);
    expect(await prisma.annotation.count({ where: { id } })).toBe(0);
  });

  it('goes with the document when it is deleted', async () => {
    const temp = await registerUser(instance, 'Temporary');
    const docId = await createDocument(temp, 'Throwaway', TEXT);

    await temp.agent.post('/api/annotations').send(highlight(docId)).expect(201);
    expect(await prisma.annotation.count({ where: { documentId: docId } })).toBe(1);

    await temp.agent.delete(`/api/documents/${docId}`).expect(204);
    expect(await prisma.annotation.count({ where: { documentId: docId } })).toBe(0);
  });
});

describe.skipIf(hasDb)('annotations (skipped)', () => {
  it('needs a reachable DATABASE_URL', () => {
    expect(hasDb).toBe(false);
  });
});
