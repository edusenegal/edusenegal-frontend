import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_GROUPS } from '@/app/navigation';
import { NavIcon } from '@/components/icons/NavIcon';
import type { School } from '@/types/domain';
import styles from './Sidebar.module.css';

interface SidebarProps {
  school: School | undefined;
  mobileOpen: boolean;
  onNavigate(): void;
}

/**
 * Barre latérale « rail déployable » : réduite à une colonne d'icônes, elle
 * s'étend au survol (ou au focus clavier) par-dessus le contenu — sans
 * repousser la page. L'identité et la déconnexion vivent désormais dans la
 * Topbar (voir `AccountMenu`). En dessous de 1024px elle devient un tiroir.
 */
export function Sidebar({ school, mobileOpen, onNavigate }: SidebarProps) {
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <>
      <div className={styles.rail} aria-hidden="true" />
      <aside className={[styles.sidebar, mobileOpen ? styles.open : ''].join(' ')}>
        <div className={styles.brand}>
          {school?.logoUrl && !logoFailed ? (
            <img
              src={school.logoUrl}
              alt=""
              className={styles.logoImg}
              aria-hidden="true"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <span className={styles.logo} aria-hidden="true">
              ◆
            </span>
          )}
          <div className={styles.brandText}>
            <b>EduSénégal</b>
            <div className={styles.school}>{school?.name ?? '—'}</div>
          </div>
        </div>

        <nav className={styles.nav}>
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className={styles.group}>
              <div className={styles.groupLabel}>{group.label}</div>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={onNavigate}
                  title={item.label}
                  className={({ isActive }) => [styles.link, isActive ? styles.active : ''].join(' ')}
                >
                  <span className={styles.icon}>
                    <NavIcon name={item.icon} />
                  </span>
                  <span className={styles.label}>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
