import { defineConfig, devices } from '@playwright/test';

/**
 * The checks every site shares: nothing tracks before Accept, and no
 * accessibility errors, on every page at phone and desktop size.
 *
 *   pnpm build:sites && pnpm test:sites
 */
const port = Number(process.env.SITES_PORT || 4400);

export default defineConfig({
  testDir: './e2e-sites',
  timeout: 60_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { trace: 'on-first-retry' },
  webServer: {
    command: 'node e2e-sites/helpers/serve.mjs',
    url: `http://localhost:${port}/`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 5'], viewport: { width: 390, height: 844 } } },
  ],
});
