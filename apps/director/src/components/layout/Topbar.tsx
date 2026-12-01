import { useLocation } from 'react-router-dom';
import { labelForPath } from '@/app/navigation';
import { NotificationsBell } from '@/features/notifications/NotificationsBell';
import type { School } from '@/types/domain';
import { ThemeToggle } from './ThemeToggle';
import { YearChip } from './YearChip';
import { AccountMenu } from './AccountMenu';
import styles from './Topbar.module.css';

interface TopbarProps {
  school: School | undefined;
  onMenuClick(): void;
}

/**
 * Barre supérieure : fil d'Ariane (établissement / page), recherche, année
 * scolaire active, notifications, thème et menu compte (profil + déconnexion).
 */
export function Topbar({ school, onMenuClick }: TopbarProps) {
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
        <span className={styles.est}>{school?.name ?? 'EduSénégal'}</span>
        <span className={styles.sep} aria-hidden="true">/</span>
        <span className={styles.page}>{page}</span>
      </div>

      <label className={styles.search}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.2-3.2" />
        </svg>
        <input type="search" placeholder="Rechercher un élève, une classe…" aria-label="Rechercher" />
      </label>

      <div className={styles.spacer} />

      <YearChip />
      <NotificationsBell />
      <ThemeToggle />
      <AccountMenu />
    </header>
  );
}
