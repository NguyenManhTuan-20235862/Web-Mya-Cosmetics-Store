import config from '../../apps/web/vite.config.ts';
export default { ...config, server: { ...config.server, port: 5177, strictPort: true,
  proxy: { '/api': 'http://127.0.0.1:3097', '/auth': 'http://127.0.0.1:3097', '/health': 'http://127.0.0.1:3097' },
} };
