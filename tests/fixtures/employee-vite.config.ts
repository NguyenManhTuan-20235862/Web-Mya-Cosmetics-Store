import config from '../../apps/web/vite.config.ts';
export default {...config,server:{...config.server,port:5197,strictPort:true,
  proxy:{'/api':'http://127.0.0.1:3092','/auth':'http://127.0.0.1:3092','/health':'http://127.0.0.1:3092'}}};
