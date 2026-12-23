import config from '../../apps/web/vite.config.ts';
export default { ...config, server: { ...config.server, port: 5191, strictPort: true,
  proxy: { '/api': 'http://127.0.0.1:3091', '/auth': 'http://127.0.0.1:3091', '/health': 'http://127.0.0.1:3091' },
} };
