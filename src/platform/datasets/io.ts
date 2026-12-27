import Papa from 'papaparse';
import { strFromU8, strToU8, zipSync, unzipSync } from 'fflate';
import { datasetSchema, mediaPaths, safePath, type Dataset } from '@/platform/contracts/study';
import { study } from '@/platform/cards/service';

export const MAX_ARCHIVE = 350 * 1024 * 1024;
export function unpack(bytes: Uint8Array) {
  if (bytes.length > MAX_ARCHIVE) throw new Error('Archive is too large.');
  let total = 0,
    count = 0;
  return unzipSync(bytes, {
    filter: (file) => {
      if (file.name.endsWith('/')) return false;
      safePath.parse(file.name);
      total += file.originalSize;
      count++;
      if (total > MAX_ARCHIVE || count > 50000) throw new Error('Archive exceeds safe limits.');
      return true;
    },
  });
}
export function parseDelimited(text: string, name: string, delimiter?: string): Dataset {
  const parsed = Papa.parse<string[]>(text, {
    delimiter: delimiter || '',
    skipEmptyLines: 'greedy',
  });
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  const rows = parsed.data;
  if (
    rows[0]?.[0]?.trim().toLowerCase() === 'front' &&
    rows[0]?.[1]?.trim().toLowerCase() === 'back'
  )
    rows.shift();
  if (!rows.length || rows.some((r) => r.length !== 2 || !r[0].trim() || !r[1].trim()))
    throw new Error('Expected two columns: front and back (nonempty).');
  return datasetSchema.parse({
    id: crypto.randomUUID(),
    name,
    version: 1,
    schemaVersion: 1,
    cards: rows.map((r) => ({
      id: crypto.randomUUID(),
      front: { text: r[0] },
      back: { text: r[1] },
    })),
  });
}
export async function importSet(file: File) {
  if (file.size > MAX_ARCHIVE) throw new Error('Import file is too large.');
  let dataset: Dataset;
  const files = new Map<string, Uint8Array>();
  const name = file.name.replace(/\.[^.]+$/, '');
  if (/\.zip$/i.test(file.name)) {
    const contents = unpack(new Uint8Array(await file.arrayBuffer()));
    if (!contents['dataset.json']) throw new Error('ZIP needs dataset.json at its root.');
    dataset = datasetSchema.parse(JSON.parse(strFromU8(contents['dataset.json'])));
    for (const path of mediaPaths(dataset)) {
      if (!contents[path]) throw new Error('Missing ' + path);
      files.set(path, contents[path]);
    }
  } else if (/\.json$/i.test(file.name)) {
    dataset = datasetSchema.parse(JSON.parse(await file.text()));
  } else {
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) throw new Error('Choose CSV, TSV, TXT, JSON or ZIP.');
    dataset = parseDelimited(
      await file.text(),
      name,
      /\.csv$/i.test(file.name) ? ',' : /\.tsv$/i.test(file.name) ? '\t' : undefined,
    );
  }
  // Imports are independent personal copies and cannot overwrite an existing set.
  dataset = { ...dataset, id: crypto.randomUUID(), version: 1 };
  await study.install(dataset, files, 'local');
  return dataset.id;
}
export function saveFile(name: string, bytes: Uint8Array, type = 'application/zip') {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function exportSet(id: string) {
  const { dataset, files } = await study.getDatasetData(id);
  const contents: Record<string, Uint8Array> = {
    'dataset.json': strToU8(JSON.stringify(dataset, null, 2)),
  };
  for (const [path, data] of files) contents[path] = data;
  saveFile(id + '.zip', zipSync(contents, { level: 3 }));
}
