import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { BrandingGate } from '@/app/BrandingGate';
import { Toaster } from '@/components/ui/Toast/Toast';
import { Providers } from '@/app/providers';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary/ErrorBoundary';
import { initTheme } from '@/utils/theme';
import '@/styles/global.css';
import { startPushLifecycle } from '@/services/push/bootstrap';
import { SERVICES_MODE } from '@/services';

// Prototype mock : pas d'enregistrement push contre un vrai backend
// (sinon 401 → refresh → déconnexion juste après le login).
if (SERVICES_MODE === 'api') startPushLifecycle();

initTheme();

const container = document.getElementById('root');

if (!container) {
  throw new Error('Élément racine #root introuvable dans index.html.');
}

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <Providers>
          <BrandingGate />
          <Toaster />
        </Providers>
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
);
