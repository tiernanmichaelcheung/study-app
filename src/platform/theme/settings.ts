import { db } from '@/platform/database/db';
import { z } from 'zod';
import type { Settings } from '@/platform/contracts/study';
export const defaults: Settings = {
  theme: 'system',
  catalogUrl:
    import.meta.env.VITE_CATALOG_URL ||
    (typeof location !== 'undefined' && location.hostname.endsWith('.github.io')
      ? location.origin + '/study-datasets/catalog.json'
      : ''),
};
export const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']),
  catalogUrl: z.string().max(2048),
});
export async function getSettings(): Promise<Settings> {
  const result = settingsSchema.safeParse((await db.settings.get('preferences'))?.value);
  return result.success ? result.data : defaults;
}
export async function saveSettings(prefs: Settings) {
  await db.settings.put({ key: 'preferences', value: settingsSchema.parse(prefs) });
}
