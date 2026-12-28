import type { Engine, EngineStatus } from '@auto-scroll-reels/core';
import { clamp } from './show/maths';
import { stage } from './show/stage';
import type { Tour } from './tour';

/**
 * The real thing: the engine of the extension, moving this page. Every eye on the page copies the
 * eyes in front of the camera, and the mask copies the head.
 */
export function startDemo(tour: Tour): void {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const line = byId('demo-status');
  const tryButton = byId<HTMLButtonElement>('try');
  const [whenOff, whenOn] = [byId('try-off'), byId('try-on')];
  const voiceButton = byId<HTMLButtonElement>('demo-voice');

  let engine: Engine | null = null;
  let voice = false;
  let status: EngineStatus = { camera: 'off', face: false, voice: 'off' };
  let messageUntil = 0;

  function say(text: string, ms = 0): void {
    line.textContent = text;
    if (!ms) return;
    messageUntil = performance.now() + ms;
    setTimeout(render, ms + 20);
  }

  function render(): void {
    const on = status.camera === 'on';
    tryButton.disabled = status.camera === 'starting';
    whenOff.hidden = on;
    whenOn.hidden = !on;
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
        'Look at the page, then up above your screen. Or tip your head up. The picture stays on your computer.',
      );
  }

  const inputs = () => ({ eyes: true, head: true, voice, sensitivity: 0.5, calibration: null });

  tryButton.addEventListener('click', async () => {
    if (engine) {
      const running = engine;
      voice = false;
      await running.stop();
      engine = null;
      stage.frame.you = null;
      return;
    }
    tour.stop();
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
          tour.go(action === 'next' ? 1 : -1);
          const how = { eyes: 'your eyes', head: 'your head', voice: 'your voice' }[source];
          say(`${action === 'next' ? 'Next' : 'Back'}, from ${how}.`, 1400);
        } else if (action === 'pause' || action === 'play') stage.play(action === 'play');
      },
      onFrame(sample, state) {
        // Without a face every eye is shut.
        stage.frame.you = sample
          ? {
              gaze: clamp(state.gaze, -1, 1),
              pitch: clamp(state.pitch, -1, 1),
              closed: sample.closed > 0.6 ? 1 : 0,
            }
          : { gaze: 0, pitch: 0, closed: 1 };
      },
    });
    await engine.update(inputs());
    if (status.camera !== 'on') engine = null;
  });

  voiceButton.addEventListener('click', () => {
    voice = !voice;
    void engine?.update(inputs());
    render();
  });
}
