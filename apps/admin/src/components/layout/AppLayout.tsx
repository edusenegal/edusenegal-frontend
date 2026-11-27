import { Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { StateView } from '@/components/ui';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import styles from './AppLayout.module.css';

/** Coquille de la console d'administration : sidebar + topbar + route active. */
export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <div className={styles.shell}>
      <Sidebar mobileOpen={mobileOpen} onNavigate={() => setMobileOpen(false)} />
      {mobileOpen ? <div className={styles.backdrop} onClick={() => setMobileOpen(false)} /> : null}
      <div className={styles.main}>
        <Topbar onMenuClick={() => setMobileOpen((v) => !v)} />
        <main className={styles.content}>
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<StateView loading />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
