import { NavLink } from 'react-router-dom';
import { NAV_GROUPS } from '@/app/navigation';
import { NavIcon } from '@/components/icons/NavIcon';
import styles from './Sidebar.module.css';

interface SidebarProps {
  mobileOpen: boolean;
  onNavigate(): void;
}

/** Rail déployable de la console d'administration (marque plateforme). */
export function Sidebar({ mobileOpen, onNavigate }: SidebarProps) {
  return (
    <>
      <div className={styles.rail} aria-hidden="true" />
      <aside className={[styles.sidebar, mobileOpen ? styles.open : ''].join(' ')}>
        <div className={styles.brand}>
          <span className={styles.logo} aria-hidden="true">
            ◆
          </span>
          <div className={styles.brandText}>
            <b>SenÉtude</b>
            <div className={styles.school}>Administration</div>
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
