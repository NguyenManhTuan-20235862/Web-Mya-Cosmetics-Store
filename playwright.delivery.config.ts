import config from './playwright.config.js';
export default {...config,testDir:'./tests/e2e',testMatch:'delivery-workspace.spec.ts',outputDir:'./test-results/delivery-e2e',
  webServer:undefined,use:{...config.use,baseURL:'http://localhost:5195',trace:'retain-on-failure'}};
