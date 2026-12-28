import { cpSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { defineConfig } from 'vite';
import vercel from './vercel.json' with { type: 'json' };

const here = import.meta.dirname;
const core = join(here, '../../packages/core');
const mediapipe = dirname(
  createRequire(join(core, 'package.json')).resolve('@mediapipe/tasks-vision'),
);

// The demo serves the face model itself, so trying it talks to no other server.
const target = join(here, 'public/mediapipe');
mkdirSync(target, { recursive: true });
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  cpSync(join(mediapipe, 'wasm', file), join(target, file));
}
cpSync(join(core, 'models/face_landmarker.task'), join(target, 'face_landmarker.task'));

export default defineConfig({
  // The preview server sends the same security headers as the live site.
  preview: {
    headers: Object.fromEntries(vercel.headers[0]!.headers.map(({ key, value }) => [key, value])),
  },
  build: {
    target: 'es2023',
    // The site's security policy refuses files written into the page as data: addresses.
    assetsInlineLimit: 0,
    rollupOptions: {
      input: { index: join(here, 'index.html'), privacy: join(here, 'privacy.html') },
    },
  },
});
