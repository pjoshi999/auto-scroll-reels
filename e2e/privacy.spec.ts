import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const OUTPUT = join(import.meta.dirname, '../apps/extension/.output/chrome-mv3');

const scripts = readdirSync(OUTPUT, { recursive: true, encoding: 'utf8' })
  .map((name) => join(OUTPUT, name))
  .filter((path) => statSync(path).isFile() && path.endsWith('.js'));

test('the build holds no code that reports usage', () => {
  expect(scripts.length).toBeGreaterThan(4);
  for (const path of scripts) {
    // MediaPipe 1.x sends usage counts to this Google service. 0.10.35 does not.
    expect(readFileSync(path, 'utf8'), path).not.toMatch(
      /googleapis\.com\/v1\/log|clearcut|sendBeacon/,
    );
  }
});

test('the policy lets extension pages connect only to themselves', () => {
  const manifest = JSON.parse(readFileSync(join(OUTPUT, 'manifest.json'), 'utf8'));
  expect(manifest.content_security_policy.extension_pages).toContain("connect-src 'self';");
  expect(manifest.host_permissions).toEqual(['https://www.instagram.com/*']);
});
