import { Engine } from '@auto-scroll-reels/core';
import { faceAssets } from '../../lib/assets';
import type { Message } from '../../lib/messages';

// A service worker cannot use the camera, so it runs in this invisible page.
// The page is opened when a Reels tab is on screen and closed when it is not.

const send = (message: Message) => chrome.runtime.sendMessage(message).catch(() => undefined);

const engine = new Engine({
  assets: faceAssets(),
  video: document.querySelector('video')!,
  onAction: (action, source) => void send({ type: 'engine-action', action, source }),
  onStep: (step) => void send({ type: 'engine-step', step }),
  onStatus: (status) => void send({ type: 'engine-status', status }),
});

/** The face model takes seconds to load, so the page outlives a short look at another tab. */
const KEEP_MS = 5 * 60_000;
let closing: ReturnType<typeof setTimeout> | undefined;

chrome.runtime.onMessage.addListener((message: Message) => {
  if (message.type === 'engine-settings') {
    clearTimeout(closing);
    void engine.update(message.settings);
  }
  if (message.type === 'engine-rest') {
    void engine.stop();
    clearTimeout(closing);
    closing = setTimeout(() => window.close(), KEEP_MS);
  }
  if (message.type === 'page-flow-end') engine.endFlow();
});

void send({ type: 'engine-ready' });
