import { z } from 'zod';
import { strFromU8, strToU8, zipSync } from 'fflate';
import { db } from '@/platform/database/db';
import {
  cardSchema,
  identifier,
  hashSchema,
  safePath,
  mediaPaths,
  datasetSchema,
} from '@/platform/contracts/study';
import { prepareImage } from '@/platform/media/media';
import { unpack, saveFile, MAX_ARCHIVE } from '@/platform/datasets/io';
const string = z.string().min(1).max(300);
const timestamp = z.number().finite().nonnegative();
const schema = z
  .object({
    schemaVersion: z.literal(1),
    datasets: z.array(
      z.object({
        id: identifier,
        name: z.string().min(1).max(150),
        description: z.string().max(2000).optional(),
        version: z.number().int().positive(),
        schemaVersion: z.literal(1),
        source: z.enum(['local', 'remote']),
        cardCount: z.number().int().nonnegative(),
        media: z.record(safePath, hashSchema),
        catalogUrl: z.string().optional(),
      }),
    ),
    cards: z.array(
      cardSchema.extend({ datasetId: identifier, position: z.number().int().nonnegative() }),
    ),
    stars: z.array(z.object({ datasetId: identifier, cardId: identifier, starredAt: timestamp })),
    sessions: z.array(
      z.object({
        id: string,
        moduleId: identifier,
        datasetId: identifier,
        version: z.number().int().positive(),
        data: z.unknown(),
        updatedAt: timestamp,
      }),
    ),
    testResults: z.array(
      z.object({
        id: string,
        datasetId: identifier,
        completedAt: timestamp,
        correct: z.number().int().nonnegative(),
        total: z.number().int().positive(),
        data: z.unknown(),
      }),
    ),
    settings: z.array(z.object({ key: string, value: z.unknown() })),
    moduleData: z.array(z.object({ moduleId: identifier, key: string, value: z.unknown() })),
    hashes: z.array(hashSchema),
  })
  .strict();
export async function exportBackup() {
  const snapshot = await db.transaction('r', db.tables, async () => ({
    schemaVersion: 1 as const,
    datasets: await db.datasets.toArray(),
    cards: await db.cards.toArray(),
    stars: await db.stars.toArray(),
    sessions: await db.sessions.toArray(),
    testResults: await db.testResults.toArray(),
    settings: await db.settings.toArray(),
    moduleData: await db.moduleData.toArray(),
    media: await db.media.toArray(),
  }));
  const { media, ...records } = snapshot;
  const files: Record<string, Uint8Array> = {
    'backup.json': strToU8(JSON.stringify({ ...records, hashes: media.map((m) => m.hash) })),
  };
  let total = files['backup.json'].length;
  for (const m of media) {
    const bytes = new Uint8Array(await m.blob.arrayBuffer());
    total += bytes.length;
    if (total > MAX_ARCHIVE)
      throw new Error('Backup exceeds 350 MB. Export individual sets instead.');
    files['media/' + m.hash] = bytes;
  }
  saveFile(
    'study-backup-' + new Date().toISOString().slice(0, 10) + '.zip',
    zipSync(files, { level: 3 }),
  );
}
export async function restoreBackup(file: File) {
  if (file.size > MAX_ARCHIVE) throw new Error('Backup exceeds 350 MB.');
  const files = unpack(new Uint8Array(await file.arrayBuffer()));
  if (!files['backup.json']) throw new Error('Not a Study backup.');
  const b = schema.parse(JSON.parse(strFromU8(files['backup.json'])));
  const distinct = (items: unknown[], label: string) => {
    if (new Set(items).size !== items.length) throw new Error('Duplicate ' + label);
  };
  distinct(
    b.datasets.map((d) => d.id),
    'dataset IDs',
  );
  distinct(
    b.cards.map((c) => c.datasetId + ':' + c.id),
    'card IDs',
  );
  distinct(
    b.stars.map((s) => s.datasetId + ':' + s.cardId),
    'stars',
  );
  distinct(b.hashes, 'image hashes');
  const media = await Promise.all(
    b.hashes.map(async (hash) => {
      const bytes = files['media/' + hash];
      if (!bytes) throw new Error('Missing backup image');
      const img = await prepareImage(bytes);
      if (img.hash !== hash) throw new Error('Backup image hash mismatch');
      return img;
    }),
  );
  const ids = new Set(b.datasets.map((d) => d.id));
  const hashes = new Set(b.hashes);
  if (b.cards.some((c) => !ids.has(c.datasetId))) throw new Error('Orphaned card');
  for (const d of b.datasets) {
    const cards = b.cards
      .filter((c) => c.datasetId === d.id)
      .map(({ id, front, back, tags }) => ({ id, front, back, tags }));
    const parsed = datasetSchema.parse({
      schemaVersion: 1,
      id: d.id,
      name: d.name,
      description: d.description,
      version: d.version,
      cards,
    });
    if (
      cards.length !== d.cardCount ||
      mediaPaths(parsed).some((p) => !d.media[p] || !hashes.has(d.media[p]))
    )
      throw new Error('Backup set incomplete');
  }
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
    await db.datasets.bulkAdd(b.datasets);
    await db.cards.bulkAdd(b.cards);
    await db.media.bulkAdd(media);
    await db.stars.bulkAdd(b.stars);
    await db.sessions.bulkAdd(b.sessions);
    await db.testResults.bulkAdd(b.testResults);
    await db.settings.bulkAdd(b.settings);
    await db.moduleData.bulkAdd(b.moduleData);
  });
}
