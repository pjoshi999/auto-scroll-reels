import { Engine } from '@reelax/core';
import { faceAssets } from '../../lib/assets';
import type { Message } from '../../lib/messages';

// A service worker cannot use the camera, so it runs in this invisible page.
// The page is opened when a Reels tab is on screen and closed when it is not.

const send = (message: Message) => chrome.runtime.sendMessage(message).catch(() => undefined);

const engine = new Engine({
  assets: faceAssets(),
  video: document.querySelector('video')!,
  onAction: (action, source) => void send({ type: 'engine-action', action, source }),
  onStatus: (status) => void send({ type: 'engine-status', status }),
});

chrome.runtime.onMessage.addListener((message: Message) => {
  if (message.type === 'engine-settings') void engine.update(message.settings);
});

void send({ type: 'engine-ready' });
