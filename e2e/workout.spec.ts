import { expect, test } from '@playwright/test';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('starts a plan, logs a workout, and shows next time’s weight', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('link', { name: /Full gym: no spotter/ }).click();
  expect(await noSideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Start Full gym: no spotter' }).click();
  await expect(page.getByRole('heading', { name: 'Next: Workout A' })).toBeVisible();
  expect(await noSideways(page)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name: 'Workout A' })).toBeVisible();
  const squat = page.locator('[data-slot="0"]');
  await squat.getByRole('textbox', { name: /Weight/ }).fill('30');
  await squat.getByRole('textbox', { name: /Weight/ }).blur();
  await squat.getByRole('button', { name: 'More reps' }).click();
  await squat.getByRole('button', { name: 'More reps' }).click();
  for (let i = 1; i <= 3; i++) await squat.getByRole('button', { name: `Set ${i}`, exact: true }).click();
  await expect(page.locator('[data-rest-time]')).toHaveText(/^Rest 1:(30|29)$/);
  await squat.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  expect(await noSideways(page)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('heading', { name: 'Next: Workout B' })).toBeVisible();
  await expect(page.locator('.changes')).toContainText('Goblet squat: Up to 35 lb next time.');

  await page.reload();
  await page.getByRole('link', { name: 'All workouts in this plan' }).click();
  await expect(page.getByRole('checkbox', { name: /Week 1, #1: Workout A/ })).toBeChecked();
  await page.getByRole('checkbox', { name: /Week 1, #2: Workout B/ }).check();
  await page.getByRole('link', { name: 'Workout' }).click();
  await expect(page.getByRole('heading', { name: 'Next: Workout A' })).toBeVisible();
  await expect(page.locator('.next-list')).toContainText('Goblet squat3 × 10–12 at 35 lb');
});
