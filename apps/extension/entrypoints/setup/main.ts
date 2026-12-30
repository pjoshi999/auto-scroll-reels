import {
  calibrate,
  type DetectorState,
  Engine,
  type EngineStatus,
  type FaceSample,
  installLocalSpeech,
  localSpeech,
} from '@auto-scroll-reels/core';
import { createEyes } from '@auto-scroll-reels/ui/eyes';
import { faceAssets } from '../../lib/assets';
import { loadSettings, saveSettings } from '../../lib/settings';
import { describeAction, describeStatus } from '../../lib/words';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const stage = byId('stage');
const live = byId('live');
const video = byId<HTMLVideoElement>('camera');
const cameraButton = byId<HTMLButtonElement>('allow-camera');
const tuneStep = byId('tune-step');
const tuneText = byId('tune-text');
const tuneButton = byId<HTMLButtonElement>('tune');
const voiceText = byId('voice-text');
const voiceButton = byId<HTMLButtonElement>('allow-voice');
const socialSwitch = byId<HTMLInputElement>('social');
const localButton = byId<HTMLButtonElement>('local-voice');

const eyes = createEyes();
byId('eyes').append(eyes.element);
eyes.set({ gaze: 0, closed: 1 });

let settings = await loadSettings();
let status: EngineStatus = { camera: 'off', face: false, voice: 'off' };
let recording: FaceSample[] | null = null;
let tuning = false;
let flashUntil = 0;

/** Says something for a moment. Red means it was a command. */
function flash(text: string, ms: number, understood: boolean): void {
  live.textContent = text;
  stage.toggleAttribute('data-flash', understood);
  flashUntil = performance.now() + ms;
  setTimeout(render, ms + 50);
}

const engine = new Engine({
  assets: faceAssets(),
  video,
  onStatus(next) {
    status = next;
    render();
  },
  onAction(action, source) {
    if (tuning) return;
    flash(describeAction(action, source), 1200, true);
  },
  onHeard(transcript) {
    if (tuning) return;
    flash(`Heard “${transcript.slice(-60)}”. That is no command.`, 1800, false);
  },
  onFrame(sample: FaceSample | null, state: DetectorState) {
    if (!sample) return eyes.set({ gaze: 0, closed: 1 });
    recording?.push(sample);
    const tilt = Math.abs(state.pitch) > Math.abs(state.gaze) ? state.pitch : state.gaze;
    eyes.set({ gaze: tilt, closed: sample.closed > 0.6 ? 1 : 0 });
  },
});

function render(): void {
  const cameraOn = status.camera === 'on';
  video.hidden = !cameraOn;
  tuneStep.inert = !cameraOn;
  cameraButton.disabled = cameraOn || status.camera === 'starting';
  cameraButton.textContent = cameraOn ? 'The camera is on' : 'Turn on the camera';
  // Red is the next thing to do.
  cameraButton.classList.toggle('btn--red', !cameraOn);
  tuneButton.classList.toggle('btn--red', cameraOn && !settings.calibration);
  voiceButton.textContent = settings.voice ? 'Turn off voice' : 'Turn on voice';
  socialSwitch.disabled = !settings.voice;
  socialSwitch.checked = settings.voice && settings.social;
  if (performance.now() < flashUntil && !tuning) return;
  stage.removeAttribute('data-flash');
  if (tuning) return;
  const line = describeStatus({ ...settings, enabled: true }, status);
  if (status.camera === 'off' && status.voice === 'off') {
    live.textContent = 'Your eyes show up here once the camera is on.';
  } else if (status.camera === 'blocked') {
    live.textContent = 'The camera is blocked. Click the icon left of the address bar to allow it.';
  } else if (line.tone === 'on') {
    live.textContent = settings.voice
      ? 'Try it: look up, tip your head up, or say “next”.'
      : 'Try it: look up, or tip your head up.';
  } else {
    live.textContent = line.text;
  }
}

async function renderVoice(): Promise<void> {
  const local = await localSpeech();
  localButton.hidden = local !== 'downloadable';
  voiceText.textContent =
    local === 'ready'
      ? 'Say “next”, “back”, “pause”, “play”, “mute” or “unmute”. Chrome turns your speech into text on this computer.'
      : `Say “next”, “back”, “pause”, “play”, “mute” or “unmute”. Chrome sends what the microphone hears to Google to turn it into text${
          local === 'downloadable' ? ', unless you keep speech on this computer.' : '.'
        }`;
  render();
}

const run = () => engine.update({ ...settings, eyes: true, head: true });

cameraButton.addEventListener('click', run);

tuneButton.addEventListener('click', async () => {
  tuning = true;
  tuneButton.disabled = true;
  const look = async (instruction: string) => {
    live.textContent = instruction;
    await wait(1300);
    recording = [];
    await wait(1500);
    const samples = recording;
    recording = null;
    return samples;
  };
  const centre = await look('Look at these eyes');
  const down = await look('Head still. Only your eyes: down at the keyboard');
  const up = await look('Head still. Only your eyes: above the screen');
  const result = calibrate({ centre, down, up });
  tuning = false;
  tuneButton.disabled = false;
  tuneButton.textContent = 'Tune again';
  if (result.ok) {
    settings = await saveSettings({ calibration: result.calibration, eyes: true });
    tuneText.textContent = 'Done. Auto Scroll Reels now knows how far your eyes move.';
  } else if (result.reason === 'no-face') {
    tuneText.textContent =
      'Auto Scroll Reels lost sight of your eyes. Face the camera, add some light and try again.';
  } else {
    tuneText.textContent =
      'The camera could not see your eyes move enough. Sit closer or raise the screen, or use your head, which needs no tuning.';
  }
  engine.recenter();
  await run();
  render();
});

voiceButton.addEventListener('click', async () => {
  settings = await saveSettings({ voice: !settings.voice });
  await engine.update({
    ...settings,
    eyes: status.camera === 'on',
    head: status.camera === 'on',
  });
  if (status.voice === 'mic-blocked') settings = await saveSettings({ voice: false });
  await renderVoice();
});

socialSwitch.addEventListener('change', async () => {
  settings = await saveSettings({ social: socialSwitch.checked });
});

localButton.addEventListener('click', async () => {
  localButton.disabled = true;
  localButton.textContent = 'Downloading';
  const installed = await installLocalSpeech();
  localButton.disabled = false;
  localButton.textContent = installed
    ? 'Keep speech on this computer'
    : 'Download failed, try again';
  await renderVoice();
});

// Give the camera back as soon as this page is hidden, so Instagram can have it.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void engine.stop();
  else if (video.dataset.used) void run();
});
video.addEventListener('playing', () => {
  video.dataset.used = 'true';
});

await renderVoice();
const camera = await navigator.permissions.query({ name: 'camera' as PermissionName });
if (camera.state === 'granted') await run();
