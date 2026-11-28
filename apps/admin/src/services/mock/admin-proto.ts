/**
 * Données de démonstration + implémentations en mémoire des domaines
 * « prototype » de la console d'administration (tableau de bord, utilisateurs,
 * abonnements, facturation, audit, notifications, paramètres).
 *
 * Utilisé à l'identique par la branche mock et la branche api (ces domaines ne
 * sont pas encore servis par un backend). Chaque appel renvoie une promesse
 * avec une petite latence pour un comportement de prototype réaliste.
 */
import type {
  AdminDashboardPort,
  AuditPort,
  BillingPort,
  PlatformNotificationsPort,
  PlatformSettingsPort,
  PlatformUsersPort,
  StudentBillingPort,
  SubscriptionsPort,
} from '@/services/ports';
import type {
  AuditEvent,
  Invoice,
  PlatformNotification,
  PlatformRole,
  PlatformSettings,
  PlatformUser,
  SubscriptionRow,
  Transaction,
  SchoolCollection,
  UnpaidStudent,
  PaidStudent,
} from '@/types/domain';

const d = (ms: number) => new Promise((r) => setTimeout(r, ms));
const fcfa = (n: number) => n;

const SCHOOLS = [
  'Lycée Seydina Limamou Laye',
  'Collège Sacré-Cœur',
  'École primaire Keur Massar',
  'Lycée Blaise Diagne',
  'Groupe scolaire Les Pédagogues',
  'Institut Sainte-Jeanne d’Arc',
];

export interface AdminProtoServices {
  adminDashboard: AdminDashboardPort;
  platformUsers: PlatformUsersPort;
  subscriptions: SubscriptionsPort;
  billing: BillingPort;
  audit: AuditPort;
  platformNotifications: PlatformNotificationsPort;
  platformSettings: PlatformSettingsPort;
  studentBilling: StudentBillingPort;
}

export function createAdminProto(): AdminProtoServices {
  // ── État mutable en mémoire ───────────────────────────────────────
  const auditEvents: AuditEvent[] = [
    { id: 'ev-1', at: '28/11/2026 14:32', actor: 'A. Ndiaye', action: 'Pack assigné', target: 'Collège Sacré-Cœur', schoolName: 'Collège Sacré-Cœur', detail: 'Pack PREMIUM assigné (ancien : STANDARD).' },
    { id: 'ev-2', at: '28/11/2026 11:05', actor: 'A. Ndiaye', action: 'École suspendue', target: 'École primaire Keur Massar', schoolName: 'École primaire Keur Massar', detail: 'Suspension pour impayé d’abonnement.' },
    { id: 'ev-3', at: '27/11/2026 16:48', actor: 'Système', action: 'Paiement reçu', target: 'Lycée Blaise Diagne', schoolName: 'Lycée Blaise Diagne', detail: 'Facture FAC-2026-041 réglée (1 250 000 FCFA, Wave).' },
    { id: 'ev-4', at: '27/11/2026 09:12', actor: 'F. Sow', action: 'Utilisateur invité', target: 'comptable@sacrecoeur.sn', schoolName: 'Collège Sacré-Cœur', detail: 'Invitation envoyée (rôle COMPTABLE).' },
    { id: 'ev-5', at: '26/11/2026 18:20', actor: 'A. Ndiaye', action: 'Fonctionnalité créée', target: 'TRANSPORT_SCOLAIRE', schoolName: null, detail: 'Nouvelle fonctionnalité ajoutée au catalogue.' },
    { id: 'ev-6', at: '26/11/2026 10:00', actor: 'Système', action: 'Échec de paiement', target: 'Institut Sainte-Jeanne d’Arc', schoolName: 'Institut Sainte-Jeanne d’Arc', detail: 'Prélèvement Orange Money refusé (solde insuffisant).' },
  ];

  const users: PlatformUser[] = [
    { id: 'u-1', name: 'Awa Ndiaye', email: 'awa.ndiaye@senetude.com', role: 'SUPER_ADMIN', scope: 'Plateforme', status: 'active', lastActive: '28/11/2026' },
    { id: 'u-2', name: 'Fatou Sow', email: 'fatou.sow@senetude.com', role: 'SUPPORT', scope: 'Plateforme', status: 'active', lastActive: '28/11/2026' },
    { id: 'u-3', name: 'Moussa Ba', email: 'moussa.ba@senetude.com', role: 'BILLING', scope: 'Plateforme', status: 'active', lastActive: '27/11/2026' },
    { id: 'u-4', name: 'Directeur LSLL', email: 'direction@lsll.sn', role: 'DIRECTOR', scope: 'Lycée Seydina Limamou Laye', status: 'active', lastActive: '28/11/2026' },
    { id: 'u-5', name: 'Comptable SC', email: 'comptable@sacrecoeur.sn', role: 'COMPTABLE', scope: 'Collège Sacré-Cœur', status: 'invited', lastActive: null },
    { id: 'u-6', name: 'Ancien support', email: 'ex.support@senetude.com', role: 'SUPPORT', scope: 'Plateforme', status: 'suspended', lastActive: '02/10/2026' },
  ];

  const roles: PlatformRole[] = [
    { code: 'SUPER_ADMIN', label: 'Super administrateur', description: 'Accès total à la plateforme.', userCount: 1, permissions: ['Écoles : tout', 'Abonnements : tout', 'Facturation : tout', 'Utilisateurs : tout', 'Paramètres : tout'] },
    { code: 'SUPPORT', label: 'Support', description: 'Assistance aux écoles, lecture seule sur la facturation.', userCount: 2, permissions: ['Écoles : lecture + déblocage', 'Utilisateurs : lecture', 'Facturation : lecture', 'Audit : lecture'] },
    { code: 'BILLING', label: 'Facturation', description: 'Gestion des abonnements et factures.', userCount: 1, permissions: ['Abonnements : tout', 'Facturation : tout', 'Écoles : lecture'] },
  ];

  const subscriptions: SubscriptionRow[] = [
    { id: 'sub-1', schoolId: 'sch-1', schoolName: SCHOOLS[0]!, planCode: 'STANDARD', planLabel: 'Standard', status: 'ACTIVE', priceMonthly: fcfa(25000), startedAt: '01/09/2026', renewsAt: '01/09/2027' },
    { id: 'sub-2', schoolId: 'sch-2', schoolName: SCHOOLS[1]!, planCode: 'PREMIUM', planLabel: 'Premium', status: 'ACTIVE', priceMonthly: fcfa(60000), startedAt: '01/09/2026', renewsAt: '01/09/2027' },
    { id: 'sub-3', schoolId: 'sch-3', schoolName: SCHOOLS[2]!, planCode: 'ESSENTIEL', planLabel: 'Essentiel', status: 'SUSPENDED', priceMonthly: fcfa(0), startedAt: '01/09/2026', renewsAt: null },
    { id: 'sub-4', schoolId: 'sch-4', schoolName: SCHOOLS[3]!, planCode: 'PREMIUM', planLabel: 'Premium', status: 'ACTIVE', priceMonthly: fcfa(60000), startedAt: '15/09/2026', renewsAt: '15/09/2027' },
    { id: 'sub-5', schoolId: 'sch-5', schoolName: SCHOOLS[4]!, planCode: 'STANDARD', planLabel: 'Standard', status: 'TRIAL', priceMonthly: fcfa(25000), startedAt: '20/11/2026', renewsAt: '20/12/2026' },
    { id: 'sub-6', schoolId: 'sch-6', schoolName: SCHOOLS[5]!, planCode: 'STANDARD', planLabel: 'Standard', status: 'CANCELLED', priceMonthly: fcfa(25000), startedAt: '01/09/2025', renewsAt: null },
  ];

  const transactions: Transaction[] = [
    { id: 't-1', ref: 'TX-2026-1180', date: '28/11/2026', schoolName: SCHOOLS[3]!, type: 'abonnement', method: 'Wave', amountFcfa: 1250000, status: 'reussi' },
    { id: 't-2', ref: 'TX-2026-1179', date: '28/11/2026', schoolName: SCHOOLS[1]!, type: 'commission', method: 'SenÉtude Pay', amountFcfa: 48500, status: 'reussi' },
    { id: 't-3', ref: 'TX-2026-1178', date: '27/11/2026', schoolName: SCHOOLS[5]!, type: 'abonnement', method: 'Orange Money', amountFcfa: 300000, status: 'echoue' },
    { id: 't-4', ref: 'TX-2026-1177', date: '27/11/2026', schoolName: SCHOOLS[0]!, type: 'module', method: 'Virement', amountFcfa: 150000, status: 'en_attente' },
    { id: 't-5', ref: 'TX-2026-1176', date: '26/11/2026', schoolName: SCHOOLS[4]!, type: 'commission', method: 'SenÉtude Pay', amountFcfa: 22000, status: 'reussi' },
    { id: 't-6', ref: 'TX-2026-1175', date: '25/11/2026', schoolName: SCHOOLS[1]!, type: 'abonnement', method: 'Wave', amountFcfa: 720000, status: 'reussi' },
  ];

  const invoices: Invoice[] = [
    { id: 'in-1', number: 'FAC-2026-041', schoolName: SCHOOLS[3]!, period: 'Nov. 2026', amountFcfa: 1250000, status: 'payee', issuedAt: '01/11/2026', lines: [{ label: 'Abonnement élèves (lycée) × 420', amountFcfa: 1250000 }] },
    { id: 'in-2', number: 'FAC-2026-042', schoolName: SCHOOLS[1]!, period: 'Nov. 2026', amountFcfa: 980000, status: 'payee', issuedAt: '01/11/2026', lines: [{ label: 'Abonnement élèves (collège) × 180', amountFcfa: 900000 }, { label: 'Module Premium', amountFcfa: 60000 }, { label: 'Module SMS parents', amountFcfa: 20000 }] },
    { id: 'in-3', number: 'FAC-2026-043', schoolName: SCHOOLS[5]!, period: 'Nov. 2026', amountFcfa: 300000, status: 'impayee', issuedAt: '01/11/2026', lines: [{ label: 'Abonnement élèves (lycée) × 100', amountFcfa: 300000 }] },
    { id: 'in-4', number: 'FAC-2026-044', schoolName: SCHOOLS[0]!, period: 'Nov. 2026', amountFcfa: 150000, status: 'en_attente', issuedAt: '15/11/2026', lines: [{ label: 'Module Bibliothèque', amountFcfa: 90000 }, { label: 'Module Transport', amountFcfa: 60000 }] },
  ];

  let notifications: PlatformNotification[] = [
    { id: 'n-1', at: '28/11/2026 11:05', level: 'warning', title: 'École suspendue pour impayé', message: 'École primaire Keur Massar — abonnement impayé depuis 6 mois.', read: false, to: '/ecoles/sch-3' },
    { id: 'n-2', at: '27/11/2026 09:00', level: 'danger', title: 'Échec de paiement', message: 'Institut Sainte-Jeanne d’Arc — prélèvement Orange Money refusé.', read: false, to: '/paiements' },
    { id: 'n-3', at: '26/11/2026 08:30', level: 'info', title: 'Nouvelle école en essai', message: 'Groupe scolaire Les Pédagogues a démarré une période d’essai (Standard).', read: true, to: '/abonnements' },
    { id: 'n-4', at: '25/11/2026 19:10', level: 'warning', title: 'Quota SMS bientôt atteint', message: 'Collège Sacré-Cœur a consommé 92 % de son quota SMS mensuel.', read: true },
  ];

  let settings: PlatformSettings = {
    orgName: 'SenÉtude',
    supportEmail: 'support@senetude.com',
    currency: 'XOF',
    commissionRate: 2,
    locale: 'fr-SN',
    pricePerStudent: { lycee: 7000, college: 5000, primaire: 3000 },
    gatingMonths: 6,
    security: { twoFactor: true, sessionTimeoutMin: 30, passwordMinLength: 8 },
    integrations: [
      { key: 'wave', label: 'Wave', enabled: true, detail: 'Encaissement mobile money' },
      { key: 'orange_money', label: 'Orange Money', enabled: true, detail: 'Encaissement mobile money' },
      { key: 'keycloak', label: 'Keycloak', enabled: true, detail: 'Authentification & comptes' },
      { key: 'sms', label: 'Passerelle SMS', enabled: false, detail: 'Notifications SMS aux parents' },
    ],
  };

  // ── Recouvrement des abonnements élèves SenÉtude ──────────────────
  const PRICE: Record<'lycee' | 'college' | 'primaire', number> = { lycee: 7000, college: 5000, primaire: 3000 };
  const GATING_MONTHS = 6;
  interface SchoolBill { level: 'lycee' | 'college' | 'primaire'; students: number; unpaid: { id: string; name: string; className: string; monthsOverdue: number }[] }
  const billing: Record<string, SchoolBill> = {
    'sch-1': { level: 'lycee', students: 420, unpaid: [
      { id: 'e-101', name: 'Awa Diallo', className: 'Terminale S2', monthsOverdue: 7 },
      { id: 'e-102', name: 'Mamadou Ndiaye', className: '1ère L', monthsOverdue: 3 },
      { id: 'e-103', name: 'Khadija Fall', className: '2nde A', monthsOverdue: 2 },
    ] },
    'sch-2': { level: 'college', students: 180, unpaid: [
      { id: 'e-201', name: 'Ousmane Sarr', className: '3ème B', monthsOverdue: 8 },
      { id: 'e-202', name: 'Aïssatou Ba', className: '5ème A', monthsOverdue: 4 },
    ] },
    'sch-3': { level: 'primaire', students: 310, unpaid: [
      { id: 'e-301', name: 'Ibrahima Gueye', className: 'CM2', monthsOverdue: 9 },
      { id: 'e-302', name: 'Fatou Sow', className: 'CM1', monthsOverdue: 6 },
      { id: 'e-303', name: 'Cheikh Diop', className: 'CE2', monthsOverdue: 6 },
      { id: 'e-304', name: 'Mariama Kane', className: 'CE1', monthsOverdue: 2 },
      { id: 'e-305', name: 'Pape Mbaye', className: 'CP', monthsOverdue: 1 },
    ] },
    'sch-4': { level: 'lycee', students: 510, unpaid: [
      { id: 'e-401', name: 'Seynabou Thiam', className: 'Terminale L', monthsOverdue: 7 },
      { id: 'e-402', name: 'Modou Faye', className: '1ère S1', monthsOverdue: 5 },
      { id: 'e-403', name: 'Ramatoulaye Cissé', className: '2nde B', monthsOverdue: 3 },
      { id: 'e-404', name: 'Abdou Camara', className: '2nde A', monthsOverdue: 1 },
    ] },
    'sch-5': { level: 'college', students: 240, unpaid: [
      { id: 'e-501', name: 'Ndeye Seck', className: '4ème A', monthsOverdue: 2 },
    ] },
    'sch-6': { level: 'lycee', students: 100, unpaid: [
      { id: 'e-601', name: 'Alioune Badara', className: 'Terminale S1', monthsOverdue: 8 },
      { id: 'e-602', name: 'Bineta Diouf', className: '1ère S2', monthsOverdue: 6 },
    ] },
  };
  const alertedAt: Record<string, string> = {};
  const nowStr = () => new Date().toLocaleDateString('fr-FR');
  const blocked = new Set<string>();
  const FIRST = ['Awa', 'Mamadou', 'Khadija', 'Ousmane', 'Aïssatou', 'Ibrahima', 'Fatou', 'Cheikh', 'Mariama', 'Pape', 'Seynabou', 'Modou', 'Ramatoulaye', 'Abdou', 'Ndeye', 'Alioune', 'Bineta', 'Coumba', 'Lamine', 'Adama'];
  const LAST = ['Diop', 'Ndiaye', 'Fall', 'Sarr', 'Ba', 'Gueye', 'Sow', 'Diallo', 'Kane', 'Mbaye', 'Thiam', 'Faye', 'Cissé', 'Camara', 'Seck', 'Diouf', 'Niang', 'Touré', 'Sy', 'Wade'];
  const CLASSES: Record<'lycee' | 'college' | 'primaire', string[]> = {
    lycee: ['2nde A', '2nde B', '1ère S1', '1ère S2', '1ère L', 'Terminale S2', 'Terminale L'],
    college: ['6ème A', '5ème A', '4ème A', '4ème B', '3ème A', '3ème B'],
    primaire: ['CI', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'],
  };
  // Échantillon d'élèves à jour par école (prototype), construit une fois et mis en cache.
  const paidCache: Record<string, { id: string; name: string; className: string }[]> = {};
  function paidOf(schoolId: string): { id: string; name: string; className: string }[] {
    if (paidCache[schoolId]) return paidCache[schoolId]!;
    const b = billing[schoolId];
    const level = b?.level ?? 'lycee';
    const classes = CLASSES[level];
    const n = Math.min(10, Math.max(0, (b?.students ?? 0) - (b?.unpaid.length ?? 0)));
    const list = Array.from({ length: n }, (_, i) => ({
      id: `${schoolId}-p${i + 1}`,
      name: `${FIRST[(i * 3) % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`,
      className: classes[i % classes.length]!,
    }));
    paidCache[schoolId] = list;
    return list;
  }

  return {
    adminDashboard: {
      async getOverview() {
        await d(300);
        const unpaidStudents = Object.values(billing).reduce((s, b) => s + b.unpaid.length, 0);
        const remainingFcfa = Object.values(billing).reduce((s, b) => s + b.unpaid.length * PRICE[b.level], 0);
        const collectedFcfa = Object.values(billing).reduce((s, b) => s + Math.max(0, b.students - b.unpaid.length) * PRICE[b.level], 0);
        return {
          kpis: {
            schoolsActive: 5,
            schoolsTotal: 6,
            students: 1420,
            subscriptionsActive: 4,
            mrrFcfa: 170000,
            paymentsPendingFcfa: 450000,
            paymentsPendingCount: 2,
          },
          billing: { unpaidStudents, collectedFcfa, remainingFcfa },
          revenueSeries: [
            { label: 'Juin', value: 120000 }, { label: 'Juil', value: 90000 }, { label: 'Août', value: 110000 },
            { label: 'Sept', value: 210000 }, { label: 'Oct', value: 240000 }, { label: 'Nov', value: 170000 },
          ],
          enrollmentSeries: [
            { label: 'Juin', value: 60 }, { label: 'Juil', value: 30 }, { label: 'Août', value: 180 },
            { label: 'Sept', value: 620 }, { label: 'Oct', value: 340 }, { label: 'Nov', value: 190 },
          ],
          recentActivity: auditEvents.slice(0, 5),
          alerts: [
            { id: 'al-1', level: 'danger', message: 'École primaire Keur Massar suspendue — abonnement impayé (6 mois).', to: '/ecoles/sch-3' },
            { id: 'al-2', level: 'warning', message: '2 paiements en attente (450 000 FCFA).', to: '/paiements' },
            { id: 'al-3', level: 'warning', message: 'Quota SMS à 92 % — Collège Sacré-Cœur.', to: '/ecoles/sch-2' },
          ],
        };
      },
    },

    platformUsers: {
      async list() { await d(250); return [...users]; },
      async listRoles() { await d(200); return [...roles]; },
      async invite(input) {
        await d(350);
        const u: PlatformUser = { id: `u-${Date.now()}`, name: input.name, email: input.email, role: input.role, scope: input.scope, status: 'invited', lastActive: null };
        users.unshift(u);
        return u;
      },
      async setStatus(userId, status) {
        await d(250);
        const u = users.find((x) => x.id === userId);
        if (!u) throw new Error('Utilisateur introuvable');
        u.status = status;
        return { ...u };
      },
      async update(userId, patch) {
        await d(300);
        const u = users.find((x) => x.id === userId);
        if (!u) throw new Error('Utilisateur introuvable');
        if (patch.name !== undefined) u.name = patch.name;
        if (patch.email !== undefined) u.email = patch.email;
        if (patch.role !== undefined) u.role = patch.role;
        if (patch.scope !== undefined) u.scope = patch.scope;
        return { ...u };
      },
      async resetPassword(_userId) {
        await d(300);
      },
      async remove(userId) {
        await d(300);
        const i = users.findIndex((x) => x.id === userId);
        if (i >= 0) users.splice(i, 1);
      },
    },

    subscriptions: {
      async listAll() { await d(280); return [...subscriptions]; },
      async changePlan(id, planCode) {
        await d(300);
        const s = subscriptions.find((x) => x.id === id);
        if (!s) throw new Error('Abonnement introuvable');
        s.planCode = planCode;
        s.planLabel = planCode.charAt(0) + planCode.slice(1).toLowerCase();
        s.status = 'ACTIVE';
        return { ...s };
      },
      async renew(id) {
        await d(300);
        const s = subscriptions.find((x) => x.id === id);
        if (!s) throw new Error('Abonnement introuvable');
        s.status = 'ACTIVE';
        s.renewsAt = '01/09/2027';
        return { ...s };
      },
      async cancel(id) {
        await d(300);
        const s = subscriptions.find((x) => x.id === id);
        if (!s) throw new Error('Abonnement introuvable');
        s.status = 'CANCELLED';
        s.renewsAt = null;
        return { ...s };
      },
    },

    billing: {
      async listTransactions() { await d(280); return [...transactions]; },
      async listInvoices() { await d(280); return [...invoices]; },
    },

    audit: {
      async listEvents() { await d(250); return [...auditEvents]; },
    },

    platformNotifications: {
      async list() { await d(200); return [...notifications]; },
      async markRead(id) { await d(120); notifications = notifications.map((n) => (n.id === id ? { ...n, read: true } : n)); },
      async markAllRead() { await d(150); notifications = notifications.map((n) => ({ ...n, read: true })); },
    },

    platformSettings: {
      async get() { await d(200); return { ...settings }; },
      async update(patch) { await d(300); settings = { ...settings, ...patch }; return { ...settings }; },
    },

    studentBilling: {
      async getSchoolCollection(schoolId): Promise<SchoolCollection> {
        await d(250);
        const b = billing[schoolId];
        const level = b?.level ?? 'lycee';
        const students = b?.students ?? 0;
        const price = PRICE[level];
        const unpaid = b?.unpaid ?? [];
        const expectedFcfa = students * price;
        const remainingFcfa = unpaid.length * price;
        const collectedFcfa = Math.max(0, expectedFcfa - remainingFcfa);
        const rate = expectedFcfa > 0 ? Math.round((collectedFcfa / expectedFcfa) * 1000) / 10 : 100;
        return {
          schoolId,
          expectedFcfa,
          collectedFcfa,
          remainingFcfa,
          rate,
          paidCount: Math.max(0, students - unpaid.length),
          unpaidCount: unpaid.length,
          frozenCount: unpaid.filter((u) => u.monthsOverdue >= GATING_MONTHS).length,
        };
      },
      async listUnpaid(schoolId): Promise<UnpaidStudent[]> {
        await d(250);
        const b = billing[schoolId];
        if (!b) return [];
        const price = PRICE[b.level];
        return b.unpaid.map((u) => ({
          id: u.id,
          name: u.name,
          className: u.className,
          level: b.level,
          dueFcfa: price,
          monthsOverdue: u.monthsOverdue,
          frozen: u.monthsOverdue >= GATING_MONTHS,
          blocked: blocked.has(u.id),
          lastAlertAt: alertedAt[u.id] ?? null,
        }));
      },
      async sendAlert(_schoolId, studentIds): Promise<number> {
        await d(350);
        for (const id of studentIds) alertedAt[id] = nowStr();
        return studentIds.length;
      },
      async listPaid(schoolId): Promise<PaidStudent[]> {
        await d(250);
        const b = billing[schoolId];
        if (!b) return [];
        const price = PRICE[b.level];
        return paidOf(schoolId).map((s) => ({
          id: s.id,
          name: s.name,
          className: s.className,
          level: b.level,
          amountFcfa: price,
          paidAt: '05/10/2026',
          blocked: blocked.has(s.id),
        }));
      },
      async setStudentAccess(studentId, isBlocked): Promise<void> {
        await d(250);
        if (isBlocked) blocked.add(studentId);
        else blocked.delete(studentId);
      },
    },
  };
}
