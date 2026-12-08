import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { StateView } from '@/components/ui';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import LoginPage from '@/features/auth/LoginPage';
// [reset désactivé] import ResetPasswordPage from '@/features/auth/ResetPasswordPage';

const OverviewPage = lazy(() => import('@/features/overview/OverviewPage'));
const SchoolsPage = lazy(() => import('@/features/schools/SchoolsPage'));
const SchoolDetailPage = lazy(() => import('@/features/schools/SchoolDetailPage'));
const UsersPage = lazy(() => import('@/features/users/UsersPage'));
const SubscriptionsPage = lazy(() => import('@/features/subscriptions/SubscriptionsPage'));
const CatalogPage = lazy(() => import('@/features/catalog/CatalogPage'));
const BillingPage = lazy(() => import('@/features/billing/BillingPage'));
const AuditPage = lazy(() => import('@/features/audit/AuditPage'));
const NotificationsPage = lazy(() => import('@/features/notifications-admin/NotificationsPage'));
const SettingsPage = lazy(() => import('@/features/settings-admin/SettingsPage'));
const NotFoundPage = lazy(() => import('@/features/errors/NotFoundPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<StateView loading />}>
      <Routes>
        <Route path="/connexion" element={<LoginPage />} />
        {/* [reset désactivé] <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} /> */}

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path="ecoles" element={<SchoolsPage />} />
            <Route path="ecoles/:schoolId" element={<SchoolDetailPage />} />
            <Route path="utilisateurs" element={<UsersPage />} />
            <Route path="abonnements" element={<SubscriptionsPage />} />
            <Route path="catalogue" element={<CatalogPage />} />
            <Route path="paiements" element={<BillingPage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="parametres" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
