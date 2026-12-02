import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServices } from '@/hooks/useServices';
import { useYearStore } from '@/stores/year.store';
import type { AcademicYear } from '@/types/domain';
import styles from './YearChip.module.css';

const STATUT: Record<AcademicYear['statut'], string> = {
  ouverte: 'En cours',
  cloturee: 'Clôturée',
  planifiee: 'Planifiée',
};

/**
 * Sélecteur d'année de la Topbar — vrai switcher.
 *
 * Choisir une année autre que l'année en cours recadre toutes les lectures
 * sur elle (store `year` + `resolveYearId`), vide les caches pour tout
 * recharger, et bascule l'application en lecture seule (bandeau + blocage des
 * écritures côté client). Revenir à l'année en cours rétablit l'écriture.
 */
export function YearChip() {
  const { school } = useServices();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const selected = useYearStore((s) => s.selected);
  const setSelected = useYearStore((s) => s.setSelected);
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
  const openYear = years.find((y) => y.statut === 'ouverte') ?? null;
  const current = (selected && years.find((y) => y.id === selected.id)) || openYear || years[0];
  if (!current) return null;

  const readOnly = selected !== null;

  function switchTo(y: AcademicYear) {
    setOpen(false);
    if (openYear && y.id === openYear.id) setSelected(null);
    else setSelected({ id: y.id, label: y.label });
    // Recharge toutes les données pour la nouvelle année.
    queryClient.invalidateQueries();
  }
  function backToCurrent() {
    setOpen(false);
    setSelected(null);
    queryClient.invalidateQueries();
  }
  function badgeClass(statut: AcademicYear['statut']) {
    return statut === 'ouverte' ? styles.open : statut === 'cloturee' ? styles.closed : styles.planned;
  }

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={[styles.chip, readOnly ? styles.ro : ''].join(' ')}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={readOnly ? 'Année passée — lecture seule' : 'Année scolaire'}
      >
        {readOnly ? (
          <svg className={styles.lock} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="10.5" width="16" height="10" rx="2" />
            <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
          </svg>
        ) : (
          <span className={styles.dot} aria-hidden="true" />
        )}
        {current.label}
        <svg className={styles.chev} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div className={styles.menu} role="menu">
          <div className={styles.head}>Changer d’année scolaire</div>
          {years.map((y) => {
            const isCurrent = y.id === current.id;
            return (
              <button key={y.id} type="button" className={[styles.item, isCurrent ? styles.active : ''].join(' ')} role="menuitem" onClick={() => switchTo(y)}>
                <span className={styles.check} aria-hidden="true">{isCurrent ? '✓' : ''}</span>
                <span className={styles.itemLabel}>{y.label}</span>
                <span className={[styles.badge, badgeClass(y.statut)].join(' ')}>{STATUT[y.statut]}</span>
              </button>
            );
          })}
          <div className={styles.divider} />
          {readOnly ? (
            <button type="button" className={[styles.action, styles.strong].join(' ')} role="menuitem" onClick={backToCurrent}>
              ↩ Revenir à l’année en cours
            </button>
          ) : null}
          <button type="button" className={styles.action} role="menuitem" onClick={() => { setOpen(false); navigate('/annee-scolaire'); }}>
            Gérer l’année scolaire
          </button>
        </div>
      ) : null}
    </div>
  );
}
