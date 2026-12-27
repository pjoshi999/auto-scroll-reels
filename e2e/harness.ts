import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type BrowserContext, chromium, type Page, type Worker } from '@playwright/test';
import { type Clip, renderClip } from './puppet';

const EXTENSION = join(import.meta.dirname, '../apps/extension/.output/chrome-mv3');
const FEED = readFileSync(join(import.meta.dirname, 'fixtures/reels.html'), 'utf8');

export interface Harness {
  context: BrowserContext;
  worker: Worker;
  id: string;
  openReels(): Promise<Page>;
  cameraPageIsOpen(): Promise<boolean>;
  /** Every address outside the extension that anything tried to reach. */
  requests: string[];
  close(): Promise<void>;
}

/** Chromium with the built extension, a drawn face as webcam and a stand-in for Instagram. */
export async function launch(clip: Clip): Promise<Harness> {
  const camera = await renderClip(clip);
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [
      `--disable-extensions-except=${EXTENSION}`,
      `--load-extension=${EXTENSION}`,
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${camera}`,
    ],
  });
  const requests: string[] = [];
  context.on('request', (request) => {
    if (/^(https?|wss?):/.test(request.url())) requests.push(request.url());
  });
  await context.route(/^https:\/\/www\.instagram\.com\//, (route) =>
    route.fulfill({ contentType: 'text/html', body: FEED }),
  );
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  // Installing opens the setup page. Wait for it, or it opens on top of the test's own tab.
  const isSetup = (page: Page) => page.url().endsWith('/setup.html');
  while (!context.pages().some(isSetup)) await new Promise((resolve) => setTimeout(resolve, 50));
  return {
    context,
    worker,
    id: worker.url().split('/')[2]!,
    requests,
    async openReels() {
      const page = await context.newPage();
      await page.goto('https://www.instagram.com/reels/');
      return page;
    },
    cameraPageIsOpen: () =>
      worker.evaluate(async () => {
        const contexts = await chrome.runtime.getContexts({
          contextTypes: ['OFFSCREEN_DOCUMENT' as chrome.runtime.ContextType],
        });
        return contexts.length > 0;
      }),
    close: () => context.close(),
  };
}

export const trail = (page: Page) =>
  page.evaluate(() => (window as unknown as { trail: number[] }).trail);
