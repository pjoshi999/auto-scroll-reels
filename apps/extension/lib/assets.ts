import type { FaceAssets } from '@auto-scroll-reels/core';

const file = (name: string) =>
  chrome.runtime.getURL(`mediapipe/${name}` as Parameters<typeof chrome.runtime.getURL>[0]);

export const faceAssets = (): FaceAssets => ({
  wasmLoaderPath: file('vision_wasm_internal.js'),
  wasmBinaryPath: file('vision_wasm_internal.wasm'),
  modelPath: file('face_landmarker.task'),
});
