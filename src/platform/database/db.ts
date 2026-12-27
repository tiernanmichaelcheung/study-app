import Dexie, { type Table } from 'dexie';
import type { Card, InstalledDataset } from '@/platform/contracts/study';
export type CardRow = Card & { datasetId: string; position: number };
export type MediaRow = { hash: string; blob: Blob };
export type Star = { datasetId: string; cardId: string; starredAt: number };
export type SessionRow = {
  id: string;
  moduleId: string;
  datasetId: string;
  version: number;
  data: unknown;
  updatedAt: number;
};
export type ResultRow = {
  id: string;
  datasetId: string;
  completedAt: number;
  correct: number;
  total: number;
  data: unknown;
};
export type SettingRow = { key: string; value: unknown };
export type ModuleRow = { moduleId: string; key: string; value: unknown };

export class StudyDatabase extends Dexie {
  datasets!: Table<InstalledDataset, string>;
  cards!: Table<CardRow, [string, string]>;
  media!: Table<MediaRow, string>;
  stars!: Table<Star, [string, string]>;
  sessions!: Table<SessionRow, string>;
  testResults!: Table<ResultRow, string>;
  settings!: Table<SettingRow, string>;
  moduleData!: Table<ModuleRow, [string, string]>;
  constructor(name = 'study-v1') {
    super(name);
    // Never edit a released version: add version(2).stores(...).upgrade(...).
    this.version(1).stores({
      datasets: 'id,name,source',
      cards: '[datasetId+id],datasetId',
      media: 'hash',
      stars: '[datasetId+cardId],datasetId',
      sessions: 'id,moduleId,datasetId',
      testResults: 'id,datasetId,completedAt',
      settings: 'key',
      moduleData: '[moduleId+key],moduleId',
    });
  }
}
export const db = new StudyDatabase();
