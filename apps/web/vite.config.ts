import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({
  plugins: [react(), tailwind(), {
    name: 'reject-preview-fixtures-in-production',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== 'chunk') continue;
        for (const [id, rendered] of Object.entries(item.modules)) {
          if (rendered.renderedLength === 0) continue;
          if (/(?:DashboardPreview|ProductsPreview|ReceiptsPreview|InvoicesPreview|CustomersPreview|EmployeesPreview|CashbookPreview|ReportsPreview|InvoiceCreatePreview)\.tsx$/u.test(id)
            || /(?:-preview-data|dashboard-data)\.ts$/u.test(id)) {
            this.error('Production bundle contains preview-only module: '+id);
          }
        }
      }
    },
  }],
  server: {
    host: '127.0.0.1', port: 5173, strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3000', '/auth': 'http://127.0.0.1:3000', '/health': 'http://127.0.0.1:3000' },
  },
});
