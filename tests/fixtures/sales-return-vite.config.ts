import config from '../../apps/web/vite.config.ts';
export default {...config,server:{...config.server,port:5196,strictPort:true,
  proxy:{'/api':'http://127.0.0.1:3096','/auth':'http://127.0.0.1:3096','/health':'http://127.0.0.1:3096'}}};
