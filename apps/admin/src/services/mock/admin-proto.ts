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

  return {
    adminDashboard: {
      async getOverview() {
        await d(300);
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
  };
}
