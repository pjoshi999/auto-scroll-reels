import type { EngineStatus, Settings } from '@auto-scroll-reels/core';
import { createEyes } from '@auto-scroll-reels/ui/eyes';
import { IDLE } from '../../lib/messages';
import { loadSettings, saveSettings } from '../../lib/settings';
import { describeStatus } from '../../lib/words';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const eyes = createEyes();
byId('logo').append(eyes.element);
eyes.set({ gaze: 0.6, closed: 0 });

const switches = ['enabled', 'autoNext', 'eyes', 'head', 'voice', 'social'] as const;
const main = document.querySelector('main')!;
const statusLine = byId('status');
const setup = byId<HTMLButtonElement>('setup');

let settings: Settings = await loadSettings();
let cameraAllowed = false;

const allowed = async (name: 'camera' | 'microphone') =>
  (await navigator.permissions.query({ name: name as PermissionName })).state === 'granted';

async function render(): Promise<void> {
  for (const key of switches) byId<HTMLInputElement>(key).checked = settings[key];
  byId<HTMLInputElement>('sensitivity').value = String(settings.sensitivity);
  byId<HTMLInputElement>('social').checked = settings.voice && settings.social;
  main.inert = !settings.enabled;

  const stored = await chrome.storage.session.get('status');
  const line = describeStatus(settings, (stored.status as EngineStatus | undefined) ?? IDLE);
  const needsSetup = settings.enabled && (settings.eyes || settings.head) && !cameraAllowed;
  statusLine.textContent = needsSetup ? 'Allow the camera to get started' : line.text;
  statusLine.dataset.tone = needsSetup ? 'problem' : line.tone;
  setup.textContent = needsSetup ? 'Set up Auto Scroll Reels' : 'Tune it to your eyes';
}

function openSetup(section = ''): void {
  void chrome.tabs.create({ url: `${chrome.runtime.getURL('/setup.html')}${section}` });
  window.close();
}

for (const key of switches) {
  byId<HTMLInputElement>(key).addEventListener('change', async (event) => {
    const { checked } = event.target as HTMLInputElement;
    // Chrome does not show permission questions in a popup, so the setup page asks.
    const needsMic = (key === 'voice' || key === 'social') && checked;
    const change = { [key]: checked, ...(key === 'social' && checked ? { voice: true } : {}) };
    if (needsMic && !(await allowed('microphone'))) {
      // Voice itself waits for the microphone. Remember only the wish for the rest.
      if (key === 'social') await saveSettings({ social: true });
      return openSetup('#voice');
    }
    settings = await saveSettings(change);
    await render();
  });
}

byId<HTMLInputElement>('sensitivity').addEventListener('change', async (event) => {
  const { valueAsNumber } = event.target as HTMLInputElement;
  settings = await saveSettings({ sensitivity: valueAsNumber });
});

setup.addEventListener('click', () => openSetup());
chrome.storage.session.onChanged.addListener(() => void render());

cameraAllowed = await allowed('camera');
await render();
