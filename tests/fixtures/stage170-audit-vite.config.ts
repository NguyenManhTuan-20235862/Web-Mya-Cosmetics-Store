import config from '../../apps/web/vite.config.ts';
export default { ...config, cacheDir: "../../node_modules/.vite-stage170-audit", server: { ...config.server, port: 5196, strictPort: true,
  proxy: { '/api': 'http://127.0.0.1:32916', '/auth': 'http://127.0.0.1:32916', '/health': 'http://127.0.0.1:32916' },
} };
