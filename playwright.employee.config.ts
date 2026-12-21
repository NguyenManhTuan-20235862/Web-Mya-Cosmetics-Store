import config from './playwright.config.js';
export default {...config,testMatch:'employee-workflow.spec.ts',outputDir:'./test-results/employee-e2e',
  webServer:undefined,use:{...config.use,baseURL:'http://localhost:5192',trace:'off',screenshot:'off',video:'off',actionTimeout:12000,navigationTimeout:20000}};
