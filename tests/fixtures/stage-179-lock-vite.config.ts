import config from '../../apps/web/vite.config.ts';
export default {...config,server:{...config.server,port:51979,strictPort:true,
 proxy:{'/api':'http://127.0.0.1:30979','/auth':'http://127.0.0.1:30979','/health':'http://127.0.0.1:30979'}}};
