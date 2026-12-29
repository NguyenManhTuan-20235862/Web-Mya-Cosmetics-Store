import config from './playwright.config.js';
export default {...config,testDir:'./tests/e2e',testMatch:['sales-return-workspace.spec.ts','report-workspace.spec.ts','stage-172-report-filters.spec.ts','stage-172-report-validation.spec.ts','stage-173-reports.spec.ts','stage-174-exchange.spec.ts','stage-175-report-modes.spec.ts','stage-179-booking-report.spec.ts'],outputDir:'./test-results/sales-return-e2e',
  webServer:undefined,use:{...config.use,baseURL:'http://localhost:5196',trace:'retain-on-failure'}};
