import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: './test-results/standard-e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: process.env.MYA_CI_E2E_REPORT ? [['list'],['json',{outputFile:process.env.MYA_CI_E2E_REPORT}]] : 'list',
  ...(process.env.MYA_CI_STANDARD_E2E === '1' ? {testIgnore: ['**/seller-workspace.spec.ts','**/booking-demand.spec.ts','**/stage-176-pos-lines.spec.ts','**/stage-176-booking-lifecycle.spec.ts','**/cashbook-workspace.spec.ts','**/invoice-pos-workspace.spec.ts','**/product-list-photos.spec.ts','**/product-price-book.spec.ts','**/stocktake-draft.spec.ts','**/stocktake-finalize.spec.ts','**/stocktake-criteria.spec.ts','**/user-settings.spec.ts','**/staff-lifecycle.spec.ts','**/employee-workflow.spec.ts','**/delivery-workspace.spec.ts','**/sales-return-workspace.spec.ts','**/report-workspace.spec.ts','**/stage-172-report-filters.spec.ts','**/stage-172-report-validation.spec.ts','**/stage-173-reports.spec.ts','**/stage-174-exchange.spec.ts','**/stage-175-report-modes.spec.ts','**/stage-179-booking-report.spec.ts','**/system-flow.spec.ts','**/staff-permissions.spec.ts','**/price-list-workspace.spec.ts','**/stock-ledger-export.spec.ts','**/product-business-status.spec.ts','**/product-bulk-status.spec.ts','**/product-delete.spec.ts','**/product-export.spec.ts']} : {}),
  use: { baseURL: 'http://localhost:5173', browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173/health/ready',
    timeout: 60_000,
    reuseExistingServer: !process.env.CI,
  },
});
