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
  await page.getByRole('button', { name: 'Stop camera' }).click();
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
  const { browser, page } = await openShow();
  const problems = watchForProblems(page);
  await page.goto(baseURL!);
  await expect(page.locator('html')).toHaveClass(/show/);
  await expect(page.locator('.lids')).toBeHidden({ timeout: 15_000 });

  for (const [link, heading] of [
    ['Controls', 'Do nothing'],
    ['Privacy', 'Your camera picture goes nowhere'],
    ['Questions', 'What it can and can’t do'],
  ]) {
    await page.getByRole('link', { name: link, exact: true }).first().click();
    // The page blinks on the way. It is there when the eye is open again.
    await expect(page.locator('.lids')).toBeHidden({ timeout: 15_000 });
    expect(await page.evaluate(() => scrollY / innerHeight)).toBeGreaterThan(1);
    await expect(page.getByRole('heading', { name: heading })).toBeInViewport();
    await page.keyboard.press('Home');
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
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
  // What is already moving comes to rest first, which takes a slow computer a while.
  await expect(async () => {
    const before = await page.locator('.glass').screenshot();
    await page.waitForTimeout(1_000);
    expect((await page.locator('.glass').screenshot()).equals(before)).toBe(true);
  }).toPass({ timeout: 30_000 });
  expect(problems).toEqual([]);
  await browser.close();
});

test('the reels play while they are on screen, and pause with everything else', async ({
  baseURL,
}) => {
  test.slow();
  const { browser, page } = await openShow();
  const problems = watchForProblems(page);
  // The film is not part of the page, so this catches it when it starts.
  await page.addInitScript(() => {
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      Object.assign(window, { film: this });
      return play.call(this);
    };
  });
  const time = () =>
    page.evaluate(() => (window as { film?: HTMLMediaElement }).film?.currentTime ?? 0);
  const moves = async () => {
    const before = await time();
    await page.waitForTimeout(500);
    return (await time()) !== before;
  };
  await page.goto(`${baseURL}/#controls`);
  await expect(page.locator('.lids')).toBeHidden({ timeout: 15_000 });
  await expect.poll(moves, { timeout: 30_000 }).toBe(true);
  await page.getByRole('button', { name: 'Pause animations' }).click();
  await expect.poll(moves).toBe(false);
  await page.getByRole('button', { name: 'Play animations' }).click();
  await expect.poll(moves).toBe(true);
  // On to the wall of eyes, where no reel is in sight.
  await page.evaluate(() => scrollTo(0, innerHeight * 9));
  await expect.poll(moves).toBe(false);
  expect(problems).toEqual([]);
  await browser.close();
});

for (const version of ['show', 'still'] as const)
  test(`the ${version} page opens at the part a link names, shows it all and survives a refresh`, async ({
    baseURL,
  }) => {
    test.slow();
    const { browser, page } =
      version === 'show' ? await openShow() : await open(['--disable-3d-apis']);
    for (const [part, heading] of [
      ['controls', 'Do nothing'],
      ['privacy', 'Your camera picture goes nowhere'],
      ['install', 'Install it in about a minute'],
    ]) {
      await page.goto('about:blank');
      await page.goto(`${baseURL}/#${part}`);
      await expect(page.locator('.lids')).toBeHidden({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: heading })).toBeInViewport({ ratio: 1 });
      // The heading of a scene that stays in place would also count at the very top.
      expect(await page.evaluate(() => scrollY / innerHeight)).toBeGreaterThan(0.5);
    }
    // The same link works again after scrolling away.
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('Home');
      await page.waitForTimeout(1_000);
      await page.getByRole('link', { name: 'Questions' }).click();
      await expect(page.getByRole('heading', { name: 'What it can' })).toBeInViewport({ ratio: 1 });
    }
    await expect(page.locator('html.show')).toHaveCount(version === 'show' ? 1 : 0);
    // On a phone the steps are one below the other, longer than the screen.
    await page.setViewportSize({ width: 390, height: 844 });
    for (const step of await page.locator('.deck li').all()) {
      await step.scrollIntoViewIfNeeded();
      await expect(step).toBeInViewport({ ratio: 0.99 });
    }
    await page.setViewportSize({ width: 960, height: 600 });
    await page.evaluate(() => scrollTo(0, innerHeight * 5));
    // The page notes the place shortly after the scrolling.
    await page.waitForTimeout(1_000);
    await page.reload();
    await expect(page.locator('.lids')).toBeHidden({ timeout: 15_000 });
    expect(await page.evaluate(() => scrollY / innerHeight)).toBeCloseTo(5, 1);
    await browser.close();
  });

async function open(args: string[]) {
  const browser = await chromium.launch({ channel: 'chromium', args });
  return { browser, page: await browser.newPage({ viewport: { width: 960, height: 600 } }) };
}

/** The page leaves the show out when the graphics are slow. The tests want to see it anyway. */
async function openShow() {
  const opened = await open(['--use-angle=swiftshader', '--enable-unsafe-swiftshader']);
  await opened.page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string) {
      return getContext.call(this, type);
    } as typeof getContext;
  });
  return opened;
}

/** Collects everything the page complains about. */
function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  return problems;
}
