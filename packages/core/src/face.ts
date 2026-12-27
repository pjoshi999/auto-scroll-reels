import { FaceLandmarker, type FaceLandmarkerResult } from '@mediapipe/tasks-vision';
import type { FaceSample } from './types';

/** Where the bundled MediaPipe files are served from. */
export interface FaceAssets {
  wasmLoaderPath: string;
  wasmBinaryPath: string;
  modelPath: string;
}

const FRAME_MS = 50;

/**
 * Runs on the processor on purpose. It is as fast as the GPU version for one small
 * face, and twice as fast on computers where Chrome has to emulate a graphics chip.
 */
export function loadFaceLandmarker(assets: FaceAssets): Promise<FaceLandmarker> {
  return FaceLandmarker.createFromOptions(
    { wasmLoaderPath: assets.wasmLoaderPath, wasmBinaryPath: assets.wasmBinaryPath },
    {
      baseOptions: { modelAssetPath: assets.modelPath, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    },
  );
}

/** Reduces a MediaPipe result to the numbers the detector needs, or null with no face. */
export function toSample(result: FaceLandmarkerResult, t: number): FaceSample | null {
  const shapes = result.faceBlendshapes[0]?.categories;
  const matrix = result.facialTransformationMatrixes[0]?.data;
  if (!shapes || !matrix) return null;
  const score = (name: string) => shapes.find((c) => c.categoryName === name)?.score ?? 0;
  const both = (name: string) => (score(`${name}Left`) + score(`${name}Right`)) / 2;
  return {
    t,
    gaze: both('eyeLookDown') - both('eyeLookUp'),
    pitch: (Math.atan2(-(matrix[9] ?? 0), matrix[10] ?? 1) * 180) / Math.PI,
    closed: both('eyeBlink'),
  };
}

/**
 * Reads a playing video and reports a sample per frame, or null when it sees no face.
 *
 * Runs on a timer: requestAnimationFrame never fires in an extension's offscreen page.
 * Returns a function that stops it.
 */
export function trackFace(
  landmarker: FaceLandmarker,
  video: HTMLVideoElement,
  onSample: (sample: FaceSample | null) => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastFrame = -1;
  const step = () => {
    const started = performance.now();
    if (video.readyState >= 2 && video.currentTime !== lastFrame) {
      lastFrame = video.currentTime;
      onSample(toSample(landmarker.detectForVideo(video, started), started));
    }
    timer = setTimeout(step, Math.max(4, FRAME_MS - (performance.now() - started)));
  };
  step();
  return () => clearTimeout(timer);
}
