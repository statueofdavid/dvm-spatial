import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { registerBrowserCache } from './workers/RegisterBrowserCache';

const AdminConsole = lazy(() => import('./components/Admin/SocialApiHealthConsole'));

registerBrowserCache();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found.');
}

const isAdminPath = window.location.pathname.startsWith('/admin');

createRoot(rootElement).render(
  <StrictMode>
    {isAdminPath ? (
      <Suspense
        fallback={
          <div style={{ padding: 32, fontFamily: 'monospace', color: '#e2e8f0', background: '#07090e', minHeight: '100vh' }}>
            Booting Edge Diagnostics...
          </div>
        }
      >
        <AdminConsole />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>
);