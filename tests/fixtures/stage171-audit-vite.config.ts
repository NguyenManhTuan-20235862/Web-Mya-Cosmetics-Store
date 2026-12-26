import config from '../../apps/web/vite.config.ts';
export default { ...config, cacheDir: "../../node_modules/.vite-stage171-audit", server: { ...config.server, port: 5197, strictPort: true,
  proxy: { '/api': 'http://127.0.0.1:32917', '/auth': 'http://127.0.0.1:32917', '/health': 'http://127.0.0.1:32917' },
} };
