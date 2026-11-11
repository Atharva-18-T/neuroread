import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * The accessibility audit.
 *
 * This product is for people who find reading hard. An accessibility failure
 * here is not a lint warning, it is the product not doing the thing it exists
 * to do — so the suite fails the build on any serious violation rather than
 * reporting a score and moving on.
 *
 * Scoped to WCAG 2.2 A and AA, which is what the brief targets.
 *
 * Needs the application running:
 *   npm run db:local        (a database, if there is not one)
 *   npm run dev             (API and client)
 *   npm run test:a11y
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const DEMO = { email: 'demo@neuroread.test', password: 'read-with-me-today' };

async function audit(page: Page, context?: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();

  // Printed whether or not it passes: the numbers go in the report, and a
  // clean run that says nothing is indistinguishable from one that did not run.
  const summary = results.violations
    .map((v) => `  [${v.impact ?? 'unknown'}] ${v.id} — ${v.nodes.length} node(s): ${v.help}`)
    .join('\n');

  console.log(
    `axe: ${context ?? page.url()} — ${results.violations.length} violation(s), ` +
      `${results.passes.length} check(s) passed` +
      (summary ? `\n${summary}` : ''),
  );

  return results;
}

async function signIn(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(DEMO.email);
  await page.getByLabel('Password', { exact: true }).fill(DEMO.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/dashboard');
}

test.describe('public pages', () => {
  for (const [name, path] of [
    ['landing', '/'],
    ['sign in', '/login'],
    ['sign up', '/signup'],
    ['about', '/about'],
  ] as const) {
    test(`${name} has no serious accessibility violations`, async ({ page }) => {
      await page.goto(path);
      const results = await audit(page, name);

      expect(
        results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
      ).toEqual([]);
    });
  }
});

test.describe('signed in', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  for (const [name, path] of [
    ['dashboard', '/dashboard'],
    ['library', '/library'],
    ['import', '/import'],
    ['practice', '/practice'],
    ['progress', '/progress'],
    ['reading settings', '/settings/reading'],
    ['account', '/settings/account'],
  ] as const) {
    test(`${name} has no serious accessibility violations`, async ({ page }) => {
      await page.goto(path);
      const results = await audit(page, name);

      expect(
        results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
      ).toEqual([]);
    });
  }

  test('the reader has no serious accessibility violations', async ({ page }) => {
    await page.goto('/library');
    await page.getByRole('link', { name: 'Read' }).first().click();
    await page.waitForURL('**/reader/**');

    const results = await audit(page, 'reader');
    expect(
      results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
    ).toEqual([]);
  });

  test('dark mode passes too, since it is its own set of colours', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('button', { name: /dark mode/i }).click();

    const results = await audit(page, 'dashboard (dark)');
    expect(
      results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
    ).toEqual([]);
  });
});

test.describe('keyboard', () => {
  test('the skip link is the first thing reached, and it works', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('#main')).toBeVisible();
  });

  test('the whole sign-in form can be completed without a mouse', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel('Email address').focus();
    await page.keyboard.type(DEMO.email);
    await page.getByLabel('Password', { exact: true }).focus();
    await page.keyboard.type(DEMO.password);
    await page.keyboard.press('Enter');

    await page.waitForURL('**/dashboard');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('every page has exactly one first-level heading', async ({ page }) => {
    await signIn(page);

    for (const path of ['/dashboard', '/library', '/import', '/practice', '/progress']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    }
  });
});
