import {expect,it} from 'vitest';
import {enabledModules,originModuleEnabled,type Config} from '../../apps/server/src/platform/config.js';

const cfg:Config={NODE_ENV:'test',APP_ORIGIN:'http://127.0.0.1:5173',API_HOST:'127.0.0.1',PORT:3000,DATABASE_URL:'postgresql://fixture@127.0.0.1/flags_test',OIDC_ISSUER:'http://127.0.0.1:58080',OIDC_CLIENT_ID:'fixture',OIDC_CLIENT_SECRET:'fixture',S3_BUCKET:'fixture',S3_REGION:'us-east-1',PINO_LEVEL:'silent',WORKER_CONCURRENCY:1};
it('never enables modules from NODE_ENV or legacy test switch',()=>{
 for(const NODE_ENV of ['test','development','production'] as const){
  expect(enabledModules({...cfg,NODE_ENV,LOCAL_POS_FIXTURE:'1'})).toEqual([]);
  expect(enabledModules({...cfg,NODE_ENV,ENABLED_MODULES:'sales,goods'})).toEqual(['goods','sales']);
 }
 expect(enabledModules({...cfg,ENABLED_MODULES:''})).toEqual([]);
 for(const value of ['unknown','goods,goods','goods,',' goods','GOODS'])expect(()=>enabledModules({...cfg,ENABLED_MODULES:value})).toThrow();
 expect(originModuleEnabled({...cfg,ORIGIN_INTEGRATION_ENABLED:'1'})).toBe(false);
 expect(originModuleEnabled({...cfg,ENABLED_MODULES:'origin',ORIGIN_INTEGRATION_ENABLED:'1'})).toBe(true);
});
