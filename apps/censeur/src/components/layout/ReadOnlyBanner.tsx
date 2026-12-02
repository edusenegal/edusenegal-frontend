import { useQueryClient } from '@tanstack/react-query';
import { useYearStore } from '@/stores/year.store';
import styles from './ReadOnlyBanner.module.css';

/** Bandeau affiché pendant la consultation d'une année passée (lecture seule). */
export function ReadOnlyBanner() {
  const selected = useYearStore((s) => s.selected);
  const setSelected = useYearStore((s) => s.setSelected);
  const queryClient = useQueryClient();
  if (!selected) return null;

  function backToCurrent() {
    setSelected(null);
    queryClient.invalidateQueries();
  }

  return (
    <div className={styles.banner} role="status">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="10.5" width="16" height="10" rx="2" />
        <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
      </svg>
      <span className={styles.text}>
        Vous consultez l’année <strong>{selected.label}</strong> — lecture seule.
      </span>
      <button type="button" className={styles.action} onClick={backToCurrent}>
        Revenir à l’année en cours
      </button>
    </div>
  );
}
