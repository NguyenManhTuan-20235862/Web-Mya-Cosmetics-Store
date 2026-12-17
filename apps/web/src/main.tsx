import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '@mya/api-client';
import { App } from './app/App.js';
import './styles.css';

api.use({
  onResponse({ response, request }) {
    if ((response.status === 401 || response.status === 403) && new URL(request.url).pathname !== '/api/v1/session') {
      window.dispatchEvent(new Event('mya:permission-denied'));
    }
  },
});

const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      <BrowserRouter><App /></BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
