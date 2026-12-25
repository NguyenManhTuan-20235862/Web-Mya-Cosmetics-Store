import config from '../../apps/web/vite.config.ts';
export default { ...config, cacheDir: "../../node_modules/.vite-stage168", server: { ...config.server, port: 52868, strictPort: true,
  proxy: { '/api': 'http://127.0.0.1:32868', '/auth': 'http://127.0.0.1:32868', '/health': 'http://127.0.0.1:32868' },
} };
