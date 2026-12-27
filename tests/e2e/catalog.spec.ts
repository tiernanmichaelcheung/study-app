import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const bytes = Buffer.from(
  JSON.stringify({
    schemaVersion: 1,
    id: 'remote-set',
    name: 'Remote set',
    version: 1,
    cards: [{ id: 'stable', front: { text: 'Hello' }, back: { text: 'World' } }],
  }),
);
const hash = createHash('sha256').update(bytes).digest('hex');
const catalog = {
  schemaVersion: 1,
  datasets: [
    {
      id: 'remote-set',
      name: 'Remote set',
      version: 1,
      schemaVersion: 1,
      cardCount: 1,
      path: 'sets/remote-set/dataset.json',
      sha256: hash,
      bytes: bytes.length,
      media: [],
    },
  ],
};
test('remote catalog install and backup restore', async ({ page }) => {
  await page.route('https://example.test/**', async (route) => {
    const isCatalog = route.request().url().endsWith('catalog.json');
    await route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
      body: isCatalog ? JSON.stringify(catalog) : bytes,
    });
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Catalog URL').fill('https://example.test/catalog.json');
  await page.getByRole('button', { name: 'Save catalog' }).click();
  await expect(page.getByText('Catalog saved.')).toBeVisible();
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Discover' }).click();
  await page.getByRole('button', { name: 'Refresh catalog' }).click();
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  await expect(page.getByText('Remote set is ready offline.')).toBeVisible();
  await page.getByRole('button', { name: 'Downloaded & local' }).click();
  await page.getByRole('link', { name: /Remote set/ }).click();
  await page.getByRole('button', { name: 'Star card' }).click();
  await expect(page.getByRole('button', { name: 'Unstar card' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export full backup' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await page.getByRole('link', { name: /Remote set/ }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByText('No downloaded sets')).toBeVisible();
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
  await page.getByLabel('Choose backup ZIP').setInputFiles({
    name: 'backup.zip',
    mimeType: 'application/zip',
    buffer: await readFile(path!),
  });
  await page.getByRole('button', { name: 'Review restore' }).click();
  await page.getByRole('button', { name: 'Replace all local data' }).click();
  await expect(page.getByText('Backup restored.')).toBeVisible();
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await page.getByRole('link', { name: /Remote set/ }).click();
  await expect(page.getByRole('button', { name: 'Unstar card' })).toBeVisible();
});
