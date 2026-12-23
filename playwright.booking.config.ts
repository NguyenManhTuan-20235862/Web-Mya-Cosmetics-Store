import config from './playwright.config.js';
export default {...config,testMatch:['booking-demand.spec.ts','cashbook-workspace.spec.ts','invoice-pos-workspace.spec.ts','seller-workspace.spec.ts'],
 outputDir:'./test-results/booking-e2e',webServer:undefined,
 reporter:[['list'],['json',{outputFile:'test-results/booking-browser-report.json'}]],
 use:{...config.use,baseURL:'http://localhost:5191'}};
