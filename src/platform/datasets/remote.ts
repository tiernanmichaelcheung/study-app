import {
  catalogSchema,
  datasetSchema,
  mediaPaths,
  type CatalogEntry,
} from '@/platform/contracts/study';
import { study } from '@/platform/cards/service';
import { sha256 } from '@/platform/media/media';
import { strFromU8 } from 'fflate';
const LIMIT = 350 * 1024 * 1024;
export function catalogAddress(raw: string) {
  const url = new URL(raw.trim());
  if (
    url.protocol !== 'https:' &&
    !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
  )
    throw new Error('Use an HTTPS catalog URL.');
  if (url.username || url.password || url.hash) throw new Error('Invalid catalog URL.');
  return url.href;
}
async function fetchBytes(url: string, max: number) {
  const response = await fetch(url, {
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) throw new Error('Download failed: HTTP ' + response.status);
  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > max) throw new Error('Download exceeds allowed size.');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const result = new Uint8Array(length);
  let pos = 0;
  for (const c of chunks) {
    result.set(c, pos);
    pos += c.length;
  }
  return result;
}
export async function fetchCatalog(raw: string) {
  const url = catalogAddress(raw);
  return catalogSchema.parse(JSON.parse(strFromU8(await fetchBytes(url, 10 * 1024 * 1024))));
}
async function verified(url: string, bytes: number, hash: string) {
  const data = await fetchBytes(url, bytes);
  if (data.length !== bytes || (await sha256(data)) !== hash)
    throw new Error('File integrity check failed: ' + url);
  return data;
}
export async function downloadDataset(
  raw: string,
  entry: CatalogEntry,
  onProgress: (done: number, total: number) => void = () => {},
) {
  const url = catalogAddress(raw);
  const size = entry.bytes + entry.media.reduce((s, m) => s + m.bytes, 0);
  if (size > LIMIT) throw new Error('Set exceeds 350 MB. Split it into smaller sets.');
  const data = datasetSchema.parse(
    JSON.parse(strFromU8(await verified(new URL(entry.path, url).href, entry.bytes, entry.sha256))),
  );
  if (
    data.id !== entry.id ||
    data.version !== entry.version ||
    data.schemaVersion !== entry.schemaVersion ||
    data.cards.length !== entry.cardCount
  )
    throw new Error('Catalog and dataset disagree.');
  const expected = mediaPaths(data);
  if (
    expected.length !== entry.media.length ||
    expected.some((p) => !entry.media.find((m) => m.path === p))
  )
    throw new Error('Catalog media list does not match dataset.');
  const files = new Map<string, Uint8Array>();
  const base = new URL(entry.path, url);
  let done = entry.bytes;
  onProgress(done, size);
  for (const m of entry.media) {
    const existing = await study.getMedia(m.sha256);
    const existingBytes = existing ? new Uint8Array(await existing.arrayBuffer()) : undefined;
    const bytes =
      existingBytes &&
      existingBytes.length === m.bytes &&
      (await sha256(existingBytes)) === m.sha256
        ? existingBytes
        : await verified(new URL(m.path, base).href, m.bytes, m.sha256);
    files.set(m.path, bytes);
    done += m.bytes;
    onProgress(done, size);
  }
  await study.install(data, files, 'remote', url);
}
