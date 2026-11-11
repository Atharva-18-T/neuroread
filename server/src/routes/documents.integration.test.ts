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

const hasDb = await databaseAvailable();

describe.skipIf(!hasDb)('documents (needs a database)', () => {
  const instance = app();
  let user: TestUser;

  beforeAll(async () => {
    await resetDatabase();
    user = await registerUser(instance, 'Reader');
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  it('computes word count and reading grade on create, from the text itself', async () => {
    const res = await user.agent.post('/api/documents').send({
      title: 'Simple',
      text: 'The cat sat on the mat.',
      sourceType: 'PASTE',
      language: 'en',
    });

    expect(res.status).toBe(201);
    expect(res.body.wordCount).toBe(6);
    expect(res.body.charCount).toBe(23);
    // Same values the pure function returns for this sentence.
    expect(res.body.fleschKincaidGrade).toBeCloseTo(-1.45, 2);
    expect(res.body.fleschReadingEase).toBeCloseTo(116.15, 1);
  });

  it('scores a dense passage as a higher grade than a simple one', async () => {
    const simple = await user.agent.post('/api/documents').send({
      title: 'Easy',
      text: 'The dog ran fast. It was fun.',
      sourceType: 'PASTE',
      language: 'en',
    });

    const dense = await user.agent.post('/api/documents').send({
      title: 'Hard',
      text:
        'Notwithstanding the aforementioned considerations, the committee determined that ' +
        'implementation of the recommended accessibility modifications necessitated ' +
        'substantial additional appropriations.',
      sourceType: 'PASTE',
      language: 'en',
    });

    expect(dense.body.fleschKincaidGrade).toBeGreaterThan(simple.body.fleschKincaidGrade);
  });

  it('keeps the untouched text as an ORIGINAL version', async () => {
    const id = await createDocument(user, 'With a version', 'Original wording here.');
    const res = await user.agent.get(`/api/documents/${id}/versions`);

    expect(res.status).toBe(200);
    expect(res.body.versions).toHaveLength(1);
    expect(res.body.versions[0]).toMatchObject({
      kind: 'ORIGINAL',
      text: 'Original wording here.',
    });
  });

  it('recomputes the derived values when the text is edited', async () => {
    const id = await createDocument(user, 'Edit me', 'Short text.');
    const before = await user.agent.get(`/api/documents/${id}`);

    const res = await user.agent
      .patch(`/api/documents/${id}`)
      .send({ text: 'A noticeably longer piece of text with rather more words inside it.' });

    expect(res.status).toBe(200);
    expect(res.body.wordCount).toBeGreaterThan(before.body.wordCount);
    expect(res.body.fleschKincaidGrade).not.toBe(before.body.fleschKincaidGrade);
  });

  it('adds a simplified version without losing the original', async () => {
    const id = await createDocument(
      user,
      'To simplify',
      'The precipitation descended with considerable velocity.',
    );

    await user.agent
      .post(`/api/documents/${id}/versions`)
      .send({ kind: 'SIMPLIFIED', text: 'The rain fell fast.', provider: 'mock' })
      .expect(201);

    const res = await user.agent.get(`/api/documents/${id}/versions`);
    const kinds = (res.body.versions as Array<{ kind: string }>).map((v) => v.kind);

    expect(kinds).toContain('ORIGINAL');
    expect(kinds).toContain('SIMPLIFIED');

    const doc = await user.agent.get(`/api/documents/${id}`);
    expect(doc.body.extractedText).toContain('precipitation');
  });

  it('rejects an empty document', async () => {
    const res = await user.agent
      .post('/api/documents')
      .send({ title: 'Empty', text: '', sourceType: 'PASTE' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('rejects an unknown source type', async () => {
    const res = await user.agent
      .post('/api/documents')
      .send({ title: 'Odd', text: 'Some text.', sourceType: 'FAX' });

    expect(res.status).toBe(400);
  });

  it('lists newest first and pages with a cursor', async () => {
    const fresh = await registerUser(instance, 'Pager');
    for (const title of ['One', 'Two', 'Three']) {
      await createDocument(fresh, title, `Text for ${title}.`);
    }

    const firstPage = await fresh.agent.get('/api/documents').query({ limit: 2 });
    expect(firstPage.status).toBe(200);
    expect(firstPage.body.documents).toHaveLength(2);
    expect(firstPage.body.nextCursor).toBeTruthy();

    const secondPage = await fresh.agent
      .get('/api/documents')
      .query({ limit: 2, cursor: firstPage.body.nextCursor });

    expect(secondPage.body.documents).toHaveLength(1);
    expect(secondPage.body.nextCursor).toBeNull();

    const ids = [...firstPage.body.documents, ...secondPage.body.documents].map(
      (d: { id: string }) => d.id,
    );
    expect(new Set(ids).size).toBe(3);
  });

  it('deletes a document and its versions', async () => {
    const id = await createDocument(user, 'Delete me', 'Going away.');

    await user.agent.delete(`/api/documents/${id}`).expect(204);

    await user.agent.get(`/api/documents/${id}`).expect(404);
    expect(await prisma.documentVersion.count({ where: { documentId: id } })).toBe(0);
  });
});

describe.skipIf(hasDb)('documents (skipped)', () => {
  it('needs a reachable DATABASE_URL', () => {
    expect(hasDb).toBe(false);
  });
});
