import type { Engine, EngineStatus } from '@auto-scroll-reels/core';
import { createBackdrop } from './backdrop';
import { Feed } from './feed';
import { calm } from './gl';
import { createOrbs } from './orbs';
import { startCards, startEnd, startNav, startStory } from './page';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const feedElement = byId('feed');
const backdrop = createBackdrop(
  document.querySelector<HTMLElement>('.hero')!,
  document.querySelector<HTMLElement>('.arch')!,
);
const feed = new Feed(feedElement, (scene) => backdrop.tint(scene.tint));
const eyes = createOrbs(byId('demo-eyes'));

const statusLine = byId('demo-status');
const tryButton = byId<HTMLButtonElement>('try');
const voiceButton = byId<HTMLButtonElement>('demo-voice');
const pauseButton = byId<HTMLButtonElement>('demo-pause');
const previewsButton = byId<HTMLButtonElement>('previews-pause');

/* The show that runs by itself until someone turns on their camera. */

let playing = !calm.matches;
let engine: Engine | null = null;
/** Set from the first press, while the camera is still starting. */
let live = false;

startNav();
startCards(() => playing);
startStory();
const endEyes = startEnd();

async function show(): Promise<void> {
  const script = [1, 1, -1, 1] as const;
  for (let i = 0; !engine; i++) {
    await wait(1900);
    if (!playing || document.hidden || engine) continue;
    eyes.set({ gaze: 0, closed: 1 });
    await wait(130);
    eyes.set({ gaze: 0, closed: 0 });
    await wait(700);
    if (!playing || engine) continue;
    const direction = script[i % script.length]!;
    // Like a finger on the feed: up brings the next one.
    eyes.set({ gaze: -direction, closed: 0 });
    await wait(300);
    if (!engine) feed.step(direction);
    await wait(450);
    if (!engine) eyes.set({ gaze: 0, closed: 0 });
  }
}

function renderPause(): void {
  pauseButton.textContent = playing ? 'Pause' : 'Play';
  previewsButton.textContent = playing ? 'Pause previews' : 'Play previews';
  feedElement.toggleAttribute('data-paused', !playing);
  // While the camera is on, face tracking gets the whole computer.
  backdrop.hold(live || !playing);
  eyes.hold(!playing);
  endEyes.hold(live || !playing);
}

for (const button of [pauseButton, previewsButton])
  button.addEventListener('click', () => {
    playing = !playing;
    renderPause();
  });
renderPause();
void show();

/* The real thing, with the same engine as the extension. */

let voice = false;
let status: EngineStatus = { camera: 'off', face: false, voice: 'off' };
let messageUntil = 0;

function say(text: string, ms = 0): void {
  statusLine.textContent = text;
  if (ms) {
    messageUntil = performance.now() + ms;
    setTimeout(render, ms + 20);
  }
}

function render(): void {
  const on = status.camera === 'on';
  tryButton.disabled = status.camera === 'starting';
  tryButton.textContent = on ? 'Turn my camera off' : 'Try it with my camera';
  voiceButton.hidden = !on;
  voiceButton.textContent = voice ? 'Turn my voice off' : 'Add my voice';
  if (performance.now() < messageUntil) return;
  if (status.camera === 'starting') say('Loading the face model. This takes a few seconds.');
  else if (status.camera === 'blocked')
    say('Your browser blocked the camera. Allow it in the address bar and try again.');
  else if (status.camera === 'missing') say('No camera found, or another app is using it.');
  else if (status.camera === 'failed')
    say('Face tracking could not start in this browser. Desktop Chrome works best.');
  else if (!on) say('');
  else if (!status.face) say('I can’t see your face yet.');
  else if (voice && status.voice === 'mic-blocked') say('Your browser blocked the microphone.');
  else if (voice && status.voice === 'unsupported')
    say('This browser has no speech recognition. Chrome does.');
  else if (voice && status.voice === 'offline')
    say('Speech recognition can’t be reached right now.');
  else if (voice)
    say(
      'Look up, tip your head up, or say “next”. Chrome may send your voice to Google to understand it.',
    );
  else
    say(
      'Look at the reel, then up above your screen. Or tip your head up. The picture stays on your computer.',
    );
}

const inputs = () => ({
  eyes: true,
  head: true,
  voice,
  sensitivity: 0.5,
  calibration: null,
});

tryButton.addEventListener('click', async () => {
  if (engine) {
    const running = engine;
    voice = false;
    await running.stop();
    engine = null;
    live = false;
    renderPause();
    eyes.set({ gaze: 0, closed: 0 });
    void show();
    return;
  }
  playing = true;
  live = true;
  renderPause();
  const { Engine } = await import('@auto-scroll-reels/core');
  const video = document.createElement('video');
  video.playsInline = true;
  engine = new Engine({
    video,
    assets: {
      wasmLoaderPath: '/mediapipe/vision_wasm_internal.js',
      wasmBinaryPath: '/mediapipe/vision_wasm_internal.wasm',
      modelPath: '/mediapipe/face_landmarker.task',
    },
    onStatus(next) {
      status = next;
      render();
    },
    onAction(action, source) {
      if (action === 'next' || action === 'previous') {
        feed.step(action === 'next' ? 1 : -1);
        const how = { eyes: 'your eyes', head: 'your head', voice: 'your voice' }[source];
        say(`${action === 'next' ? 'Next' : 'Back'}, from ${how}.`, 1400);
      } else if (action === 'pause' || action === 'play') {
        playing = action === 'play';
        renderPause();
      }
    },
    onFrame(sample, state) {
      if (!sample) return eyes.set({ gaze: 0, closed: 1 });
      const tilt = Math.abs(state.pitch) > Math.abs(state.gaze) ? state.pitch : state.gaze;
      eyes.set({ gaze: tilt, closed: sample.closed > 0.6 ? 1 : 0 });
    },
  });
  await engine.update(inputs());
  if (status.camera !== 'on') {
    engine = null;
    live = false;
    renderPause();
    void show();
  }
});

voiceButton.addEventListener('click', () => {
  voice = !voice;
  void engine?.update(inputs());
  render();
});
