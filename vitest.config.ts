import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, '**/.local/**'],
    setupFiles: ['./tests/setup/integration-database.ts'],
  },
});
