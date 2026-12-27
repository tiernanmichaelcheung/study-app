import { test, expect, afterEach } from 'vitest';
import { File as NodeFile } from 'node:buffer';
import { zipSync, strToU8 } from 'fflate';
import { restoreBackup } from '@/platform/backups/backup';
import { db } from '@/platform/database/db';
import { study } from '@/platform/cards/service';
afterEach(async () => {
  await db.transaction('rw', db.tables, async () => {
    for (const t of db.tables) await t.clear();
  });
});
test('restore validates archive and replaces database atomically', async () => {
  await study.install(
    { id: 'old', name: 'Old', version: 1, schemaVersion: 1, cards: [] },
    new Map(),
    'local',
  );
  const record = {
    schemaVersion: 1,
    datasets: [
      {
        id: 'new',
        name: 'New',
        version: 1,
        schemaVersion: 1,
        source: 'local',
        cardCount: 1,
        media: {},
      },
    ],
    cards: [{ datasetId: 'new', position: 0, id: 'a', front: { text: 'A' }, back: { text: 'B' } }],
    stars: [{ datasetId: 'new', cardId: 'a', starredAt: 1 }],
    sessions: [],
    testResults: [],
    settings: [],
    moduleData: [],
    hashes: [],
  };
  const makeFile = (r: unknown) =>
    new NodeFile(
      [zipSync({ 'backup.json': strToU8(JSON.stringify(r)) })],
      'backup.zip',
    ) as unknown as File;
  await expect(restoreBackup(makeFile({ ...record, cards: [] }))).rejects.toThrow(
    'Backup set incomplete',
  );
  expect(await study.getDataset('old')).toBeTruthy();
  await restoreBackup(makeFile(record));
  expect(await study.getDataset('old')).toBeUndefined();
  expect((await study.getCards('new', 'starred')).map((c) => c.id)).toEqual(['a']);
});
