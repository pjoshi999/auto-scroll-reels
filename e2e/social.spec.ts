import { expect, type Page, test } from '@playwright/test';
import type { SocialStep } from '../packages/core/src/social';
import { type Harness, launch, trail } from './harness';

let harness: Harness | undefined;
test.afterEach(async () => {
  await harness?.close();
  harness = undefined;
});

/** Looks up every two seconds, so a reel that stays put was held on purpose. */
const restless = {
  name: 'restless',
  seconds: 4,
  moves: [
    { at: 1, for: 0.9, gaze: -1 },
    { at: 3, for: 0.9, gaze: -1 },
  ],
};
const still = { name: 'motionless', seconds: 2, moves: [] };

async function open(clip: Parameters<typeof launch>[0]) {
  harness = await launch(clip);
  const { worker } = harness;
  await worker.evaluate(() =>
    chrome.storage.local.set({ settings: { voice: true, social: true } }),
  );
  const page = await harness.openReels();
  const pill = page.locator('auto-scroll-reels-hud .pill');
  // A question only makes sense, and only stays open, while the microphone is on.
  await expect(pill).toContainText(/listening|Speech/i, { timeout: 20_000 });
  /** What the extension sends to the page once it has understood something. */
  const hear = (step: SocialStep) =>
    worker.evaluate(async (step) => {
      const [tab] = await chrome.tabs.query({ active: true, url: 'https://www.instagram.com/*' });
      await chrome.tabs.sendMessage(tab!.id!, { type: 'page-step', step });
    }, step);
  return { page, pill, hear };
}

const done = (page: Page) => page.evaluate(() => (window as unknown as { done: string[] }).done);
const goTo = (page: Page, reel: number) =>
  page.evaluate((reel) => {
    document.querySelector('.feed')!.scrollTo({ top: reel * innerHeight, behavior: 'instant' });
  }, reel);

test('likes the reel on screen, and never takes a like back by accident', async () => {
  const { page, pill, hear } = await open(still);
  await goTo(page, 2);
  await hear({ do: 'like' });
  await expect(pill).toContainText('Liked');
  await hear({ do: 'like' });
  await expect(pill).toContainText('Already liked');
  expect(await done(page)).toEqual(['reel 2: liked']);
  await hear({ do: 'unlike' });
  await expect(pill).toContainText('Like removed');
});

test('reposts only after the second word, and says when it cannot', async () => {
  const { page, pill, hear } = await open(still);
  await hear({ do: 'ask', what: 'repost' });
  await expect(pill).toContainText('Repost this to your followers?');
  await hear({ do: 'cancel' });
  await expect(pill).toContainText('Cancelled');
  await hear({ do: 'confirm' });
  expect(await done(page)).toEqual([]);

  await hear({ do: 'ask', what: 'repost' });
  await hear({ do: 'confirm' });
  await expect(pill).toContainText('Reposted');
  expect(await done(page)).toEqual(['reel 0: reposted']);

  await goTo(page, 11);
  await hear({ do: 'ask', what: 'repost' });
  await expect(pill).toContainText('This reel has no repost button');
});

test('writes, rewrites and posts a comment, and a cancelled one leaves no draft', async () => {
  const { page, pill, hear } = await open(still);
  const box = page.getByRole('textbox', { name: 'Add a comment…' });
  await hear({ do: 'ask', what: 'comment' });
  await expect(pill).toContainText('Say your comment');
  await hear({ do: 'write', text: 'First try' });
  await expect(pill).toContainText('“First try” Say “confirm”');
  await hear({ do: 'ask', what: 'comment' });
  await hear({ do: 'write', text: 'So good, 10/10' });
  await expect(box).toHaveText('So good, 10/10');
  expect(await done(page)).toEqual([]);
  await hear({ do: 'confirm' });
  await expect(pill).toContainText('Comment posted');
  expect(await done(page)).toEqual(['reel 0: So good, 10/10']);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await hear({ do: 'ask', what: 'comment' });
  await hear({ do: 'write', text: 'Better not' });
  await hear({ do: 'cancel' });
  await expect(pill).toContainText('Cancelled');
  await hear({ do: 'ask', what: 'comment' });
  await expect(pill).toContainText('Say your comment');
  expect(await done(page)).toHaveLength(1);
});

test('leaves a comment alone that the person typed or changed', async () => {
  const { page, pill, hear } = await open(still);
  const box = page.getByRole('textbox', { name: 'Add a comment…' });
  await hear({ do: 'ask', what: 'comment' });
  await hear({ do: 'write', text: 'Mine' });
  await expect(pill).toContainText('“Mine”');
  await box.press('End');
  await box.pressSequentially(' and more');
  await hear({ do: 'confirm' });
  await expect(pill).toContainText('The comment changed, so it was not posted');
  await hear({ do: 'ask', what: 'comment' });
  await expect(pill).toContainText('There is already a comment in the box');
  expect(await done(page)).toEqual([]);
});

test('sends to the person with that number, after the second word', async () => {
  const { page, pill, hear } = await open(still);
  await hear({ do: 'ask', what: 'send' });
  await expect(pill).toContainText('Say a number');
  // Only people who can be seen in full get a number.
  await expect(page.locator('auto-scroll-reels-hud .number')).toHaveCount(8);
  await hear({ do: 'pick', number: 3 });
  await expect(pill).toContainText('Send it to Cleo Example?');
  expect(await done(page)).toEqual([]);
  await pill.getByRole('button', { name: 'Confirm' }).click();
  await expect(pill).toContainText('Sent to Cleo Example');
  expect(await done(page)).toEqual(['reel 0 to Cleo Example']);

  await hear({ do: 'ask', what: 'send' });
  await hear({ do: 'pick', number: 9 });
  await expect(pill).toContainText('There is no number 9');
  expect(await done(page)).toHaveLength(1);
});

test('a question holds the reel, and moving on by hand cancels it', async () => {
  const { page, pill, hear } = await open(restless);
  await expect.poll(async () => (await trail(page)).length, { timeout: 30_000 }).toBeGreaterThan(0);
  await hear({ do: 'ask', what: 'repost' });
  await expect(pill).toContainText('Repost this');
  await page.waitForTimeout(700);
  const before = (await trail(page)).length;
  await page.waitForTimeout(6000);
  expect(await trail(page)).toHaveLength(before);

  const at = await page.evaluate(() => (window as unknown as { position(): number }).position());
  await goTo(page, at + 2);
  await expect(pill).toContainText('Cancelled');
  await hear({ do: 'confirm' });
  expect(await done(page)).toEqual([]);
});
