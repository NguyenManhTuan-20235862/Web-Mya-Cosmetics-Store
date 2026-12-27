import config from './playwright.config.js';

export default {
  ...config, testDir: './tests/e2e',
  testMatch: ['stock-ledger-export.spec.ts', 'product-business-status.spec.ts', 'product-bulk-status.spec.ts',
    'product-delete.spec.ts', 'product-export.spec.ts', 'product-list-photos.spec.ts', 'product-price-book.spec.ts', 'stocktake-draft.spec.ts', 'stocktake-finalize.spec.ts', 'stocktake-criteria.spec.ts'],
  outputDir: './test-results/goods-e2e', webServer: undefined,
  reporter: [['list'], ['json', { outputFile: 'test-results/goods-browser-report.json' }]],
  use: { ...config.use, baseURL: 'http://localhost:5177', trace: 'retain-on-failure' },
};
