import { defineConfig } from '@playwright/test';

const port = Number(process.env.MYA_UI_PORT ?? 5174);
const previewPort = Number(process.env.MYA_UI_PREVIEW_PORT ?? 5176);
if (![port,previewPort].every(x=>Number.isInteger(x)&&x>=1024&&x<=65535)||port===previewPort)throw Error('Invalid isolated UI ports');
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/ui',
  outputDir: './test-results/ui',
  workers: 1,
  reporter: 'list',
  use: { baseURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: [
    {
      command: `pnpm --filter @mya/web run dev --port ${port} --strictPort --configLoader runner`,
      url: baseURL,
      timeout: 35_000,
    },
    {
      command: `pnpm --filter @mya/web run dev --mode products-preview --port ${previewPort} --strictPort --configLoader runner`,
      url: `http://127.0.0.1:${previewPort}`,
      timeout: 35_000,
    },
  ],
});
