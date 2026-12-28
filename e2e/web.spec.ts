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
