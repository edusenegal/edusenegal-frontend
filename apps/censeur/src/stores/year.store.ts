import { create } from 'zustand';

/**
 * Année scolaire consultée.
 *
 * `selected` = null → on est sur l'année EN COURS (lecture/écriture normales).
 * `selected` ≠ null → on consulte une année passée : les requêtes de lecture
 * sont recadrées sur cette année (voir `api/context.ts#resolveYearId`) et
 * toute écriture est bloquée côté client (voir `api/client.ts`). C'est un
 * contexte de consultation, distinct de l'année active de la session (JWT).
 */
export interface SelectedYear {
  id: string;
  label: string;
}

interface YearState {
  selected: SelectedYear | null;
  setSelected(year: SelectedYear | null): void;
}

export const useYearStore = create<YearState>((set) => ({
  selected: null,
  setSelected(year) {
    set({ selected: year });
  },
}));
