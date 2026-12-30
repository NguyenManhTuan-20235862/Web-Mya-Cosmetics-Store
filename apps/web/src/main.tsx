import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { App } from './app/App.js';
import { ConfirmHost } from './app/confirm.js';
import { RouteError } from './app/RouteError.js';
import './styles.css';
import {installExportReauth} from './features/security/export-reauth.js';

api.use({
  onResponse({ response, request }) {
    if ((response.status === 401 || response.status === 403) && new URL(request.url).pathname !== '/api/v1/session') {
      window.dispatchEvent(new Event('mya:permission-denied'));
    }
  },
});

installExportReauth();

const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const router = createBrowserRouter([{ path: '*', element: <App />, errorElement: <RouteError /> }]);
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      <RouterProvider router={router} />
      <ConfirmHost />
    </QueryClientProvider>
  </StrictMode>,
);
