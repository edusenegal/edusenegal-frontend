import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useServices } from '@/hooks/useServices';
import type { AcademicYear } from '@/types/domain';
import styles from './YearChip.module.css';

const STATUT: Record<AcademicYear['statut'], string> = {
  ouverte: 'En cours',
  cloturee: 'Clôturée',
  planifiee: 'Planifiée',
};

/**
 * Année scolaire dans la Topbar : affiche l'année en cours et ouvre un menu
 * listant toutes les années (avec statut). Chaque année clôturée mène à son
 * bilan ; actions de gestion / clôture en pied de menu. C'est un contexte de
 * navigation, pas une bascule de session.
 */
export function YearChip() {
  const { school } = useServices();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data } = useQuery({ queryKey: ['academic-years'], queryFn: () => school.listAcademicYears() });

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const years = data ?? [];
  const current = years.find((y) => y.statut === 'ouverte') ?? years[0];
  if (!current) return null;

  const hasOpen = years.some((y) => y.statut === 'ouverte');
  function go(to: string) {
    setOpen(false);
    navigate(to);
  }
  function badgeClass(statut: AcademicYear['statut']) {
    return statut === 'ouverte' ? styles.open : statut === 'cloturee' ? styles.closed : styles.planned;
  }

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={styles.chip}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Année scolaire"
      >
        <span className={styles.dot} aria-hidden="true" />
        {current.label}
        <svg className={styles.chev} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div className={styles.menu} role="menu">
          <div className={styles.head}>Année scolaire</div>
          {years.map((y) => (
            <button
              key={y.id}
              type="button"
              className={styles.item}
              role="menuitem"
              onClick={() => go(y.statut === 'cloturee' ? `/annee-scolaire/${y.id}` : '/annee-scolaire')}
            >
              <span className={styles.itemLabel}>{y.label}</span>
              <span className={[styles.badge, badgeClass(y.statut)].join(' ')}>{STATUT[y.statut]}</span>
            </button>
          ))}
          <div className={styles.divider} />
          <button type="button" className={styles.action} role="menuitem" onClick={() => go('/annee-scolaire')}>
            Gérer l’année scolaire
          </button>
          {hasOpen ? (
            <button type="button" className={[styles.action, styles.strong].join(' ')} role="menuitem" onClick={() => go('/annee-scolaire/cloturer')}>
              Clôturer l’année →
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
