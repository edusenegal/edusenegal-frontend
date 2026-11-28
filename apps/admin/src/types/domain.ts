export type SchoolType = 'PRIMAIRE' | 'COLLEGE' | 'LYCEE' | 'UNIVERSITE';

export interface School {
  id: string;
  name: string;
  type: SchoolType;
  region: string;
  adresse: string;
  telephone: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  devise: string;
}

/**
 * Profil de l'utilisateur connecté (ici, le bibliothécaire). Le nom du type
 * reste `TeacherProfile` par compatibilité avec `stores/auth.store` et la
 * barre latérale, partagés tels quels entre les espaces.
 */
export interface TeacherProfile {
  id: string;
  prenom: string;
  nom: string;
  role: string;
  email: string;
  tel: string | null;
  photoUrl: string | null;
}

// ── Domaine bibliothèque ────────────────────────────────────────────────────

export type WorkType = 'livre' | 'manuel' | 'memoire' | 'periodique' | 'autre';

export const WORK_TYPE_LABEL: Record<WorkType, string> = {
  livre: 'Livre',
  manuel: 'Manuel scolaire',
  memoire: 'Mémoire / Thèse',
  periodique: 'Périodique',
  autre: 'Autre',
};

export interface Work {
  id: string;
  titre: string;
  auteur: string;
  isbn: string | null;
  type: WorkType;
  categorie: string;
  annee: number | null;
  totalCopies: number;
  availableCopies: number;
  coverUrl: string | null;
}

export type CopyState = 'disponible' | 'emprunte' | 'reserve' | 'perdu' | 'abime';

export interface Copy {
  id: string;
  workId: string;
  barcode: string;
  etat: CopyState;
}

export type BorrowerType = 'eleve' | 'enseignant' | 'personnel';

export const BORROWER_TYPE_LABEL: Record<BorrowerType, string> = {
  eleve: 'Élève',
  enseignant: 'Enseignant',
  personnel: 'Personnel',
};

export type LoanStatus = 'en_cours' | 'rendu' | 'en_retard' | 'perdu';

export interface Loan {
  id: string;
  workTitre: string;
  copyBarcode: string;
  emprunteurNom: string;
  emprunteurType: BorrowerType;
  dateEmprunt: string;
  dateRetourPrevue: string;
  dateRetourEffective: string | null;
  renouvellements: number;
  statut: LoanStatus;
}

export interface Borrower {
  id: string;
  nom: string;
  type: BorrowerType;
  empruntsEnCours: number;
  totalEmprunts: number;
}

export type ReservationStatus = 'active' | 'annulee' | 'honoree';

export interface Reservation {
  id: string;
  workTitre: string;
  emprunteurNom: string;
  dateReservation: string;
  statut: ReservationStatus;
}

export interface LibraryPolicy {
  dureeEmpruntJours: number;
  quotaEleve: number;
  quotaEnseignant: number;
  renouvellementsMax: number;
  penaliteRetardParJour: number;
}

export interface LibraryStats {
  totalWorks: number;
  totalCopies: number;
  loansActive: number;
  loansOverdue: number;
  reservationsActive: number;
  membersActive: number;
}

// ───────────────────────────────────────────────────────────────
// Console d'administration plateforme (SUPER_ADMIN)
// ───────────────────────────────────────────────────────────────

/** École = tenant de la plateforme (registre SUPER_ADMIN). */
export interface SchoolTenant {
  id: string;
  name: string;
  indicatif: string;
  sigle: string | null;
  region: string | null;
  type: string | null;
  ownership: string | null; // PUBLIC | PRIVE
  city: string | null;
  phone: string | null;
  email: string | null;
  directorId: string | null;
  logoUrl: string | null;
  active: boolean;
  // Champs enrichis (prototype registre)
  plan?: string | null;
  userCount?: number;
  studentCount?: number;
  createdAt?: string; // dd/mm/yyyy
  unpaidCount?: number; // élèves non à jour d'abonnement SenÉtude
}

export type SubscriptionStatus = 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';

export interface Subscription {
  schoolId: string;
  packCode: string;
  status: SubscriptionStatus;
  startedAt: string | null;
  endedAt: string | null;
  limitOverrides: Record<string, number>;
}

export type OveragePolicy = 'BLOCK' | 'BILL_EXTRA' | 'ALLOW';

export interface PackLimit {
  limitType: string; // CHAT | SMS
  maxPerMonth: number | null; // null = illimité
  overagePolicy: OveragePolicy;
}

export interface Pack {
  id: string;
  code: string;
  label: string;
  priceMonthly: number | null;
  currency: string;
  active: boolean;
  featureCodes: string[];
  limits: PackLimit[];
}

export interface Feature {
  id: string;
  code: string;
  label: string;
  category: string;
  description: string | null;
  allowedRoles: string[];
}

export interface CreatePackInput {
  code: string;
  label: string;
  priceMonthly?: number | null;
  currency?: string;
  featureCodes: string[];
  limits: PackLimit[];
}

export interface CreateFeatureInput {
  code: string;
  label: string;
  category: string;
  description?: string;
  allowedRoles: string[];
}

// ───────────────────────────────────────────────────────────────
// Prototype console d'administration — domaines additionnels
// (données de démonstration ; voir services/mock/admin-proto.ts)
// ───────────────────────────────────────────────────────────────

/** Champs enrichis du tenant pour le registre (prototype). */
export interface SchoolTenantExtra {
  plan?: string | null; // code pack courant
  userCount?: number;
  studentCount?: number;
  createdAt?: string; // dd/mm/yyyy
}

export interface CreateSchoolTenantInput {
  name: string;
  type: string;
  ownership: string;
  region?: string;
  city?: string;
  phone?: string;
  email?: string;
  // Directeur créé dans le même flux (prototype)
  directorFirstName?: string;
  directorLastName?: string;
  directorPhone?: string;
  directorEmail?: string;
}

export interface AdminKpis {
  schoolsActive: number;
  schoolsTotal: number;
  students: number;
  subscriptionsActive: number;
  mrrFcfa: number;
  paymentsPendingFcfa: number;
  paymentsPendingCount: number;
}

export interface SeriesPoint {
  label: string; // "Sept", "Oct"…
  value: number;
}

export interface AdminAlert {
  id: string;
  level: 'info' | 'warning' | 'danger';
  message: string;
  to?: string; // route de l'élément concerné
}

export interface AdminBillingSummary {
  unpaidStudents: number;
  collectedFcfa: number;
  remainingFcfa: number;
}

export interface AdminOverview {
  kpis: AdminKpis;
  billing: AdminBillingSummary;
  revenueSeries: SeriesPoint[];
  enrollmentSeries: SeriesPoint[];
  recentActivity: AuditEvent[];
  alerts: AdminAlert[];
}

export type PlatformUserStatus = 'active' | 'invited' | 'suspended';

export interface PlatformUser {
  id: string;
  name: string;
  email: string;
  role: string; // code rôle
  scope: string; // "Plateforme" ou nom d'école
  status: PlatformUserStatus;
  lastActive: string | null; // dd/mm/yyyy
}

export interface PlatformRole {
  code: string;
  label: string;
  description: string;
  permissions: string[];
  userCount: number;
}

export interface InviteUserInput {
  name: string;
  email: string;
  role: string;
  scope: string;
}

export type SubscriptionRowStatus = 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | 'TRIAL';

export interface SubscriptionRow {
  id: string;
  schoolId: string;
  schoolName: string;
  planCode: string;
  planLabel: string;
  status: SubscriptionRowStatus;
  priceMonthly: number | null;
  startedAt: string; // dd/mm/yyyy
  renewsAt: string | null; // dd/mm/yyyy
}

export type TxStatus = 'reussi' | 'echoue' | 'en_attente';
export type TxType = 'abonnement' | 'commission' | 'module';

export interface Transaction {
  id: string;
  ref: string;
  date: string; // dd/mm/yyyy
  schoolName: string;
  type: TxType;
  method: string; // Wave, Orange Money, Virement…
  amountFcfa: number;
  status: TxStatus;
}

export type InvoiceStatus = 'payee' | 'impayee' | 'en_attente';

export interface Invoice {
  id: string;
  number: string;
  schoolName: string;
  period: string; // "Oct. 2026"
  amountFcfa: number;
  status: InvoiceStatus;
  issuedAt: string; // dd/mm/yyyy
  lines: { label: string; amountFcfa: number }[];
}

export interface AuditEvent {
  id: string;
  at: string; // "28/11/2026 14:32"
  actor: string;
  action: string;
  target: string;
  schoolName: string | null;
  detail: string;
}

export interface PlatformNotification {
  id: string;
  at: string;
  level: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
  read: boolean;
  to?: string;
}

export interface PlatformSettings {
  orgName: string;
  supportEmail: string;
  currency: string;
  commissionRate: number; // % sur transactions
  locale: string;
  pricePerStudent: { lycee: number; college: number; primaire: number };
  gatingMonths: number; // mois d'impayé avant gel de l'élève
  security: { twoFactor: boolean; sessionTimeoutMin: number; passwordMinLength: number };
  integrations: { key: string; label: string; enabled: boolean; detail: string }[];
}

// ── Recouvrement des abonnements élèves SenÉtude (prototype) ─────
export interface SchoolCollection {
  schoolId: string;
  expectedFcfa: number;   // attendu = effectif × tarif/élève/an
  collectedFcfa: number;  // déjà encaissé
  remainingFcfa: number;  // reste à encaisser
  rate: number;           // taux de recouvrement (%)
  paidCount: number;
  unpaidCount: number;
  frozenCount: number;    // élèves gelés (impayé ≥ seuil de mois)
}

export interface UnpaidStudent {
  id: string;
  name: string;
  className: string;
  level: 'lycee' | 'college' | 'primaire';
  dueFcfa: number;
  monthsOverdue: number;
  frozen: boolean;        // true = gel facturation (impayé >= seuil)
  blocked: boolean;       // true = accès portail suspendu par l'admin
  lastAlertAt: string | null;
}

export interface PaidStudent {
  id: string;
  name: string;
  className: string;
  level: 'lycee' | 'college' | 'primaire';
  amountFcfa: number;
  paidAt: string;         // dd/mm/yyyy
  blocked: boolean;       // accès portail suspendu par l'admin
}
