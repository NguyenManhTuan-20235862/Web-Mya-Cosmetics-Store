import config from '../../apps/web/vite.config.ts';
export default {...config,server:{...config.server,host:'127.0.0.1',port:5197,strictPort:true,
 proxy:{'/api':'http://127.0.0.1:3197','/auth':'http://127.0.0.1:3197','/health':'http://127.0.0.1:3197'}}};
