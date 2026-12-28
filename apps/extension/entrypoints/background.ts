import type { EngineStatus, Settings } from '@auto-scroll-reels/core';
import { IDLE, type Message } from '../lib/messages';
import { isReelsUrl } from '../lib/reels';
import { loadSettings, onSettings, saveSettings } from '../lib/settings';

const ENGINE_PAGE = 'offscreen.html';
const INSTAGRAM = 'https://www.instagram.com/*';

export default defineBackground(() => {
  // Chrome stops this worker whenever it is idle, so nothing is kept in variables
  // except the queue, which only orders work that is already running.
  let queue: Promise<unknown> = Promise.resolve();

  const getStatus = async (): Promise<EngineStatus> =>
    ((await chrome.storage.session.get('status')).status as EngineStatus | undefined) ?? IDLE;

  const setStatus = (status: EngineStatus) => chrome.storage.session.set({ status });

  /** The Reels tab someone can see right now. */
  async function reelsTab(): Promise<chrome.tabs.Tab | null> {
    const tabs = await chrome.tabs.query({ active: true, url: INSTAGRAM });
    const windows = await chrome.windows.getAll();
    const visible = tabs.filter((tab) => {
      const window = windows.find(({ id }) => id === tab.windowId);
      return isReelsUrl(tab.url) && window && window.state !== 'minimized';
    });
    const focused = windows.find((window) => window.focused)?.id;
    return visible.find((tab) => tab.windowId === focused) ?? visible[0] ?? null;
  }

  async function engineIsOpen(): Promise<boolean> {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    });
    return contexts.length > 0;
  }

  async function tellPage(settings: Settings, status: EngineStatus): Promise<void> {
    const message: Message = { type: 'page-state', state: { settings, status } };
    for (const tab of await chrome.tabs.query({ url: INSTAGRAM })) {
      if (tab.id !== undefined) await chrome.tabs.sendMessage(tab.id, message).catch(() => {});
    }
  }

  /** Runs the camera page while Reels is on screen and lets it rest when it is not. */
  async function sync(): Promise<void> {
    const settings = await loadSettings();
    const anyInput = settings.eyes || settings.head || settings.voice;
    const wanted = settings.enabled && anyInput && (await reelsTab()) !== null;
    const open = await engineIsOpen();

    if (wanted && !open) {
      await chrome.offscreen.createDocument({
        url: ENGINE_PAGE,
        reasons: [chrome.offscreen.Reason.USER_MEDIA],
        justification: 'Reads head, eye and voice commands while Instagram Reels is on screen.',
      });
    } else if (!wanted && open && !settings.enabled) {
      await chrome.offscreen.closeDocument();
      await setStatus(IDLE);
    } else if (!wanted && open) {
      await chrome.runtime.sendMessage({ type: 'engine-rest' } satisfies Message).catch(() => {});
    } else if (wanted) {
      const message: Message = { type: 'engine-settings', settings };
      await chrome.runtime.sendMessage(message).catch(() => {});
    }
    await chrome.action.setBadgeText({ text: wanted ? 'on' : '' });
    await tellPage(settings, await getStatus());
  }

  const requestSync = () => {
    queue = queue
      .then(sync)
      .catch((error) => console.error('Auto Scroll Reels sync failed', error));
    return queue;
  };

  const openSetup = () => chrome.tabs.create({ url: chrome.runtime.getURL('/setup.html') });

  async function handle(message: Message, sender: chrome.runtime.MessageSender): Promise<void> {
    switch (message.type) {
      case 'engine-ready':
      case 'page-hello':
        await requestSync();
        break;
      case 'engine-status':
        await setStatus(message.status);
        await tellPage(await loadSettings(), message.status);
        break;
      case 'engine-action': {
        const tab = await reelsTab();
        if (tab?.id === undefined) break;
        const { action, source } = message;
        const command: Message = { type: 'page-action', action, source };
        await chrome.tabs.sendMessage(tab.id, command).catch(() => {});
        break;
      }
      case 'engine-step': {
        const tab = await reelsTab();
        if (tab?.id === undefined) break;
        const step: Message = { type: 'page-step', step: message.step };
        await chrome.tabs.sendMessage(tab.id, step).catch(() => {});
        break;
      }
      case 'page-off':
        await saveSettings({ enabled: false });
        break;
      case 'page-setup':
        await chrome.tabs.create({
          url: chrome.runtime.getURL('/setup.html'),
          ...(sender.tab ? { index: sender.tab.index + 1 } : {}),
        });
        break;
    }
  }

  chrome.runtime.onMessage.addListener((message: Message, sender) => {
    void handle(message, sender);
  });

  chrome.tabs.onActivated.addListener(requestSync);
  chrome.tabs.onRemoved.addListener(requestSync);
  chrome.tabs.onUpdated.addListener((_, change) => {
    if (change.url || change.status === 'complete') void requestSync();
  });
  chrome.windows.onFocusChanged.addListener(requestSync);
  onSettings(requestSync);

  chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'toggle') await saveSettings({ enabled: !(await loadSettings()).enabled });
  });

  chrome.runtime.onInstalled.addListener(async ({ reason }) => {
    await chrome.action.setBadgeBackgroundColor({ color: '#ffc933' });
    await chrome.action.setBadgeTextColor({ color: '#17171c' });
    // Tabs that were already open do not get the content script by themselves.
    for (const tab of await chrome.tabs.query({ url: INSTAGRAM })) {
      if (tab.id === undefined) continue;
      await chrome.scripting
        .executeScript({ target: { tabId: tab.id }, files: ['/content-scripts/instagram.js'] })
        .catch(() => {});
    }
    if (reason === chrome.runtime.OnInstalledReason.INSTALL) await openSetup();
  });
});
