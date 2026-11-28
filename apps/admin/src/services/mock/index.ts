import { AppError } from '@/services/errors';
import type { LibraryPort, Services } from '@/services/ports';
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
  Work,
  WorkType,
} from '@/types/domain';

const LATENCY_MS = 260;

function respond<T>(value: T, latency = LATENCY_MS): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(structuredClone(value)), latency);
  });
}

function notFound(what: string): never {
  throw new AppError('notFound', `${what} introuvable.`, 404);
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isOverdue(loan: Loan): boolean {
  return loan.statut === 'en_cours' && loan.dateRetourPrevue < todayISO();
}

/** Recalcule le statut « en retard » à la volée (dérivé de la date prévue). */
function withComputedStatus(loan: Loan): Loan {
  if (isOverdue(loan)) return { ...loan, statut: 'en_retard' };
  return loan;
}

const SCHOOL: School = {
  id: 'school-1',
  name: 'Lycée Kocc Barma',
  type: 'LYCEE',
  region: 'Saint-Louis',
  adresse: 'Saint-Louis, Sénégal',
  telephone: '+221 33 961 00 00',
  logoUrl: null,
  primaryColor: '#1f7a5a',
  secondaryColor: '#0f4c3a',
  devise: 'XOF',
};

const PROFILE: TeacherProfile = {
  id: 'lib-1',
  prenom: 'Fatou',
  nom: 'Ba',
  role: 'LIBRARIAN',
  email: 'fatou.ba@lycee-koccbarma.sn',
  tel: '+221 77 000 00 12',
  photoUrl: null,
};

function createInitialState() {
  const works: Work[] = [
    { id: 'w1', titre: "L'Aventure ambiguë", auteur: 'Cheikh Hamidou Kane', isbn: '9782264036513', type: 'livre', categorie: 'Littérature', annee: 1961, totalCopies: 5, availableCopies: 3, coverUrl: null },
    { id: 'w2', titre: 'Mathématiques Terminale S', auteur: 'Collection Excellence', isbn: '9782091234567', type: 'manuel', categorie: 'Mathématiques', annee: 2022, totalCopies: 12, availableCopies: 7, coverUrl: null },
    { id: 'w3', titre: 'Une si longue lettre', auteur: 'Mariama Bâ', isbn: '9782708705043', type: 'livre', categorie: 'Littérature', annee: 1979, totalCopies: 6, availableCopies: 6, coverUrl: null },
    { id: 'w4', titre: 'Physique-Chimie 1ère S', auteur: 'Hachette Éducation', isbn: '9782011355423', type: 'manuel', categorie: 'Sciences', annee: 2021, totalCopies: 10, availableCopies: 4, coverUrl: null },
    { id: 'w5', titre: "Impact du numérique sur l'enseignement au Sénégal", auteur: 'A. Diop', isbn: null, type: 'memoire', categorie: 'Éducation', annee: 2023, totalCopies: 2, availableCopies: 1, coverUrl: null },
  ];

  const [TITRE_AVENTURE, TITRE_MATHS, TITRE_LETTRE, TITRE_PHYSIQUE] = [
    works[0]!.titre,
    works[1]!.titre,
    works[2]!.titre,
    works[3]!.titre,
  ];

  const copies: Copy[] = [];
  for (const w of works) {
    for (let i = 1; i <= w.totalCopies; i++) {
      copies.push({ id: `${w.id}-c${i}`, workId: w.id, barcode: `${w.id.toUpperCase()}-${String(i).padStart(3, '0')}`, etat: 'disponible' });
    }
  }

  const today = todayISO();
  const loans: Loan[] = [
    { id: 'l1', workTitre: TITRE_AVENTURE, copyBarcode: 'W1-001', emprunteurNom: 'Gora Diallo', emprunteurType: 'eleve', dateEmprunt: addDays(today, -5), dateRetourPrevue: addDays(today, 9), dateRetourEffective: null, renouvellements: 0, statut: 'en_cours' },
    { id: 'l2', workTitre: TITRE_MATHS, copyBarcode: 'W2-003', emprunteurNom: 'Awa Ndiaye', emprunteurType: 'enseignant', dateEmprunt: addDays(today, -20), dateRetourPrevue: addDays(today, -6), dateRetourEffective: null, renouvellements: 1, statut: 'en_cours' },
    { id: 'l3', workTitre: TITRE_PHYSIQUE, copyBarcode: 'W4-002', emprunteurNom: 'Modou Sarr', emprunteurType: 'eleve', dateEmprunt: addDays(today, -14), dateRetourPrevue: addDays(today, -2), dateRetourEffective: null, renouvellements: 0, statut: 'en_cours' },
    { id: 'l4', workTitre: TITRE_LETTRE, copyBarcode: 'W3-001', emprunteurNom: 'Bineta Fall', emprunteurType: 'eleve', dateEmprunt: addDays(today, -30), dateRetourPrevue: addDays(today, -16), dateRetourEffective: addDays(today, -15), renouvellements: 0, statut: 'rendu' },
  ];

  const reservations: Reservation[] = [
    { id: 'r1', workTitre: TITRE_MATHS, emprunteurNom: 'Seydou Ba', dateReservation: addDays(today, -1), statut: 'active' },
    { id: 'r2', workTitre: TITRE_PHYSIQUE, emprunteurNom: 'Aissatou Sow', dateReservation: addDays(today, -3), statut: 'active' },
  ];

  const borrowers: Borrower[] = [
    { id: 'b1', nom: 'Gora Diallo', type: 'eleve', empruntsEnCours: 1, totalEmprunts: 7 },
    { id: 'b2', nom: 'Awa Ndiaye', type: 'enseignant', empruntsEnCours: 1, totalEmprunts: 23 },
    { id: 'b3', nom: 'Modou Sarr', type: 'eleve', empruntsEnCours: 1, totalEmprunts: 4 },
    { id: 'b4', nom: 'Bineta Fall', type: 'eleve', empruntsEnCours: 0, totalEmprunts: 11 },
  ];

  const policy: LibraryPolicy = {
    dureeEmpruntJours: 14,
    quotaEleve: 2,
    quotaEnseignant: 5,
    renouvellementsMax: 2,
    penaliteRetardParJour: 100,
  };

  return { works, copies, loans, reservations, borrowers, policy };
}

import { createAdminProto } from '@/services/mock/admin-proto';
import { useAuthStore } from '@/stores/auth.store';

export function createMockServices(): Services {
  const state = createInitialState();

  // ── Console d'administration (SUPER_ADMIN) : état en mémoire ──────
  const adminSchools: import('@/types/domain').SchoolTenant[] = [
    { id: 'sch-1', name: 'Lycée Seydina Limamou Laye', indicatif: 'LSLL-DK', sigle: 'LSLL', region: 'Dakar', type: 'LYCEE', ownership: 'PUBLIC', city: 'Guédiawaye', phone: '33 834 00 00', email: 'contact@lsll.sn', directorId: 'dir-1', logoUrl: null, active: true, plan: 'STANDARD', userCount: 48, studentCount: 420, createdAt: '12/08/2024', unpaidCount: 3 },
    { id: 'sch-2', name: 'Collège Sacré-Cœur', indicatif: 'CSC-DK', sigle: 'CSC', region: 'Dakar', type: 'COLLEGE', ownership: 'PRIVE', city: 'Dakar', phone: '33 889 00 00', email: 'info@sacrecoeur.sn', directorId: 'dir-2', logoUrl: null, active: true, plan: 'PREMIUM', userCount: 22, studentCount: 180, createdAt: '03/09/2023', unpaidCount: 2 },
    { id: 'sch-3', name: 'École primaire Keur Massar', indicatif: 'EPKM-DK', sigle: 'EPKM', region: 'Dakar', type: 'PRIMAIRE', ownership: 'PUBLIC', city: 'Keur Massar', phone: '33 870 00 00', email: null, directorId: null, logoUrl: null, active: false, plan: 'ESSENTIEL', userCount: 9, studentCount: 310, createdAt: '21/09/2025', unpaidCount: 5 },
    { id: 'sch-4', name: 'Lycée Blaise Diagne', indicatif: 'LBD-DK', sigle: 'LBD', region: 'Dakar', type: 'LYCEE', ownership: 'PUBLIC', city: 'Dakar', phone: '33 821 00 00', email: 'contact@lbd.sn', directorId: 'dir-4', logoUrl: null, active: true, plan: 'PREMIUM', userCount: 54, studentCount: 510, createdAt: '15/09/2026', unpaidCount: 4 },
    { id: 'sch-5', name: 'Groupe scolaire Les Pédagogues', indicatif: 'GSP-TH', sigle: 'GSP', region: 'Thiès', type: 'COLLEGE', ownership: 'PRIVE', city: 'Thiès', phone: '33 951 00 00', email: 'contact@pedagogues.sn', directorId: 'dir-5', logoUrl: null, active: true, plan: 'STANDARD', userCount: 31, studentCount: 240, createdAt: '20/11/2026', unpaidCount: 1 },
    { id: 'sch-6', name: 'Institut Sainte-Jeanne d’Arc', indicatif: 'ISJA-DK', sigle: 'ISJA', region: 'Dakar', type: 'LYCEE', ownership: 'PRIVE', city: 'Dakar', phone: '33 823 00 00', email: 'contact@isja.sn', directorId: 'dir-6', logoUrl: null, active: true, plan: 'STANDARD', userCount: 40, studentCount: 100, createdAt: '01/09/2022', unpaidCount: 2 },
  ]
  const adminFeatures: import('@/types/domain').Feature[] = [
    { id: 'ft-1', code: 'MESSAGERIE_INTERNE', label: 'Messagerie interne', category: 'COMMUNICATION', description: 'Messagerie entre personnels, parents et élèves.', allowedRoles: ['DIRECTOR', 'TEACHER', 'PARENT'] },
    { id: 'ft-2', code: 'PAIEMENT_MOBILE', label: 'Paiement mobile (Wave/OM)', category: 'FINANCE', description: 'Encaissement de la scolarité via SenÉtude Pay.', allowedRoles: ['DIRECTOR', 'COMPTABLE', 'PARENT'] },
    { id: 'ft-3', code: 'BULLETIN_PDF', label: 'Bulletins PDF signés', category: 'PEDAGOGIE', description: 'Génération et signature des bulletins.', allowedRoles: ['DIRECTOR', 'CENSEUR'] },
  ];
  const adminPacks: import('@/types/domain').Pack[] = [
    { id: 'pk-1', code: 'ESSENTIEL', label: 'Essentiel', priceMonthly: 0, currency: 'XOF', active: true, featureCodes: ['BULLETIN_PDF'], limits: [{ limitType: 'CHAT', maxPerMonth: 200, overagePolicy: 'BLOCK' }, { limitType: 'SMS', maxPerMonth: 0, overagePolicy: 'BLOCK' }] },
    { id: 'pk-2', code: 'STANDARD', label: 'Standard', priceMonthly: 25000, currency: 'XOF', active: true, featureCodes: ['BULLETIN_PDF', 'MESSAGERIE_INTERNE'], limits: [{ limitType: 'CHAT', maxPerMonth: 2000, overagePolicy: 'ALLOW' }, { limitType: 'SMS', maxPerMonth: 200, overagePolicy: 'BILL_EXTRA' }] },
    { id: 'pk-3', code: 'PREMIUM', label: 'Premium', priceMonthly: 60000, currency: 'XOF', active: true, featureCodes: ['BULLETIN_PDF', 'MESSAGERIE_INTERNE', 'PAIEMENT_MOBILE'], limits: [{ limitType: 'CHAT', maxPerMonth: null, overagePolicy: 'ALLOW' }, { limitType: 'SMS', maxPerMonth: 1000, overagePolicy: 'BILL_EXTRA' }] },
  ];
  const adminSubs = new Map<string, import('@/types/domain').Subscription>([
    ['sch-1', { schoolId: 'sch-1', packCode: 'STANDARD', status: 'ACTIVE', startedAt: '2026-09-01T00:00:00', endedAt: null, limitOverrides: {} }],
    ['sch-2', { schoolId: 'sch-2', packCode: 'PREMIUM', status: 'ACTIVE', startedAt: '2026-09-01T00:00:00', endedAt: null, limitOverrides: {} }],
  ]);


  const library: LibraryPort = {
    async getStats(): Promise<LibraryStats> {
      const loans = state.loans.map(withComputedStatus);
      return respond({
        totalWorks: state.works.length,
        totalCopies: state.copies.length,
        loansActive: loans.filter((l) => l.statut === 'en_cours' || l.statut === 'en_retard').length,
        loansOverdue: loans.filter((l) => l.statut === 'en_retard').length,
        reservationsActive: state.reservations.filter((r) => r.statut === 'active').length,
        membersActive: state.borrowers.filter((b) => b.empruntsEnCours > 0).length,
      });
    },

    async listWorks(search?: string): Promise<Work[]> {
      const q = search?.trim().toLowerCase();
      const rows = q
        ? state.works.filter((w) => `${w.titre} ${w.auteur} ${w.categorie}`.toLowerCase().includes(q))
        : state.works;
      return respond(rows);
    },
    async getWork(id): Promise<Work> {
      const w = state.works.find((x) => x.id === id);
      if (!w) notFound('Œuvre');
      return respond(w);
    },
    async createWork(input): Promise<Work> {
      const id = `w${Date.now()}`;
      const w: Work = {
        id,
        titre: input.titre,
        auteur: input.auteur,
        isbn: input.isbn || null,
        type: input.type,
        categorie: input.categorie,
        annee: input.annee ?? null,
        totalCopies: input.copies,
        availableCopies: input.copies,
        coverUrl: null,
      };
      state.works.unshift(w);
      for (let i = 1; i <= input.copies; i++) {
        state.copies.push({ id: `${id}-c${i}`, workId: id, barcode: `${id.toUpperCase()}-${String(i).padStart(3, '0')}`, etat: 'disponible' });
      }
      return respond(w, 320);
    },
    async updateWork(id, patch): Promise<Work> {
      const w = state.works.find((x) => x.id === id);
      if (!w) notFound('Œuvre');
      Object.assign(w, patch);
      return respond(w);
    },
    async archiveWork(id): Promise<void> {
      state.works = state.works.filter((w) => w.id !== id);
      state.copies = state.copies.filter((c) => c.workId !== id);
      await respond(undefined, 280);
    },
    async listCopies(workId): Promise<Copy[]> {
      return respond(state.copies.filter((c) => c.workId === workId));
    },
    async addCopies(workId, count): Promise<Copy[]> {
      const w = state.works.find((x) => x.id === workId);
      if (!w) notFound('Œuvre');
      const existing = state.copies.filter((c) => c.workId === workId).length;
      const added: Copy[] = [];
      for (let i = 1; i <= count; i++) {
        const n = existing + i;
        const c: Copy = { id: `${workId}-c${n}`, workId, barcode: `${workId.toUpperCase()}-${String(n).padStart(3, '0')}`, etat: 'disponible' };
        state.copies.push(c);
        added.push(c);
      }
      w.totalCopies += count;
      w.availableCopies += count;
      return respond(added, 300);
    },

    async listLoans(filter): Promise<Loan[]> {
      let rows = state.loans.map(withComputedStatus);
      if (filter === 'en_cours') rows = rows.filter((l) => l.statut === 'en_cours' || l.statut === 'en_retard');
      else if (filter === 'retard') rows = rows.filter((l) => l.statut === 'en_retard');
      return respond(rows);
    },
    async lend(input): Promise<Loan> {
      const copy = state.copies.find((c) => c.barcode === input.barcode);
      if (!copy) notFound('Exemplaire (code-barres)');
      if (copy.etat !== 'disponible') {
        throw new AppError('validation', `L'exemplaire ${input.barcode} n'est pas disponible (${copy.etat}).`, 409);
      }
      const work = state.works.find((w) => w.id === copy.workId);
      if (!work) notFound('Œuvre');
      copy.etat = 'emprunte';
      work.availableCopies = Math.max(0, work.availableCopies - 1);
      const today = todayISO();
      const loan: Loan = {
        id: `l${Date.now()}`,
        workTitre: work.titre,
        copyBarcode: copy.barcode,
        emprunteurNom: input.emprunteurNom,
        emprunteurType: input.emprunteurType,
        dateEmprunt: today,
        dateRetourPrevue: addDays(today, state.policy.dureeEmpruntJours),
        dateRetourEffective: null,
        renouvellements: 0,
        statut: 'en_cours',
      };
      state.loans.unshift(loan);
      return respond(loan, 320);
    },
    async returnLoan(loanId): Promise<Loan> {
      const loan = state.loans.find((l) => l.id === loanId);
      if (!loan) notFound('Emprunt');
      loan.dateRetourEffective = todayISO();
      loan.statut = 'rendu';
      const copy = state.copies.find((c) => c.barcode === loan.copyBarcode);
      if (copy) copy.etat = 'disponible';
      const work = copy ? state.works.find((w) => w.id === copy.workId) : undefined;
      if (work) work.availableCopies += 1;
      return respond(loan, 300);
    },
    async renewLoan(loanId): Promise<Loan> {
      const loan = state.loans.find((l) => l.id === loanId);
      if (!loan) notFound('Emprunt');
      if (loan.renouvellements >= state.policy.renouvellementsMax) {
        throw new AppError('validation', `Nombre maximal de renouvellements atteint (${state.policy.renouvellementsMax}).`, 409);
      }
      loan.renouvellements += 1;
      loan.dateRetourPrevue = addDays(todayISO(), state.policy.dureeEmpruntJours);
      loan.statut = 'en_cours';
      return respond(loan, 300);
    },
    async declareLost(loanId): Promise<Loan> {
      const loan = state.loans.find((l) => l.id === loanId);
      if (!loan) notFound('Emprunt');
      loan.statut = 'perdu';
      const copy = state.copies.find((c) => c.barcode === loan.copyBarcode);
      if (copy) copy.etat = 'perdu';
      return respond(loan, 300);
    },
    async sendReminder(loanId): Promise<void> {
      const loan = state.loans.find((l) => l.id === loanId);
      if (!loan) notFound('Emprunt');
      await respond(undefined, 250);
    },

    async listBorrowers(search?): Promise<Borrower[]> {
      const q = search?.trim().toLowerCase();
      const rows = q ? state.borrowers.filter((b) => b.nom.toLowerCase().includes(q)) : state.borrowers;
      return respond(rows);
    },
    async borrowerHistory(borrowerId): Promise<Loan[]> {
      const b = state.borrowers.find((x) => x.id === borrowerId);
      if (!b) notFound('Adhérent');
      return respond(state.loans.filter((l) => l.emprunteurNom === b.nom).map(withComputedStatus));
    },

    async listReservations(): Promise<Reservation[]> {
      return respond(state.reservations.filter((r) => r.statut === 'active'));
    },
    async cancelReservation(id): Promise<void> {
      const r = state.reservations.find((x) => x.id === id);
      if (!r) notFound('Réservation');
      r.statut = 'annulee';
      await respond(undefined, 250);
    },

    async getPolicy(): Promise<LibraryPolicy> {
      return respond(state.policy);
    },
    async updatePolicy(patch): Promise<LibraryPolicy> {
      Object.assign(state.policy, patch);
      return respond(state.policy, 300);
    },
  };

  return {
    auth: {
      async login(identifier: string, password: string, _loginByPhone: boolean): Promise<TeacherProfile> {
        if (!identifier.trim() || password.length < 4) {
          throw new AppError('unauthorized', 'Identifiant ou mot de passe incorrect.', 401);
        }
        // Prototype : on pose une session cohérente (le store ne doit pas être
        // « authentifié » avec session=null). Aucun appel réseau réel ne s'ensuit
        // puisque tous les services sont mock.
        useAuthStore.getState().setSession({
          accessToken: 'mock-access-token',
          refreshToken: 'mock-refresh-token',
          expiresIn: 60 * 60 * 24,
          userId: PROFILE.id,
          activeSchoolId: '',
          schoolUserId: '',
          schoolIndicatif: '',
          role: 'SUPER_ADMIN',
          schoolType: 'LYCEE',
          mustChangePassword: false,
        });
        return respond(PROFILE, 360);
      },
      async logout(): Promise<void> {
        await respond(undefined, 80);
      },
      async updateMyPhoto(_file: File): Promise<TeacherProfile> {
        return respond(PROFILE, 200);
      },
      async changePassword(newPassword: string): Promise<void> {
        if (newPassword.length < 4) {
          throw new AppError('validation', 'Le mot de passe doit contenir au moins 4 caractères.', 400);
        }
        await respond(undefined, 200);
      },
    },
    schools: {
      async list() {
        return respond([...adminSchools].sort((a, b) => a.name.localeCompare(b.name, 'fr')));
      },
      async getSubscription(schoolId: string) {
        return respond(adminSubs.get(schoolId) ?? null, 250);
      },
      async assignPack(schoolId: string, packCode: string) {
        const sub: import('@/types/domain').Subscription = {
          schoolId,
          packCode,
          status: 'ACTIVE',
          startedAt: new Date().toISOString(),
          endedAt: null,
          limitOverrides: {},
        };
        adminSubs.set(schoolId, sub);
        return respond(sub, 350);
      },
      async create(input: import('@/types/domain').CreateSchoolTenantInput) {
        const school: import('@/types/domain').SchoolTenant = {
          id: `sch-${Date.now()}`,
          name: input.name,
          indicatif: (input.name.split(/\s+/).map((w) => w[0]).join('').toUpperCase().slice(0, 4)) + '-' + (input.region ?? 'SN').slice(0, 2).toUpperCase(),
          sigle: null,
          region: input.region ?? null,
          type: input.type,
          ownership: input.ownership,
          city: input.city ?? null,
          phone: input.phone ?? null,
          email: input.email ?? null,
          directorId: (input.directorFirstName || input.directorLastName) ? `dir-${Date.now()}` : null,
          logoUrl: null,
          active: true,
          plan: 'ESSENTIEL',
          userCount: 0,
          studentCount: 0,
          createdAt: new Date().toLocaleDateString('fr-FR'),
        };
        adminSchools.unshift(school);
        return respond(school, 400);
      },
      async update(schoolId: string, patch: Partial<import('@/types/domain').CreateSchoolTenantInput>) {
        const s = adminSchools.find((x) => x.id === schoolId);
        if (!s) notFound('École');
        if (patch.name !== undefined) s.name = patch.name;
        if (patch.type !== undefined) s.type = patch.type;
        if (patch.ownership !== undefined) s.ownership = patch.ownership;
        if (patch.region !== undefined) s.region = patch.region;
        if (patch.city !== undefined) s.city = patch.city;
        if (patch.phone !== undefined) s.phone = patch.phone;
        if (patch.email !== undefined) s.email = patch.email;
        return respond({ ...s }, 300);
      },
      async setActive(schoolId: string, active: boolean) {
        const s = adminSchools.find((x) => x.id === schoolId);
        if (!s) notFound('École');
        s.active = active;
        return respond({ ...s }, 300);
      },
    },
    catalog: {
      async listPacks() {
        return respond([...adminPacks].sort((a, b) => a.label.localeCompare(b.label, 'fr')));
      },
      async getPack(code: string) {
        const pack = adminPacks.find((p) => p.code === code);
        if (!pack) notFound('Pack');
        return respond(pack);
      },
      async createPack(input: import('@/types/domain').CreatePackInput) {
        const pack: import('@/types/domain').Pack = {
          id: `pk-${Date.now()}`,
          code: input.code.trim().toUpperCase(),
          label: input.label.trim(),
          priceMonthly: input.priceMonthly ?? null,
          currency: input.currency ?? 'XOF',
          active: true,
          featureCodes: input.featureCodes,
          limits: input.limits,
        };
        adminPacks.unshift(pack);
        return respond(pack, 300);
      },
      async updatePackFeatures(code: string, featureCodes: string[]) {
        const pack = adminPacks.find((p) => p.code === code);
        if (!pack) notFound('Pack');
        pack.featureCodes = featureCodes;
        return respond(pack, 300);
      },
      async listFeatures() {
        return respond([...adminFeatures].sort((a, b) => a.label.localeCompare(b.label, 'fr')));
      },
      async createFeature(input: import('@/types/domain').CreateFeatureInput) {
        const feature: import('@/types/domain').Feature = {
          id: `ft-${Date.now()}`,
          code: input.code.trim().toUpperCase(),
          label: input.label.trim(),
          category: input.category,
          description: input.description ?? null,
          allowedRoles: input.allowedRoles,
        };
        adminFeatures.unshift(feature);
        return respond(feature, 300);
      },
    },
    school: {
      async getSchool(): Promise<School> {
        return respond(SCHOOL);
      },
    },
    library,
    ...createAdminProto(),
  };
}

// réexport pour d'éventuels usages de typage externes
export type { BorrowerType, WorkType };
