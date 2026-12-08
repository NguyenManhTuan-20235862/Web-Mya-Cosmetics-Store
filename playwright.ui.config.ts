import { defineConfig } from '@playwright/test';

const port = 5174;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/ui',
  outputDir: './test-results/ui',
  workers: 1,
  reporter: 'list',
  use: { baseURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: [
    {
      command: `pnpm --filter @mya/web run dev --port ${port} --configLoader runner`,
      url: baseURL,
      timeout: 35_000,
    },
    {
      command: 'pnpm --filter @mya/web run dev --mode products-preview --port 5176 --strictPort --configLoader runner',
      url: 'http://127.0.0.1:5176',
      timeout: 35_000,
    },
  ],
});
