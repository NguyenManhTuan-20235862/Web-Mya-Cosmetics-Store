import config from './playwright.config.js';
export default {...config,testDir:'./tests/e2e',testMatch:'system-flow.spec.ts',timeout:120_000,
  outputDir:'./test-results/system-flow-e2e',webServer:undefined,
  reporter:[['list'],['json',{outputFile:'test-results/system-flow-report.json'}]],
  use:{...config.use,baseURL:'http://localhost:5198',trace:'retain-on-failure'}};
