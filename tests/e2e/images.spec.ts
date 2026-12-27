import { test, expect } from '@playwright/test';
import { zipSync, strToU8 } from 'fflate';
test('image in imported set survives offline reopen', async ({ page, context }) => {
  // A tiny valid transparent PNG.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/s0AAAAASUVORK5CYII=',
    'base64',
  );
  const json = {
    schemaVersion: 1,
    id: 'image-example',
    name: 'Image example',
    version: 1,
    cards: [{ id: 'one', front: { media: ['media/one.png'] }, back: { text: 'One' } }],
  };
  const zip = zipSync({ 'dataset.json': strToU8(JSON.stringify(json)), 'media/one.png': png });
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await page
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'example.zip', mimeType: 'application/zip', buffer: Buffer.from(zip) });
  await page.getByRole('link', { name: 'Flashcards', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Flip card' }).locator('img')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  const img = page.getByRole('button', { name: 'Flip card' }).locator('img');
  await expect(img).toBeVisible();
  await expect.poll(async () => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1);
});
