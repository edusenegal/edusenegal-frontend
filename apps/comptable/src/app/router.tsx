import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { StateView } from '@/components/ui';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import LoginPage from '@/features/auth/LoginPage';
// [reset désactivé] import ResetPasswordPage from '@/features/auth/ResetPasswordPage';

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const MessagingPage = lazy(() => import('@/features/messaging/MessagingPage'));
const ExpensesPage = lazy(() => import('@/features/expenses/ExpensesPage'));
const EncaissementsPage = lazy(() => import('@/features/encaissements/EncaissementsPage'));
const CashSessionPage = lazy(() => import('@/features/cash-session/CashSessionPage'));
const LedgerPage = lazy(() => import('@/features/ledger/LedgerPage'));
const TreasuryPage = lazy(() => import('@/features/treasury/TreasuryPage'));
const SalaryPaymentsPage = lazy(() => import('@/features/salary-payments/SalaryPaymentsPage'));
const WalletPage = lazy(() => import('@/features/wallets/WalletPage'));
const PaymentsPage = lazy(() => import('@/features/payments/PaymentsPage'));
const RecouvrementPage = lazy(() => import('@/features/recouvrement/RecouvrementPage'));
const ScholarshipsPage = lazy(() => import('@/features/scholarships/ScholarshipsPage'));
const ProfilePage = lazy(() => import('@/features/profile/ProfilePage'));
const ClosedYearFinancePage = lazy(() => import('@/features/closed-year/ClosedYearFinancePage'));
const NotFoundPage = lazy(() => import('@/features/errors/NotFoundPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<StateView loading />}>
      <Routes>
        <Route path="/connexion" element={<LoginPage />} />
        {/* [reset désactivé] <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} /> */}

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="messagerie" element={<MessagingPage />} />
            <Route index element={<DashboardPage />} />
            <Route path="depenses" element={<ExpensesPage />} />
            <Route path="encaissements" element={<EncaissementsPage />} />
            <Route path="caisse" element={<CashSessionPage />} />
            <Route path="grand-livre" element={<LedgerPage />} />
            <Route path="tresorerie" element={<TreasuryPage />} />
            <Route path="salaires" element={<SalaryPaymentsPage />} />
            <Route path="portefeuilles" element={<WalletPage />} />
            <Route path="paiements" element={<PaymentsPage />} />
            <Route path="recouvrement" element={<RecouvrementPage />} />
            <Route path="bourses" element={<ScholarshipsPage />} />
            <Route path="profil" element={<ProfilePage />} />
            <Route path="bilan-annee-cloturee" element={<ClosedYearFinancePage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
