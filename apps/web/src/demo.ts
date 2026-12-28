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
  /** What has been explained since the camera came on. Once is enough, as it covers the page. */
  const explained = new Set<string>();
  /** Runs while something is being said. */
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Says something for a while. Whatever else there is to say waits. */
  function say(text: string, seconds: number): void {
    hush();
    line.textContent = text;
    timer = setTimeout(() => {
      timer = undefined;
      render();
    }, seconds * 1000);
  }

  function hush(): void {
    clearTimeout(timer);
    timer = undefined;
  }

  function explain(): string {
    if (status.camera === 'blocked')
      return 'Your browser blocked the camera. Allow it in the address bar and try again.';
    if (status.camera === 'missing') return 'No camera found, or another app is using it.';
    if (status.camera === 'failed')
      return 'Face tracking could not start in this browser. Desktop Chrome works best.';
    if (!voice)
      return 'Look at the page, then up above your screen. Or tip your head up. The picture stays on your computer.';
    if (status.voice === 'mic-blocked') return 'Your browser blocked the microphone.';
    if (status.voice === 'unsupported')
      return 'This browser has no speech recognition. Chrome does.';
    if (status.voice === 'offline') return 'Speech recognition can’t be reached right now.';
    return 'Look up, tip your head up, or say “next”. Chrome may send your voice to Google to understand it.';
  }

  function render(): void {
    const { camera, face } = status;
    const on = camera === 'on';
    tryButton.closest('.dock')!.classList.toggle('live', on);
    tryButton.disabled = camera === 'starting';
    whenOff.hidden = on;
    whenOn.hidden = !on;
    voiceButton.hidden = !on;
    voiceButton.textContent = voice ? 'Stop voice' : 'Add my voice';
    if (camera === 'off' || camera === 'starting') {
      hush();
      explained.clear();
      line.textContent =
        camera === 'off' ? '' : 'Loading the face model. This takes a few seconds.';
      return;
    }
    if (timer) return;
    line.textContent = on && !face ? 'I can’t see your face yet.' : '';
    const text = explain();
    if (line.textContent || explained.has(text)) return;
    explained.add(text);
    say(text, 8);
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
          say(`${action === 'next' ? 'Next' : 'Back'}, from ${how}.`, 1.4);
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
    hush();
    render();
  });
}
