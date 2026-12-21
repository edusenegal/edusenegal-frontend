/**
 * Formatage partagé — devise, dates, initiales.
 *
 * Centralisé ici pour qu'aucun écran n'écrive sa propre règle de formatage :
 * une seule fonction à corriger si l'école change de devise ou de format
 * de date.
 */

/** Montant en francs CFA, séparateurs d'espaces, sans décimales. */
export function fmtXOF(amount: number): string {
  // toLocaleString('fr-FR') sépare les milliers par une espace fine
  // insécable (U+202F) ou une espace insécable ordinaire (U+00A0) selon le
  // moteur JS : on les remplace par un caractère construit à l'exécution
  // (String.fromCharCode), jamais écrit en dur dans le source — ESLint
  // refuse une espace irrégulière littérale, et ce serait de toute façon
  // invisible à la relecture.
  const oddSpaces = new RegExp(`[${String.fromCharCode(0x00a0)}${String.fromCharCode(0x202f)}]`, 'g');
  const grouped = Math.round(amount).toLocaleString('fr-FR').replace(oddSpaces, ' ');
  return `${grouped} FCFA`;
}

/** "2026-11-05" (input type="date") → "05/11/2026" (affichage). */
export function isoToFR(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

/**
 * Timestamp ISO ("2026-12-11T14:32:05") → "11/12/2026 à 14:32".
 *
 * Analyse la chaîne sans `new Date()` : le backend envoie un LocalDateTime sans
 * fuseau (heure murale de l'école), que `new Date()` décalerait. Sans partie
 * horaire, retombe sur la date seule.
 */
export function isoToFRDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const [datePart, timePart] = iso.split('T');
  const date = isoToFR(datePart ?? '');
  if (!timePart) return date;
  const hm = timePart.slice(0, 5);
  return /^\d{2}:\d{2}$/.test(hm) ? `${date} à ${hm}` : date;
}

/** "05/11/2026" (affichage) → "2026-11-05" (input type="date", tri). */
export function frToISO(fr: string): string {
  if (!fr) return '';
  const [d, m, y] = fr.split('/');
  if (!y || !m || !d) return fr;
  return `${y}-${m}-${d}`;
}

/** Date du jour au format ISO, pour préremplir un input type="date". */
export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** "Fatou Ndoye" → "FN" — pour les avatars. */
export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '');
  return letters.join('') || '?';
}

/** "Aïssatou Ndiaye-Fall" → "aissatou-ndiaye-fall" — sans accent ni espace, sûr pour un nom de fichier. */
function slugifyNamePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .toLowerCase();
}

/**
 * Nom de fichier pour un téléchargement : `{type}_{prenom}_{nom}_{date}[_sem{N}].pdf`.
 *
 * Volontairement construit à partir d'éléments lisibles (prénom/nom/date) et
 * JAMAIS de l'id technique de l'utilisateur ou du document : cet id se
 * retrouverait tel quel dans le nom de fichier téléchargé (visible dans
 * l'historique de téléchargement du navigateur, dans des captures d'écran,
 * dans un email de transfert...), ce qui l'expose inutilement.
 */
export function buildDownloadFilename(
  type: string,
  firstName: string,
  lastName: string,
  options?: { semesterNumber?: number; date?: string },
): string {
  const base = [type, slugifyNamePart(firstName), slugifyNamePart(lastName), options?.date ?? todayISO()]
    .filter(Boolean)
    .join('_');
  const withSemester = options?.semesterNumber != null ? `${base}_sem${options.semesterNumber}` : base;
  return `${withSemester}.pdf`;
}

/** Déclenche le téléchargement d'un blob dans le navigateur (lien temporaire). */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const MONTHS_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

/** "2026-10" (input type="month") → "Octobre 2026". */
export function monthValueToFR(value: string): string {
  const [y, m] = value.split('-');
  const index = Number(m) - 1;
  const name = MONTHS_FR[index];
  return name ? `${name} ${y}` : value;
}

/** Taille de fichier lisible — "245 Ko", "1.3 Mo". */
export function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  const ko = bytes / 1024;
  if (ko < 1024) return `${ko.toFixed(ko < 10 ? 1 : 0)} Ko`;
  const mo = ko / 1024;
  return `${mo.toFixed(mo < 10 ? 1 : 0)} Mo`;
}

/**
 * Formate un pourcentage : au plus 2 décimales, sans zéros inutiles
 * (87.87878… → "87.88", 95 → "95", 87.5 → "87.5"). "—" si non fini.
 */
export function fmtPct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return String(Math.round(value * 100) / 100);
}

/**
 * Exporte des données tabulaires en CSV (séparateur « ; » pour Excel FR, BOM
 * UTF-8 pour les accents) et déclenche le téléchargement.
 */
export function exportCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): void {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers, ...rows].map((r) => r.map(esc).join(';'));
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename);
}
