import { create } from 'zustand';

/**
 * Année scolaire consultée par le comptable.
 *
 * `selected` = null → année EN COURS (données live via l'API).
 * `selected` ≠ null → consultation d'une année passée CLÔTURÉE : lecture seule
 * (bandeau) et affichage du bilan financier mocké de cette année. C'est un
 * contexte de consultation, distinct de l'année active de la session.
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
