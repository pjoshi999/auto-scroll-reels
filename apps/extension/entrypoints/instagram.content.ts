import { isOccupied, onVideoEnd } from '../lib/ended';
import { createHud } from '../lib/hud';
import type { Message, PageState } from '../lib/messages';
import { currentVideo, isReelsUrl, perform } from '../lib/reels';
import { Social } from '../lib/social';
import { describeAction, describeStatus } from '../lib/words';

export default defineContentScript({
  matches: ['https://www.instagram.com/*'],
  runAt: 'document_idle',
  main(ctx) {
    const send = (message: Message) => chrome.runtime.sendMessage(message).catch(() => undefined);
    const hud = createHud({
      onOff: () => void send({ type: 'page-off' }),
      onSetup: () => void send({ type: 'page-setup' }),
    });
    ctx.onInvalidated(() => hud.remove());
    const social = new Social(hud, () => void send({ type: 'page-flow-end' }));

    let autoNext = false;
    onVideoEnd((video) => {
      const here = isReelsUrl(location.href) && !document.hidden && video === currentVideo();
      if (!autoNext || !here || social.busy || isOccupied()) return;
      if (perform('next')) hud.flash('Next reel (this one ended)');
    });

    const show = ({ settings, status }: PageState) => {
      autoNext = settings.enabled && settings.autoNext;
      const visible = settings.enabled && isReelsUrl(location.href);
      const listening = visible && settings.voice && settings.social && status.voice !== 'off';
      if (social.busy && !listening) void social.handle({ do: 'cancel' });
      hud.show(visible ? describeStatus(settings, status, true) : null);
    };

    chrome.runtime.onMessage.addListener((message: Message) => {
      if (message.type === 'page-state') show(message.state);
      if (!isReelsUrl(location.href)) return;
      if (message.type === 'page-step') void social.handle(message.step);
      if (message.type === 'page-action' && !social.busy) {
        if (perform(message.action)) hud.flash(describeAction(message.action, message.source));
      }
    });
    void send({ type: 'page-hello' });
  },
});
