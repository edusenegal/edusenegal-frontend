import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { StateView } from '@/components/ui';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import LoginPage from '@/features/auth/LoginPage';
// [reset désactivé] import ResetPasswordPage from '@/features/auth/ResetPasswordPage';

/**
 * Chaque écran est chargé à la demande : la direction qui ouvre
 * l'application au tableau de bord ne télécharge pas l'écran Paramètres
 * tant qu'elle ne l'a pas ouvert.
 */
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'));
const CahierRegistrePage = lazy(() => import('@/features/cahier/CahierRegistrePage'));
const BilanAnnuelPage = lazy(() => import('@/features/bilan-annuel/BilanAnnuelPage'));
const ClassesListPage = lazy(() => import('@/features/classes/ClassesListPage'));
const ClassDetailPage = lazy(() => import('@/features/classes/ClassDetailPage'));
const TeachersListPage = lazy(() => import('@/features/teachers/TeachersListPage'));
const TeacherDetailPage = lazy(() => import('@/features/teachers/TeacherDetailPage'));
const PersonnelListPage = lazy(() => import('@/features/personnel/PersonnelListPage'));
const StudentsListPage = lazy(() => import('@/features/students/StudentsListPage'));
const StudentDetailPage = lazy(() => import('@/features/students/StudentDetailPage'));
const StudentRelevePage = lazy(() => import('@/features/students/StudentRelevePage'));
const AttendanceOverviewPage = lazy(() => import('@/features/attendance/AttendanceOverviewPage'));
const AttendanceClassPage = lazy(() => import('@/features/attendance/AttendanceClassPage'));
const AttendanceSessionDetailPage = lazy(() => import('@/features/attendance/AttendanceSessionDetailPage'));
const AbsencesTodayByClassPage = lazy(() => import('@/features/attendance/AbsencesTodayByClassPage'));
const AbsenceReviewPage = lazy(() => import('@/features/attendance/AbsenceReviewPage'));
const SubjectsListPage = lazy(() => import('@/features/subjects/SubjectsListPage'));
const RoomsPage = lazy(() => import('@/features/rooms/RoomsPage'));
const SubjectDetailPage = lazy(() => import('@/features/subjects/SubjectDetailPage'));
const AcademicResultsPage = lazy(() => import('@/features/academic-results/AcademicResultsPage'));
const PaymentConfigPage = lazy(() => import('@/features/payments/PaymentConfigPage'));
const TreasuryPage = lazy(() => import('@/features/payments/TreasuryPage'));
const ExpensesPage = lazy(() => import('@/features/expenses/ExpensesPage'));
const RecouvrementPage = lazy(() => import('@/features/recouvrement/RecouvrementPage'));
const RecouvrementClassePage = lazy(() => import('@/features/recouvrement/RecouvrementClassePage'));
const PromotionsPage = lazy(() => import('@/features/promotions/PromotionsPage'));
const TransfersPage = lazy(() => import('@/features/transfers/TransfersPage'));
const TransferDetailPage = lazy(() => import('@/features/transfers/TransferDetailPage'));
const AcademicYearPage = lazy(() => import('@/features/academic-year/AcademicYearPage'));
const OpenYearWizard = lazy(() => import('@/features/academic-year/wizard/OpenYearWizard'));
const CloseYearRollover = lazy(() => import('@/features/academic-year/CloseYearRollover'));
const ClosedYearDetailPage = lazy(() => import('@/features/academic-year/ClosedYearDetailPage'));
const LeavesPage = lazy(() => import('@/features/leaves/LeavesPage'));
const SalaryRequestsPage = lazy(() => import('@/features/salary-requests/SalaryRequestsPage'));
const SignaturesPage = lazy(() => import('@/features/signatures/SignaturesPage'));
const NoticesPage = lazy(() => import('@/features/notices/NoticesPage'));
const GradeDisputesPage = lazy(() => import('@/features/grade-disputes/GradeDisputesPage'));
const MessagingPage = lazy(() => import('@/features/messaging/MessagingPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const NotFoundPage = lazy(() => import('@/features/errors/NotFoundPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<StateView loading />}>
      <Routes>
        <Route path="/connexion" element={<LoginPage />} />
        {/* [reset désactivé] <Route path="/reinitialiser-mot-de-passe" element={<ResetPasswordPage />} /> */}

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="bilan-annuel" element={<BilanAnnuelPage />} />
            <Route path="classes" element={<ClassesListPage />} />
            <Route path="classes/:classId" element={<ClassDetailPage />} />
            <Route path="enseignants" element={<TeachersListPage />} />
            <Route path="enseignants/:teacherId" element={<TeacherDetailPage />} />
            <Route path="personnel" element={<PersonnelListPage />} />
            <Route path="eleves" element={<StudentsListPage />} />
            <Route path="eleves/:studentId" element={<StudentDetailPage />} />
            <Route path="presence" element={<AttendanceOverviewPage />} />
            <Route path="cahier-de-texte" element={<CahierRegistrePage />} />
            <Route path="presence/demandes" element={<AbsenceReviewPage />} />
            <Route path="presence/absences-du-jour" element={<AbsencesTodayByClassPage />} />
            <Route path="presence/classes/:classId" element={<AttendanceClassPage />} />
            <Route path="presence/seances/:sessionId" element={<AttendanceSessionDetailPage />} />
            <Route path="matieres" element={<SubjectsListPage />} />
            <Route path="matieres/:subjectId" element={<SubjectDetailPage />} />
            <Route path="salles" element={<RoomsPage />} />
            <Route path="resultats" element={<AcademicResultsPage />} />
            <Route path="resultats/eleve/:studentId" element={<StudentRelevePage />} />
            <Route path="paiements" element={<PaymentConfigPage />} />
            <Route path="tresorerie" element={<TreasuryPage />} />
            <Route path="depenses" element={<ExpensesPage />} />
            <Route path="recouvrement" element={<RecouvrementPage />} />
            <Route path="recouvrement/:classId" element={<RecouvrementClassePage />} />
            <Route path="promotions" element={<PromotionsPage />} />
            <Route path="transferts" element={<TransfersPage />} />
            <Route path="transferts/:transferId" element={<TransferDetailPage />} />
            <Route path="annee-scolaire" element={<AcademicYearPage />} />
            <Route path="annee-scolaire/ouvrir" element={<OpenYearWizard />} />
            <Route path="annee-scolaire/cloturer" element={<CloseYearRollover />} />
            <Route path="annee-scolaire/:yearId" element={<ClosedYearDetailPage />} />
            <Route path="conges" element={<LeavesPage />} />
            <Route path="salaires" element={<SalaryRequestsPage />} />
            <Route path="signatures" element={<SignaturesPage />} />
            <Route path="notes-de-service" element={<NoticesPage />} />
            <Route path="messagerie" element={<MessagingPage />} />
            <Route path="reclamations-notes" element={<GradeDisputesPage />} />
            <Route path="parametres" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
