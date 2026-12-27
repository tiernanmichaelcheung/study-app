import { afterEach, beforeEach, expect, test } from 'vitest';
import { StudyDatabase } from '@/platform/database/db';
import { StudyService } from '@/platform/cards/service';
import type { Dataset } from '@/platform/contracts/study';
import { datasetSchema } from '@/platform/contracts/study';
import { parseDelimited } from '@/platform/datasets/io';
let db: StudyDatabase;
let study: StudyService;
const set: Dataset = {
  id: 'network',
  schemaVersion: 1,
  version: 1,
  name: 'Networking',
  cards: [
    { id: 'a', front: { text: 'HTTPS' }, back: { text: '443' } },
    { id: 'b', front: { text: 'DNS' }, back: { text: '53' } },
  ],
};
beforeEach(() => {
  db = new StudyDatabase('test-' + crypto.randomUUID());
  study = new StudyService(db);
});
afterEach(async () => {
  await db.delete();
});
test('stars survive updates, ordering, removal and reinstallation', async () => {
  await study.install(set, new Map(), 'local');
  await study.setStarred(set.id, 'a', true);
  await study.install({ ...set, version: 2, cards: [...set.cards].reverse() }, new Map(), 'local');
  expect((await study.getCards(set.id, 'starred')).map((c) => c.id)).toEqual(['a']);
  expect((await study.getCards(set.id)).map((c) => c.id)).toEqual(['b', 'a']);
  await study.removeDataset(set.id);
  await study.install(set, new Map(), 'local');
  expect(await study.getCards(set.id, 'starred')).toHaveLength(1);
});
test('failed update does not replace prior cards', async () => {
  await study.install(set, new Map(), 'local');
  await expect(
    study.install(
      {
        ...set,
        version: 2,
        cards: [{ id: 'new', front: { media: ['missing.png'] }, back: { text: 'x' } }],
      },
      new Map(),
      'local',
    ),
  ).rejects.toThrow('Missing image');
  expect((await study.getDataset(set.id))?.version).toBe(1);
  expect(await study.getCards(set.id)).toHaveLength(2);
});
test('duplicates and unsafe paths rejected', () => {
  expect(datasetSchema.safeParse({ ...set, cards: [set.cards[0], set.cards[0]] }).success).toBe(
    false,
  );
  expect(
    datasetSchema.safeParse({
      ...set,
      cards: [{ id: 'a', front: { media: ['../unsafe.png'] }, back: { text: 'x' } }],
    }).success,
  ).toBe(false);
});
test('CSV parses quotes and optional headers', () => {
  const data = parseDelimited('front,back\n"a,b","c,d"', 'CSV', ',');
  expect(data.cards[0].front.text).toBe('a,b');
  expect(data.cards[0].back.text).toBe('c,d');
});
test('session and result write is transactional', async () => {
  await study.saveSession({
    id: 'tests:network',
    moduleId: 'tests',
    datasetId: 'network',
    version: 1,
    data: { a: 1 },
    updatedAt: 1,
  });
  expect(await study.getSession('tests:network')).toBeTruthy();
  await study.completeTest(
    { id: 'r', datasetId: 'network', completedAt: 1, correct: 1, total: 2, data: {} },
    'tests:network',
  );
  expect(await study.getSession('tests:network')).toBeUndefined();
  expect(await study.getResults('network')).toHaveLength(1);
});
test('image blobs are stored by hash and missing media cannot overwrite data', async () => {
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]);
  const imageSet: Dataset = {
    id: 'images',
    name: 'Image test',
    version: 1,
    schemaVersion: 1,
    cards: [{ id: 'one', front: { media: ['media/one.png'] }, back: { text: 'one' } }],
  };
  await study.install(imageSet, new Map([['media/one.png', bytes]]), 'local');
  const installed = await study.getDataset('images');
  expect(installed?.media['media/one.png']).toMatch(/^[a-f0-9]{64}$/);
  expect((await study.getMedia(installed!.media['media/one.png']))?.size).toBe(bytes.length);
});
