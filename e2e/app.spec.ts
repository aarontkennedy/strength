import { expect, test } from '@playwright/test';

const COUNT = 43;

test('opens an exercise from the list and steps through its positions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('link', { name: 'Exercises' }).click();
  await expect(page.getByRole('heading', { name: 'Exercises', exact: true })).toBeVisible();
  await expect(page.locator('.ex-card')).toHaveCount(COUNT);

  await page.getByRole('link', { name: /^Barbell deadlift/ }).click();
  await expect(page.getByRole('heading', { name: 'Barbell deadlift' })).toBeVisible();
  await expect(page.locator('[data-count]')).toHaveText('Position 1 of 4');
  for (let i = 2; i <= 4; i++) {
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('[data-count]')).toHaveText(`Position ${i} of 4`);
  }
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.locator('[data-count]')).toHaveText('Position 1 of 4');

  await page.getByRole('link', { name: /Dumbbell deadlift/ }).click();
  await expect(page.getByRole('heading', { name: 'Dumbbell deadlift' })).toBeVisible();
  await page.getByRole('link', { name: 'All exercises' }).click();
  await expect(page.locator('.ex-card')).toHaveCount(COUNT);
});

test('plays on a loop, and pauses', async ({ page }) => {
  await page.goto('./#/x/goblet-squat');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.locator('[data-count]')).toHaveText('Position 2 of 2', { timeout: 5_000 });
  await expect(page.locator('[data-count]')).toHaveText('Position 1 of 2', { timeout: 5_000 });
  await page.getByRole('button', { name: 'Pause' }).click();
  const art = await page.locator('[data-art]').innerHTML();
  await page.waitForTimeout(500);
  expect(await page.locator('[data-art]').innerHTML()).toBe(art);
});

test('the list and every exercise page fit the phone screen without sideways scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/exercises');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'list').toBeLessThanOrEqual(0);
  const hrefs = await page.locator('.ex-card').evaluateAll((els) => els.map((e) => e.getAttribute('href')!));
  for (const href of hrefs) {
    await page.goto(`./${href}`);
    await expect(page.locator('[data-art] svg')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), href).toBeLessThanOrEqual(0);
  }
});

test('narrows the list to one kind of movement', async ({ page }) => {
  await page.goto('./#/exercises');
  await page.getByRole('button', { name: 'Calves & feet' }).click();
  await expect(page.locator('.ex-card:visible')).toHaveCount(5);
  await page.getByRole('link', { name: /Towel scrunch/ }).click();
  await page.getByRole('link', { name: 'All exercises' }).click();
  await expect(page.locator('.ex-card:visible')).toHaveCount(5);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.locator('.ex-card:visible')).toHaveCount(COUNT);
});

test('Share offers text and email when the browser has no share sheet', async ({ page }) => {
  await page.addInitScript(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('link', { name: 'Send a text' })).toHaveAttribute('href', /^sms:\?&body=/);
  await expect(page.getByRole('link', { name: 'Send an email' })).toHaveAttribute('href', /^mailto:/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
