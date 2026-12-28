import { chromium, expect, test } from '@playwright/test';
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

test('the website works without 3D graphics, and pause stops the show', async ({ baseURL }) => {
  const browser = await chromium.launch({ channel: 'chromium', args: ['--disable-3d-apis'] });
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto(baseURL!);
  await expect(page.locator('#demo-eyes svg')).toBeVisible();
  const reel = () =>
    page.locator('#feed').evaluate((feed) => Math.round(feed.scrollTop / feed.clientHeight));
  await expect.poll(reel, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.locator('#demo-pause').click();
  await expect(page.locator('#previews-pause')).toHaveText('Play previews');
  await page.waitForTimeout(1_000);
  const stopped = await reel();
  await page.waitForTimeout(4_500);
  expect(await reel()).toBe(stopped);
  expect(problems).toEqual([]);
  await browser.close();
});
