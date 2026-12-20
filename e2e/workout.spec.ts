import { expect, test } from '@playwright/test';

const noSideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('starts a plan, logs a workout, and shows next time’s weight', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await page.getByRole('link', { name: /Full gym/ }).click();
  expect(await noSideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Start Full gym' }).click();
  await expect(page.getByRole('heading', { name: 'Next: Workout A' })).toBeVisible();
  expect(await noSideways(page)).toBeLessThanOrEqual(0);

  await expect(page.locator('.next-list')).toContainText('Leg press');
  await page.getByRole('radio', { name: /Gym, with a spotter/ }).check();
  await expect(page.locator('.next-list')).toContainText('Barbell back squat');
  await page.getByRole('radio', { name: /Home/ }).check();
  await expect(page.locator('.next-list')).toContainText('Push-up');
  expect(await noSideways(page)).toBeLessThanOrEqual(0);
  await page.getByRole('radio', { name: /Gym, on my own/ }).check();
  await expect(page.locator('.next-list')).toContainText('Leg press');

  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('heading', { name: 'Workout A' })).toBeVisible();
  const legs = page.locator('[data-slot="0"]');
  await expect(legs.locator('.slot-head')).toContainText('Leg press');
  await legs.getByRole('textbox', { name: /Weight/ }).fill('100');
  await legs.getByRole('textbox', { name: /Weight/ }).blur();
  await legs.getByRole('button', { name: 'More reps' }).click();
  await legs.getByRole('button', { name: 'More reps' }).click();
  for (let i = 1; i <= 3; i++) await legs.getByRole('button', { name: `Set ${i}`, exact: true }).click();
  await expect(page.locator('[data-rest-time]')).toHaveText(/^Rest (2:00|1:59)$/);
  await legs.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  expect(await noSideways(page)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('heading', { name: 'Next: Workout B' })).toBeVisible();
  await expect(page.locator('.changes')).toContainText('Leg press: Up to 110 lb next time.');

  await page.reload();
  await page.getByRole('link', { name: 'All workouts in this plan' }).click();
  await expect(page.getByRole('checkbox', { name: /Week 1, #1: Workout A/ })).toBeChecked();
  await page.getByRole('checkbox', { name: /Week 1, #2: Workout B/ }).check();
  await page.getByRole('link', { name: 'Workout' }).click();
  await expect(page.getByRole('heading', { name: 'Next: Workout A' })).toBeVisible();
  await expect(page.locator('.next-list')).toContainText('Leg press3 × 8–10 at 110 lb');
});

test('finds a starting weight from a test set, and keeps a history', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/plans/runner');
  await page.getByRole('button', { name: 'Start Runner strength' }).click();
  await page.getByRole('button', { name: 'Start workout' }).click();
  const squat = page.locator('[data-slot="0"]');
  await squat.getByRole('button', { name: 'Find your starting weight' }).click();
  await squat.getByRole('textbox', { name: /Test weight/ }).fill('30');
  await squat.getByRole('textbox', { name: /Test weight/ }).blur();
  await squat.getByRole('button', { name: 'Work out my weight' }).click();
  await expect(squat.locator('[data-found]')).toHaveText('Start at 30 lb. Rest 2 to 3 minutes, then do your sets.');
  await expect(squat.getByRole('textbox', { name: 'Weight (lb)' })).toHaveValue('30');
  expect(await noSideways(page)).toBeLessThanOrEqual(0);
  for (let i = 1; i <= 3; i++) await squat.getByRole('button', { name: `Set ${i}`, exact: true }).click();
  await page.getByRole('button', { name: 'Finish workout' }).click();

  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.locator('.history')).toContainText('Goblet squat 3 × 8 at 30 lb');
  await page.getByRole('link', { name: 'Goblet squat' }).click();
  await expect(page.getByRole('heading', { name: 'Your last workouts' })).toBeVisible();
});
