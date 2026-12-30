import { expect, test } from '@playwright/test';
import { type Harness, launch, trail } from './harness';
import type { Clip } from './puppet';

let harness: Harness | undefined;
test.afterEach(async () => {
  await harness?.close();
  harness = undefined;
});

/** Clips loop, so each one starts and ends at rest. */
const clips = {
  eyes: {
    name: 'eyes',
    seconds: 8,
    moves: [
      { at: 2, for: 0.9, gaze: -1 },
      { at: 4, for: 0.9, gaze: -1 },
      { at: 6, for: 0.9, gaze: 1 },
    ],
  },
  nods: {
    name: 'nods',
    seconds: 8,
    moves: [
      { at: 2, for: 0.5, pitch: -1 },
      { at: 4, for: 0.5, pitch: -1 },
      { at: 6, for: 0.5, pitch: 1 },
    ],
  },
  still: {
    name: 'still',
    seconds: 8,
    moves: [
      { at: 1, for: 0.25, closed: 1 },
      { at: 2.5, for: 0.25, closed: 1 },
      { at: 4, for: 1.2, gaze: 0.25 },
      { at: 6.5, for: 0.25, closed: 1 },
    ],
  },
} satisfies Record<string, Clip>;

/** The clip can start anywhere, so look at the moves and not at the position. */
const moves = (positions: number[]) =>
  positions.map((position, i) => (position > (positions[i - 1] ?? 0) ? 'next' : 'previous'));

for (const [name, clip, source] of [
  ['looking up and down', clips.eyes, 'eyes'],
  ['tipping the head up and down', clips.nods, 'head'],
] as const) {
  test(`${name} scrolls the reels`, async () => {
    harness = await launch(clip);
    const page = await harness.openReels();
    await expect
      .poll(async () => (await trail(page)).length, { timeout: 30_000 })
      .toBeGreaterThan(5);
    const seen = moves(await trail(page)).join(' ');
    expect(seen).toContain('next next previous next next');
    await expect(page.locator('auto-scroll-reels-hud .pill')).toContainText(`reel (${source})`, {
      timeout: 8000,
    });
  });
}

test('watching, blinking and reading the caption scroll nothing', async () => {
  harness = await launch(clips.still);
  const page = await harness.openReels();
  await expect(page.locator('auto-scroll-reels-hud .pill')).toHaveText(/Watching/, {
    timeout: 20_000,
  });
  await page.waitForTimeout(12_000);
  expect(await trail(page)).toEqual([]);
});

test('goes on by itself when a reel ends, but not while someone is busy', async () => {
  harness = await launch(clips.still);
  const page = await harness.openReels();
  await expect(page.locator('auto-scroll-reels-hud .pill')).toBeVisible();
  const end = (reel: number) =>
    page.evaluate((reel) => {
      document.querySelectorAll('video')[reel]!.dispatchEvent(new Event('ended'));
    }, reel);
  // Another reel that ends out of sight does not count.
  await end(3);
  await page.waitForTimeout(1600);
  expect(await trail(page)).toEqual([]);
  await end(0);
  await end(0);
  await expect.poll(() => trail(page)).toEqual([1]);
  await expect(page.locator('auto-scroll-reels-hud .pill')).toContainText('this one ended');

  await page.waitForTimeout(1600);
  await page.locator('svg[aria-label="Comment"]').nth(1).click();
  await end(1);
  await page.waitForTimeout(1600);
  await page.getByRole('dialog').locator('svg[aria-label="Close"]').click();
  await harness.worker.evaluate(() => chrome.storage.local.set({ settings: { autoNext: false } }));
  await page.waitForTimeout(300);
  await end(1);
  await page.waitForTimeout(700);
  expect(await trail(page)).toEqual([1]);
});

test('the camera runs only while Reels is on screen, and pages cannot call out', async () => {
  harness = await launch(clips.still);
  const { cameraIsOn } = harness;
  expect(await cameraIsOn()).toBe(false);

  const page = await harness.openReels();
  await expect.poll(cameraIsOn).toBe(true);
  await expect(page.locator('auto-scroll-reels-hud .pill')).toHaveText(/Watching/, {
    timeout: 20_000,
  });

  // Another tab in front.
  const other = await harness.context.newPage();
  await other.bringToFront();
  await expect.poll(cameraIsOn).toBe(false);
  await page.bringToFront();
  await expect.poll(cameraIsOn).toBe(true);

  // Instagram changes pages without loading them.
  await page.evaluate(() => history.pushState({}, '', '/direct/inbox/'));
  await expect.poll(cameraIsOn).toBe(false);
  await expect(page.locator('auto-scroll-reels-hud .pill')).toBeHidden();
  await page.evaluate(() => history.pushState({}, '', '/reels/abc/'));
  await expect.poll(cameraIsOn).toBe(true);

  // The off button on the page.
  await page.locator('auto-scroll-reels-hud').getByRole('button', { name: 'Turn off' }).click();
  await expect.poll(cameraIsOn).toBe(false);

  // Chrome itself refuses a connection from an extension page to anywhere else.
  const extensionPage = await harness.context.newPage();
  await extensionPage.goto(`chrome-extension://${harness.id}/popup.html`);
  const answer = await extensionPage.evaluate(() =>
    fetch('https://www.instagram.com/', { mode: 'no-cors' }).then(
      () => 'connected',
      () => 'refused',
    ),
  );
  expect(answer).toBe('refused');
});

test('setup turns the camera on, and tuning admits when it sees no movement', async () => {
  harness = await launch({ name: 'motionless', seconds: 2, moves: [] });
  const page = await harness.context.newPage();
  await page.goto(`chrome-extension://${harness.id}/setup.html`);
  await expect(page.locator('#live')).toContainText('Try it', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Start tuning' }).click();
  // The drawn face keeps still, so the honest answer is that it saw no movement.
  await expect(page.locator('#tune-text')).toContainText('could not see your eyes move', {
    timeout: 15_000,
  });
});

test('setup turns red for a moment when it understands a look', async () => {
  harness = await launch(clips.eyes);
  const page = await harness.context.newPage();
  await page.goto(`chrome-extension://${harness.id}/setup.html`);
  const stage = page.locator('#stage');
  await expect(stage).toHaveAttribute('data-flash', { timeout: 20_000 });
  await expect(page.locator('#live')).toContainText('reel (eyes)');
  await expect(stage).not.toHaveAttribute('data-flash');
  await expect(page.locator('#live')).toContainText('Try it');
});

test('the popup fits its window, and its eyes shut when it is off', async () => {
  harness = await launch({ name: 'motionless', seconds: 2, moves: [] });
  const page = await harness.context.newPage();
  await page.goto(`chrome-extension://${harness.id}/popup.html`);
  const eyes = page.locator('.eyes');
  await expect(eyes).toBeVisible();
  await expect(eyes).not.toHaveClass(/shut/);
  // Chrome cuts a popup off at 600 pixels, so even the longest status has to stay on one line.
  await harness.worker.evaluate(() =>
    chrome.storage.session.set({ status: { camera: 'missing', face: false, voice: 'off' } }),
  );
  await expect(page.locator('#status')).toContainText('No camera found, or another app');
  expect((await page.locator('body').boundingBox())!.height).toBeLessThanOrEqual(600);
  await page.getByLabel('Auto Scroll Reels on or off').uncheck();
  await expect(eyes).toHaveClass(/shut/);
});
