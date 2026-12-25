import config from '../../apps/web/vite.config.ts';
export default { ...config, cacheDir: "../../node_modules/.vite-stage169-audit", server: { ...config.server, port: 5187, strictPort: true,
  proxy: { '/api': 'http://127.0.0.1:32877', '/auth': 'http://127.0.0.1:32877', '/health': 'http://127.0.0.1:32877' },
} };
