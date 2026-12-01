import { useLocation } from 'react-router-dom';
import { labelForPath } from '@/app/navigation';
import { ThemeToggle } from './ThemeToggle';
import { AccountMenu } from './AccountMenu';
import styles from './Topbar.module.css';

interface TopbarProps {
  onMenuClick(): void;
}

/** Barre supérieure de la console : fil d'Ariane, recherche, thème, compte. */
export function Topbar({ onMenuClick }: TopbarProps) {
  const location = useLocation();
  const page = labelForPath(location.pathname);

  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.menuBtn} onClick={onMenuClick} aria-label="Ouvrir le menu">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>

      <div className={styles.crumb}>
        <span className={styles.est}>SenÉtude</span>
        <span className={styles.sep} aria-hidden="true">/</span>
        <span className={styles.page}>{page}</span>
      </div>


      <div className={styles.spacer} />

      <ThemeToggle />
      <AccountMenu />
    </header>
  );
}
