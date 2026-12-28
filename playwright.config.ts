import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // Each test runs a browser with face tracking, which is heavy. Too many at once drop frames.
  workers: process.env.CI ? 1 : 3,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command:
      'pnpm --filter @auto-scroll-reels/web build && pnpm --filter @auto-scroll-reels/web preview --port 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
});
