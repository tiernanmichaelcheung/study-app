import { db, type StudyDatabase } from '@/platform/database/db';
import type {
  Card,
  Dataset,
  Filter,
  InstalledDataset,
  StudyCard,
} from '@/platform/contracts/study';
import { datasetSchema, mediaPaths } from '@/platform/contracts/study';
import { prepareImage } from '@/platform/media/media';

export class StudyService {
  constructor(private database: StudyDatabase = db) {}
  async getDatasets() {
    return this.database.datasets.orderBy('name').toArray();
  }
  async getDataset(id: string) {
    return this.database.datasets.get(id);
  }
  async getCards(id: string, filter: Filter = 'all'): Promise<StudyCard[]> {
    return this.database.transaction('r', this.database.cards, this.database.stars, async () => {
      const rows = await this.database.cards.where('datasetId').equals(id).toArray();
      const stars = new Set(
        (await this.database.stars.where('datasetId').equals(id).toArray()).map((s) => s.cardId),
      );
      return rows
        .sort((a, b) => a.position - b.position)
        .map(({ id, front, back, tags }) => ({ id, front, back, tags, starred: stars.has(id) }))
        .filter((c) => filter === 'all' || c.starred === (filter === 'starred'));
    });
  }
  async setStarred(datasetId: string, cardId: string, starred: boolean) {
    await this.database.transaction('rw', this.database.cards, this.database.stars, async () => {
      if (starred && (await this.database.cards.get([datasetId, cardId])))
        await this.database.stars.put({ datasetId, cardId, starredAt: Date.now() });
      if (!starred) await this.database.stars.delete([datasetId, cardId]);
    });
  }
  async starMany(datasetId: string, cardIds: string[]) {
    await this.database.transaction('rw', this.database.cards, this.database.stars, async () => {
      for (const cardId of new Set(cardIds))
        if (await this.database.cards.get([datasetId, cardId]))
          await this.database.stars.put({ datasetId, cardId, starredAt: Date.now() });
    });
  }
  async getMedia(hash: string) {
    return (await this.database.media.get(hash))?.blob;
  }
  async install(
    input: Dataset,
    files: Map<string, Uint8Array>,
    source: 'local' | 'remote',
    catalogUrl?: string,
  ) {
    const data = datasetSchema.parse(input);
    const existing = await this.database.datasets.get(data.id);
    if (
      existing &&
      (existing.source !== source || (source === 'remote' && existing.catalogUrl !== catalogUrl))
    )
      throw new Error('Dataset ID is already used by another source.');
    const media: Record<string, string> = {};
    const prepared: Awaited<ReturnType<typeof prepareImage>>[] = [];
    for (const path of mediaPaths(data)) {
      const bytes = files.get(path);
      if (!bytes) throw new Error('Missing image: ' + path);
      const row = await prepareImage(bytes);
      media[path] = row.hash;
      prepared.push(row);
    }
    const { cards, ...meta } = data;
    const dataset: InstalledDataset = {
      ...meta,
      source,
      cardCount: cards.length,
      media,
      catalogUrl,
    };
    await this.database.transaction(
      'rw',
      this.database.datasets,
      this.database.cards,
      this.database.media,
      async () => {
        const current = await this.database.datasets.get(data.id);
        if (
          current &&
          (current.source !== source ||
            (source === 'remote' && current.catalogUrl !== catalogUrl) ||
            current.version >= data.version)
        ) {
          throw new Error('Dataset changed while installing, or version is not newer.');
        }
        await this.database.media.bulkPut(prepared);
        await this.database.cards.where('datasetId').equals(data.id).delete();
        await this.database.cards.bulkPut(
          cards.map((c, position) => ({ ...c, datasetId: data.id, position })),
        );
        await this.database.datasets.put(dataset);
      },
    );
  }
  async getDatasetData(id: string): Promise<{ dataset: Dataset; files: Map<string, Uint8Array> }> {
    const stored = await this.getDataset(id);
    if (!stored) throw new Error('Set not found');
    const cards: Card[] = (await this.getCards(id)).map(({ id, front, back, tags }) => ({
      id,
      front,
      back,
      tags,
    }));
    const files = new Map<string, Uint8Array>();
    for (const [path, hash] of Object.entries(stored.media)) {
      const blob = await this.getMedia(hash);
      if (!blob) throw new Error('Missing local image: ' + path);
      files.set(path, new Uint8Array(await blob.arrayBuffer()));
    }
    return {
      dataset: {
        schemaVersion: 1,
        id: stored.id,
        name: stored.name,
        description: stored.description,
        version: stored.version,
        cards,
      },
      files,
    };
  }
  async removeDataset(id: string) {
    await this.database.transaction(
      'rw',
      this.database.datasets,
      this.database.cards,
      this.database.sessions,
      async () => {
        await this.database.datasets.delete(id);
        await this.database.cards.where('datasetId').equals(id).delete();
        await this.database.sessions.where('datasetId').equals(id).delete();
        // Stars and results intentionally survive removal and reinstallation.
      },
    );
  }
  async duplicate(id: string) {
    const { dataset, files } = await this.getDatasetData(id);
    const newId = crypto.randomUUID();
    await this.install(
      { ...dataset, id: newId, name: dataset.name + ' (copy)', version: 1 },
      files,
      'local',
    );
    return newId;
  }
  async saveSession(row: Parameters<StudyDatabase['sessions']['put']>[0]) {
    await this.database.sessions.put(row);
  }
  async getSession(id: string) {
    return this.database.sessions.get(id);
  }
  async clearSession(id: string) {
    await this.database.sessions.delete(id);
  }
  async completeTest(
    result: Parameters<StudyDatabase['testResults']['put']>[0],
    sessionId: string,
  ) {
    await this.database.transaction(
      'rw',
      this.database.testResults,
      this.database.sessions,
      async () => {
        await this.database.testResults.put(result);
        await this.database.sessions.delete(sessionId);
      },
    );
  }
  async getResults(id: string) {
    return (await this.database.testResults.where('datasetId').equals(id).toArray()).sort(
      (a, b) => b.completedAt - a.completedAt,
    );
  }
  async getModuleValue(moduleId: string, key: string) {
    return (await this.database.moduleData.get([moduleId, key]))?.value;
  }
  async setModuleValue(moduleId: string, key: string, value: unknown) {
    await this.database.moduleData.put({ moduleId, key, value });
  }
}
export const study = new StudyService();
