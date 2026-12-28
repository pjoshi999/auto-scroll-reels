import { chromium, expect, type Page, test } from '@playwright/test';
import { renderClip } from './puppet';

test('the website demo follows the eyes and asks no other server', async ({ baseURL }) => {
  const camera = await renderClip({
    name: 'web',
    seconds: 4,
    moves: [{ at: 2, for: 0.9, gaze: -1 }],
  });
  const browser = await chromium.launch({
    channel: 'chromium',
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${camera}`,
    ],
  });
  const page = await browser.newPage();
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL!)) elsewhere.push(request.url());
  });
  await page.goto(baseURL!);
  await expect(page.getByRole('button', { name: 'Add my voice' })).toBeHidden();
  await page.getByRole('button', { name: 'Try it with my camera' }).click();
  await expect(page.locator('#demo-status')).toHaveText('Next, from your eyes.', {
    timeout: 30_000,
  });
  await page.getByRole('button', { name: 'Turn my camera off' }).click();
  await expect(page.locator('#demo-status')).toHaveText('');
  expect(elsewhere).toEqual([]);
  await browser.close();
});

test('the website is all there without 3D graphics', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-3d-apis'] });
  const page = await browser.newPage();
  const problems = watchForProblems(page);
  await page.goto(baseURL!);
  await expect(page.locator('.strip canvas')).toHaveCount(6);
  for (const part of await page.locator('h1, h2, .steps li, tbody th, .deck li, dt, dd').all())
    await expect(part).toBeVisible();
  await page.getByRole('button', { name: 'Auto-scroll' }).click();
  await expect.poll(() => page.evaluate(() => scrollY), { timeout: 10_000 }).toBeGreaterThan(300);
  expect(problems).toEqual([]);
  await browser.close();
});

test('the show runs from top to bottom, and pause holds it still', async ({ baseURL }) => {
  test.slow();
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  const problems = watchForProblems(page);
  // The page leaves the show out when the graphics are this slow. The test wants to see it anyway.
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return getContext.call(this, type);
    } as typeof getContext;
  });
  await page.goto(baseURL!);
  await expect(page.locator('html')).toHaveClass(/show/);
  await expect(page.locator('.lids')).toBeHidden({ timeout: 15_000 });

  for (const [link, heading] of [
    ['Controls', 'Do nothing'],
    ['Privacy', 'Your camera picture goes nowhere'],
    ['Questions', 'What it can and can’t do'],
  ]) {
    await page.getByRole('link', { name: link, exact: true }).first().click();
    await expect(page.getByRole('heading', { name: heading })).toBeInViewport({ timeout: 15_000 });
    await page.keyboard.press('Home');
  }

  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 420) {
    await page.evaluate((top) => scrollTo(0, top), y);
    await page.waitForTimeout(60);
  }
  await expect(page.getByRole('link', { name: 'Report a problem' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

  await page.keyboard.press('Home');
  await page.getByRole('button', { name: 'Pause animations' }).click();
  await expect(page.getByRole('button', { name: 'Play animations' })).toBeVisible();
  await page.waitForTimeout(2_500);
  const before = await page.locator('.glass').screenshot();
  await page.waitForTimeout(1_000);
  expect((await page.locator('.glass').screenshot()).equals(before)).toBe(true);
  expect(problems).toEqual([]);
  await browser.close();
});

/** Collects everything the page complains about. */
function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  return problems;
}
