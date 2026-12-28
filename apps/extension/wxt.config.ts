import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { defineConfig } from 'wxt';

const root = join(import.meta.dirname, '../..');
const core = join(root, 'packages/core');
const mediapipe = dirname(
  createRequire(join(core, 'package.json')).resolve('@mediapipe/tasks-vision'),
);

export default defineConfig({
  manifest: {
    name: 'Auto Scroll Reels: hands-free with your eyes or voice',
    short_name: 'Auto Scroll Reels',
    description:
      'Auto scroll Instagram Reels, or move with your eyes, head or voice. The camera picture never leaves your computer.',
    minimum_chrome_version: '135',
    permissions: ['offscreen', 'storage', 'scripting'],
    host_permissions: ['https://www.instagram.com/*'],
    action: { default_title: 'Auto Scroll Reels' },
    commands: {
      toggle: {
        suggested_key: { default: 'Alt+Shift+R' },
        description: 'Turn Auto Scroll Reels on or off',
      },
    },
    content_security_policy: {
      // connect-src keeps every extension page from talking to any server.
      extension_pages:
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'",
    },
  },
  // The policy above refuses files written into the page as data: addresses.
  vite: () => ({ build: { assetsInlineLimit: 0 } }),
  zip: { artifactTemplate: 'auto-scroll-reels-{{browser}}.zip' },
  hooks: {
    'build:publicAssets': (_, files) => {
      files.push(
        {
          absoluteSrc: join(mediapipe, 'wasm/vision_wasm_internal.js'),
          relativeDest: 'mediapipe/vision_wasm_internal.js',
        },
        {
          absoluteSrc: join(mediapipe, 'wasm/vision_wasm_internal.wasm'),
          relativeDest: 'mediapipe/vision_wasm_internal.wasm',
        },
        {
          absoluteSrc: join(core, 'models/face_landmarker.task'),
          relativeDest: 'mediapipe/face_landmarker.task',
        },
        { absoluteSrc: join(root, 'LICENSE'), relativeDest: 'LICENSE.txt' },
        {
          absoluteSrc: join(root, 'THIRD_PARTY_NOTICES.md'),
          relativeDest: 'THIRD_PARTY_NOTICES.txt',
        },
      );
    },
  },
});
