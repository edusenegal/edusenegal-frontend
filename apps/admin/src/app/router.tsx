import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { StateView } from '@/components/ui';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import LoginPage from '@/features/auth/LoginPage';

const SchoolsPage = lazy(() => import('@/features/schools/SchoolsPage'));
const SchoolDetailPage = lazy(() => import('@/features/schools/SchoolDetailPage'));
const CatalogPage = lazy(() => import('@/features/catalog/CatalogPage'));
const NotFoundPage = lazy(() => import('@/features/errors/NotFoundPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<StateView loading />}>
      <Routes>
        <Route path="/connexion" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<SchoolsPage />} />
            <Route path="ecoles/:schoolId" element={<SchoolDetailPage />} />
            <Route path="catalogue" element={<CatalogPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
