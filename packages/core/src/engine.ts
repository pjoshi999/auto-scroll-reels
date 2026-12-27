import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { type FaceAssets, loadFaceLandmarker, trackFace } from './face';
import { type DetectorState, GestureDetector } from './gestures';
import type { Action, FaceSample, Settings, Source } from './types';
import { type SpeechPlace, VoiceControl, type VoiceProblem } from './voice';

export interface EngineStatus {
  camera: 'off' | 'starting' | 'on' | 'blocked' | 'missing' | 'failed';
  /** Whether a face is in the picture. Only meaningful while the camera is on. */
  face: boolean;
  voice: 'off' | 'starting' | SpeechPlace | VoiceProblem;
}

export interface EngineOptions {
  assets: FaceAssets;
  video: HTMLVideoElement;
  onAction(action: Action, source: Source): void;
  onStatus(status: EngineStatus): void;
  /** Every camera frame, for live meters and calibration. */
  onFrame?(sample: FaceSample | null, state: DetectorState): void;
}

type Inputs = Pick<Settings, 'eyes' | 'head' | 'voice' | 'sensitivity' | 'calibration'>;

const NO_FACE_MS = 1200;

function whyNoMedia(error: unknown): 'blocked' | 'missing' {
  const name = error instanceof DOMException ? error.name : '';
  return name === 'NotFoundError' || name === 'NotReadableError' || name === 'OverconstrainedError'
    ? 'missing'
    : 'blocked';
}

/** Camera and microphone in, actions out. Used by the extension and by the website demo. */
export class Engine {
  private detector: GestureDetector | null = null;
  private landmarker: Promise<FaceLandmarker> | null = null;
  private camera: MediaStream | null = null;
  private mic: MediaStream | null = null;
  private stopTracking: (() => void) | null = null;
  private lastFace = 0;
  private status: EngineStatus = { camera: 'off', face: false, voice: 'off' };
  private queue: Promise<void> = Promise.resolve();
  private readonly voice: VoiceControl;

  constructor(private readonly options: EngineOptions) {
    this.voice = new VoiceControl({
      onAction: (action) => options.onAction(action, 'voice'),
      onStart: (place) => this.report({ voice: place }),
      onProblem: (problem) => this.report({ voice: problem }),
    });
  }

  /** Turns inputs on or off to match. Calls are queued, so the last one wins. */
  update(inputs: Inputs): Promise<void> {
    this.queue = this.queue.then(async () => {
      if (this.detector) this.detector.update(inputs);
      else this.detector = new GestureDetector(inputs);
      await Promise.all([this.setCamera(inputs.eyes || inputs.head), this.setMic(inputs.voice)]);
    });
    return this.queue;
  }

  /** Closes the camera and the microphone. */
  stop(): Promise<void> {
    this.queue = this.queue.then(async () => {
      await Promise.all([this.setCamera(false), this.setMic(false)]);
    });
    return this.queue;
  }

  recenter(): void {
    this.detector?.recenter();
  }

  private report(change: Partial<EngineStatus>): void {
    const next = { ...this.status, ...change };
    const same = (Object.keys(next) as (keyof EngineStatus)[]).every(
      (key) => next[key] === this.status[key],
    );
    if (same) return;
    this.status = next;
    this.options.onStatus(next);
  }

  private async setCamera(on: boolean): Promise<void> {
    if (on === Boolean(this.camera)) return;
    const { video } = this.options;
    if (!on) {
      this.stopTracking?.();
      this.stopTracking = null;
      for (const track of this.camera?.getTracks() ?? []) track.stop();
      this.camera = null;
      video.srcObject = null;
      this.report({ camera: 'off', face: false });
      return;
    }
    this.report({ camera: 'starting' });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, frameRate: { ideal: 30 }, facingMode: 'user' },
      });
    } catch (error) {
      this.report({ camera: whyNoMedia(error), face: false });
      return;
    }
    this.camera = stream;
    try {
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      this.landmarker ??= loadFaceLandmarker(this.options.assets);
      const landmarker = await this.landmarker;
      this.detector?.recenter();
      this.stopTracking = trackFace(landmarker, video, (sample) => this.frame(sample));
      this.report({ camera: 'on' });
    } catch (error) {
      console.error('Reelax could not start face tracking', error);
      this.landmarker = null;
      await this.setCamera(false);
      this.report({ camera: 'failed' });
    }
  }

  private frame(sample: FaceSample | null): void {
    const { detector, options } = this;
    if (!detector) return;
    const now = performance.now();
    if (sample) {
      this.lastFace = now;
      this.report({ face: true });
      const gesture = detector.push(sample);
      if (gesture) options.onAction(gesture.action, gesture.source);
    } else if (now - this.lastFace > NO_FACE_MS) {
      this.report({ face: false });
    }
    options.onFrame?.(sample, detector.state);
  }

  private async setMic(on: boolean): Promise<void> {
    if (on === Boolean(this.mic)) return;
    if (!on) {
      this.voice.stop();
      for (const track of this.mic?.getTracks() ?? []) track.stop();
      this.mic = null;
      this.report({ voice: 'off' });
      return;
    }
    this.report({ voice: 'starting' });
    try {
      this.mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      this.report({ voice: 'mic-blocked' });
      return;
    }
    const track = this.mic.getAudioTracks()[0];
    if (track) await this.voice.start(track);
  }
}
