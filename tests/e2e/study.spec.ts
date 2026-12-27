import { test, expect } from '@playwright/test';
test('create set, star, flip, reverse, test starred cards, reopen offline', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.getByRole('link', { name: 'Library', exact: true }).click();
  await page.getByRole('link', { name: 'Create', exact: true }).click();
  await page.getByLabel('Set name').fill('Networking test');
  await page.getByRole('textbox', { name: 'Front', exact: true }).fill('HTTPS');
  await page.getByRole('textbox', { name: 'Back', exact: true }).fill('443');
  await page.getByRole('button', { name: 'Add card' }).click();
  await page.getByRole('textbox', { name: 'Front', exact: true }).nth(1).fill('SSH');
  await page.getByRole('textbox', { name: 'Back', exact: true }).nth(1).fill('22');
  await page.getByRole('button', { name: 'Save set' }).click();
  await page.getByRole('link', { name: 'Flashcards', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Flip card' })).toContainText('HTTPS');
  await page.getByRole('button', { name: 'Star card' }).click();
  await expect(page.getByRole('button', { name: 'Unstar card' })).toBeVisible();
  await page.getByRole('button', { name: 'Flip card' }).click();
  await expect(page.getByRole('button', { name: 'Flip card' })).toContainText('443');
  await page.getByRole('button', { name: 'Back first' }).click();
  await expect(page.getByRole('button', { name: 'Flip card' })).toContainText('443');
  await page.getByLabel('Cards to review').selectOption('starred');
  await page.getByRole('button', { name: 'Flip card' }).click();
  await expect(page.getByRole('button', { name: 'Flip card' })).toContainText('HTTPS');
  await page.getByRole('link', { name: 'Test this set' }).click();
  await page.getByRole('button', { name: 'Starred only (1)', exact: true }).click();
  await expect(page.getByText(/Up to 1 compatible questions/)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Multiple choice' }).uncheck();
  await page.getByRole('button', { name: 'Start test' }).click();
  await page.getByRole('textbox', { name: 'Your answer' }).fill('443');
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByText('100%', { exact: true })).toBeVisible();
  await expect(page.getByText('1 of 1 correct')).toBeVisible();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Networking test')).toBeVisible();
  await page.getByRole('link', { name: 'Study', exact: true }).last().click();
  await expect(page.getByRole('button', { name: 'Unstar card' })).toBeVisible();
});
