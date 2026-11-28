import type {
  Borrower,
  BorrowerType,
  Copy,
  LibraryPolicy,
  LibraryStats,
  Loan,
  Reservation,
  School,
  TeacherProfile,
  SchoolTenant,
  Subscription,
  Pack,
  Feature,
  CreatePackInput,
  CreateFeatureInput,
  CreateSchoolTenantInput,
  AdminOverview,
  PlatformUser,
  PlatformRole,
  InviteUserInput,
  SubscriptionRow,
  Transaction,
  Invoice,
  AuditEvent,
  PlatformNotification,
  PlatformSettings,
  SchoolCollection,
  UnpaidStudent,
  PaidStudent,
  Work,
  WorkType,
} from '@/types/domain';

export interface AuthPort {
  login(identifier: string, password: string, loginByPhone: boolean): Promise<TeacherProfile>;
  logout(): Promise<void>;
  changePassword(newPassword: string): Promise<void>;
  updateMyPhoto(file: File): Promise<TeacherProfile>;
}

/** Lecture seule — pour le branding de l'établissement. */
export interface SchoolPort {
  getSchool(): Promise<School>;
}

export type LoanFilter = 'en_cours' | 'retard' | 'tous';

export interface LibraryPort {
  getStats(): Promise<LibraryStats>;

  // ── Catalogue ──
  listWorks(search?: string): Promise<Work[]>;
  getWork(id: string): Promise<Work>;
  createWork(input: {
    titre: string;
    auteur: string;
    isbn?: string;
    type: WorkType;
    categorie: string;
    annee?: number;
    copies: number;
  }): Promise<Work>;
  updateWork(id: string, patch: Partial<Pick<Work, 'titre' | 'auteur' | 'isbn' | 'type' | 'categorie' | 'annee'>>): Promise<Work>;
  archiveWork(id: string): Promise<void>;
  listCopies(workId: string): Promise<Copy[]>;
  addCopies(workId: string, count: number): Promise<Copy[]>;

  // ── Emprunts ──
  listLoans(filter: LoanFilter): Promise<Loan[]>;
  lend(input: { barcode: string; emprunteurNom: string; emprunteurType: BorrowerType }): Promise<Loan>;
  returnLoan(loanId: string): Promise<Loan>;
  renewLoan(loanId: string): Promise<Loan>;
  declareLost(loanId: string): Promise<Loan>;
  sendReminder(loanId: string): Promise<void>;

  // ── Adhérents ──
  listBorrowers(search?: string): Promise<Borrower[]>;
  borrowerHistory(borrowerId: string): Promise<Loan[]>;

  // ── Réservations ──
  listReservations(): Promise<Reservation[]>;
  cancelReservation(id: string): Promise<void>;

  // ── Politique de prêt ──
  getPolicy(): Promise<LibraryPolicy>;
  updatePolicy(patch: Partial<LibraryPolicy>): Promise<LibraryPolicy>;
}

export interface AdminSchoolsPort {
  /** Registre des écoles de la plateforme — `GET /api/v1/schools` (SUPER_ADMIN). */
  list(): Promise<SchoolTenant[]>;
  /** Abonnement actif d'une école (null si aucun) — `GET /admin/schools/{id}/subscription`. */
  getSubscription(schoolId: string): Promise<Subscription | null>;
  /** Assigne un pack à une école — `PUT /admin/schools/{id}/subscription`. */
  assignPack(schoolId: string, packCode: string): Promise<Subscription>;
  /** Crée une école (prototype). */
  create(input: CreateSchoolTenantInput): Promise<SchoolTenant>;
  /** Met à jour les infos d'une école (prototype). */
  update(schoolId: string, patch: Partial<CreateSchoolTenantInput>): Promise<SchoolTenant>;
  /** Suspend / réactive une école (prototype). */
  setActive(schoolId: string, active: boolean): Promise<SchoolTenant>;
}

export interface CatalogPort {
  listPacks(): Promise<Pack[]>;
  getPack(code: string): Promise<Pack>;
  createPack(input: CreatePackInput): Promise<Pack>;
  updatePackFeatures(code: string, featureCodes: string[]): Promise<Pack>;
  listFeatures(): Promise<Feature[]>;
  createFeature(input: CreateFeatureInput): Promise<Feature>;
}

export interface AdminDashboardPort {
  getOverview(): Promise<AdminOverview>;
}

export interface PlatformUsersPort {
  list(): Promise<PlatformUser[]>;
  listRoles(): Promise<PlatformRole[]>;
  invite(input: InviteUserInput): Promise<PlatformUser>;
  setStatus(userId: string, status: PlatformUser['status']): Promise<PlatformUser>;
  update(userId: string, patch: Partial<Pick<PlatformUser, 'name' | 'email' | 'role' | 'scope'>>): Promise<PlatformUser>;
  resetPassword(userId: string): Promise<void>;
  remove(userId: string): Promise<void>;
}

export interface SubscriptionsPort {
  listAll(): Promise<SubscriptionRow[]>;
  changePlan(subscriptionId: string, planCode: string): Promise<SubscriptionRow>;
  renew(subscriptionId: string): Promise<SubscriptionRow>;
  cancel(subscriptionId: string): Promise<SubscriptionRow>;
}

export interface BillingPort {
  listTransactions(): Promise<Transaction[]>;
  listInvoices(): Promise<Invoice[]>;
}

export interface AuditPort {
  listEvents(): Promise<AuditEvent[]>;
}

export interface PlatformNotificationsPort {
  list(): Promise<PlatformNotification[]>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
}

export interface PlatformSettingsPort {
  get(): Promise<PlatformSettings>;
  update(patch: Partial<PlatformSettings>): Promise<PlatformSettings>;
}

export interface StudentBillingPort {
  /** Recouvrement des abonnements élèves d'une école. */
  getSchoolCollection(schoolId: string): Promise<SchoolCollection>;
  /** Liste des élèves non à jour de leur abonnement SenÉtude. */
  listUnpaid(schoolId: string): Promise<UnpaidStudent[]>;
  /** Lance une alerte/relance aux élèves (parents) indiqués ; renvoie le nombre envoyé. */
  sendAlert(schoolId: string, studentIds: string[]): Promise<number>;
  /** Élèves à jour de leur abonnement SenÉtude. */
  listPaid(schoolId: string): Promise<PaidStudent[]>;
  /** Suspend / rétablit l'accès au portail d'un élève (depuis l'admin). */
  setStudentAccess(studentId: string, blocked: boolean): Promise<void>;
}

export interface Services {
  auth: AuthPort;
  schools: AdminSchoolsPort;
  catalog: CatalogPort;
  adminDashboard: AdminDashboardPort;
  platformUsers: PlatformUsersPort;
  subscriptions: SubscriptionsPort;
  billing: BillingPort;
  audit: AuditPort;
  platformNotifications: PlatformNotificationsPort;
  platformSettings: PlatformSettingsPort;
  studentBilling: StudentBillingPort;
  school: SchoolPort;
  library: LibraryPort;
}
