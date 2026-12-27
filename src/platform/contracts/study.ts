import { z } from 'zod';

export const identifier = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/);
export const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const safePath = z
  .string()
  .min(1)
  .max(240)
  .refine(
    (p) =>
      p.split('/').every((s) => /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(s) && s !== '..' && s !== '.'),
    'Unsafe relative path',
  );
export const sideSchema = z
  .object({
    text: z.string().max(20000).optional(),
    media: z.array(safePath).max(8).optional(),
    acceptedAnswers: z.array(z.string().min(1).max(20000)).max(50).optional(),
  })
  .strict()
  .refine((s) => Boolean(s.text?.trim() || s.media?.length), 'Each side needs text or an image');
export const cardSchema = z
  .object({
    id: identifier,
    front: sideSchema,
    back: sideSchema,
    tags: z.array(z.string().max(100)).max(30).optional(),
  })
  .strict();
export const datasetSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: identifier,
    name: z.string().trim().min(1).max(150),
    description: z.string().max(2000).optional(),
    version: z.number().int().positive(),
    cards: z.array(cardSchema).max(50000),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (new Set(d.cards.map((c) => c.id)).size !== d.cards.length) {
      ctx.addIssue({ code: 'custom', message: 'Duplicate card IDs', path: ['cards'] });
    }
  });
export const mediaFileSchema = z
  .object({
    path: safePath,
    sha256: hashSchema,
    bytes: z
      .number()
      .int()
      .positive()
      .max(10 * 1024 * 1024),
  })
  .strict();
export const catalogEntrySchema = z
  .object({
    id: identifier,
    name: z.string().min(1).max(150),
    description: z.string().max(2000).optional(),
    version: z.number().int().positive(),
    schemaVersion: z.literal(1),
    cardCount: z.number().int().nonnegative().max(50000),
    path: safePath,
    sha256: hashSchema,
    bytes: z
      .number()
      .int()
      .positive()
      .max(30 * 1024 * 1024),
    media: z.array(mediaFileSchema).max(50000),
  })
  .strict()
  .refine(
    (e) => new Set(e.media.map((m) => m.path)).size === e.media.length,
    'Duplicate media path',
  );
export const catalogSchema = z
  .object({ schemaVersion: z.literal(1), datasets: z.array(catalogEntrySchema).max(10000) })
  .strict()
  .refine(
    (c) => new Set(c.datasets.map((d) => d.id)).size === c.datasets.length,
    'Duplicate dataset ID',
  );
export type CardSide = z.infer<typeof sideSchema>;
export type Card = z.infer<typeof cardSchema>;
export type Dataset = z.infer<typeof datasetSchema>;
export type CatalogEntry = z.infer<typeof catalogEntrySchema>;
export type Catalog = z.infer<typeof catalogSchema>;
export type Direction = 'front' | 'back';
export type Filter = 'all' | 'starred' | 'unstarred';
export type StudyCard = Card & { starred: boolean };
export type InstalledDataset = Omit<Dataset, 'cards'> & {
  source: 'local' | 'remote';
  cardCount: number;
  media: Record<string, string>;
  catalogUrl?: string;
};
export type Settings = { theme: 'system' | 'light' | 'dark'; catalogUrl: string };
export function mediaPaths(dataset: Dataset) {
  return [
    ...new Set(dataset.cards.flatMap((c) => [...(c.front.media || []), ...(c.back.media || [])])),
  ];
}
export function sides(card: Card, direction: Direction): [CardSide, CardSide] {
  return direction === 'front' ? [card.front, card.back] : [card.back, card.front];
}
