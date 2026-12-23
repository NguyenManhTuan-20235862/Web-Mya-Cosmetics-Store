import config from './playwright.config.js';
export default {...config,testDir:'./tests/counter-e2e',testMatch:'counter-permissions.spec.ts',
  outputDir:'./test-results/counter-e2e',webServer:undefined,use:{...config.use,baseURL:'http://localhost:5198',trace:'retain-on-failure'}};
