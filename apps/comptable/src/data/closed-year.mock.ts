import type { AcademicYear } from '@/types/domain';

/**
 * Données mockées de l'année scolaire précédente (clôturée).
 *
 * Le comptable est câblé sur l'API pour l'année en cours ; la consultation
 * d'une année passée s'appuie sur ce jeu de données local, le temps que le
 * backend expose un rapport financier d'année clôturée. Objectif : voir
 * l'implémentation (bilan, dûs, dépenses, entrées, élèves en défaut).
 */

export interface ClosedYearArrear {
  id: string;
  nom: string;
  classe: string;
  du: number;
  paye: number;
  reste: number;
  statut: 'partiel' | 'impaye';
}

export interface ClosedYearBreakdownItem {
  label: string;
  montant: number;
}

export interface ClosedYearFinance {
  yearId: string;
  yearLabel: string;
  effectif: number;
  /** Scolarité totale facturée sur l'année. */
  totalFacture: number;
  /** Total encaissé (toutes entrées confondues). */
  entrees: number;
  /** Total des sorties. */
  depenses: number;
  /** Reste à recouvrer (scolarité non soldée). */
  dus: number;
  entreesBreakdown: ClosedYearBreakdownItem[];
  depensesBreakdown: ClosedYearBreakdownItem[];
  /** Nombre total d'élèves n'ayant pas soldé leur scolarité. */
  arrearsCount: number;
  arrears: ClosedYearArrear[];
}

/** Années proposées par le sélecteur du comptable. */
export const COMPTA_ACADEMIC_YEARS: AcademicYear[] = [
  { id: 'ay-2627', label: '2026-2027', statut: 'ouverte', dateDebut: '02/09/2026', dateFin: '30/06/2027' },
  { id: 'ay-2526', label: '2025-2026', statut: 'cloturee', dateDebut: '01/09/2025', dateFin: '28/06/2026' },
];

export const CLOSED_YEAR_FINANCE: Record<string, ClosedYearFinance> = {
  'ay-2526': {
    yearId: 'ay-2526',
    yearLabel: '2025-2026',
    effectif: 486,
    totalFacture: 48_600_000,
    entrees: 41_850_000,
    depenses: 33_400_000,
    dus: 6_750_000,
    entreesBreakdown: [
      { label: 'Scolarité', montant: 35_400_000 },
      { label: 'Inscriptions & réinscriptions', montant: 3_850_000 },
      { label: 'Cantine & transport', montant: 1_650_000 },
      { label: 'Tenues & fournitures', montant: 620_000 },
      { label: 'Autres (événements, duplicata)', montant: 330_000 },
    ],
    depensesBreakdown: [
      { label: 'Salaires & charges', montant: 24_200_000 },
      { label: 'Fonctionnement (eau, électricité, loyer)', montant: 5_100_000 },
      { label: 'Matériel & investissement', montant: 2_150_000 },
      { label: 'Entretien & maintenance', montant: 1_180_000 },
      { label: 'Divers', montant: 770_000 },
    ],
    arrearsCount: 14,
    arrears: [
      { id: 'a1', nom: 'Mariama Diallo', classe: '3ᵉ B', du: 300_000, paye: 180_000, reste: 120_000, statut: 'partiel' },
      { id: 'a2', nom: 'Ousmane Sow', classe: 'Tle S1', du: 420_000, paye: 150_000, reste: 270_000, statut: 'partiel' },
      { id: 'a3', nom: 'Fatou Ndiaye', classe: '6ᵉ A', du: 250_000, paye: 0, reste: 250_000, statut: 'impaye' },
      { id: 'a4', nom: 'Cheikh Ba', classe: '4ᵉ C', du: 300_000, paye: 250_000, reste: 50_000, statut: 'partiel' },
      { id: 'a5', nom: 'Awa Fall', classe: '2nde L', du: 360_000, paye: 120_000, reste: 240_000, statut: 'partiel' },
      { id: 'a6', nom: 'Ibrahima Diop', classe: '5ᵉ B', du: 275_000, paye: 90_000, reste: 185_000, statut: 'partiel' },
      { id: 'a7', nom: 'Khady Mbaye', classe: 'Tle L2', du: 420_000, paye: 0, reste: 420_000, statut: 'impaye' },
      { id: 'a8', nom: 'Modou Kane', classe: '3ᵉ A', du: 300_000, paye: 210_000, reste: 90_000, statut: 'partiel' },
      { id: 'a9', nom: 'Sokhna Sarr', classe: '1ère S2', du: 390_000, paye: 130_000, reste: 260_000, statut: 'partiel' },
      { id: 'a10', nom: 'Abdou Gueye', classe: '6ᵉ C', du: 250_000, paye: 0, reste: 250_000, statut: 'impaye' },
    ],
  },
};
