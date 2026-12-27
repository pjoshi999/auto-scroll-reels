import { createHud } from '../lib/hud';
import type { Message, PageState } from '../lib/messages';
import { isReelsUrl, perform } from '../lib/reels';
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

    const show = ({ settings, status }: PageState) => {
      const visible = settings.enabled && isReelsUrl(location.href);
      hud.show(visible ? describeStatus(settings, status) : null);
    };

    chrome.runtime.onMessage.addListener((message: Message) => {
      if (message.type === 'page-state') show(message.state);
      if (message.type === 'page-action' && isReelsUrl(location.href)) {
        if (perform(message.action)) hud.flash(describeAction(message.action, message.source));
      }
    });
    void send({ type: 'page-hello' });
  },
});
