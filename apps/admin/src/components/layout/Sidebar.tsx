import { useQueryClient } from '@tanstack/react-query';
import { NavLink } from 'react-router-dom';
import { NAV_GROUPS } from '@/app/navigation';
import { NavIcon } from '@/components/icons/NavIcon';
import { Avatar } from '@/components/ui/Avatar/Avatar';
import { Button } from '@/components/ui/Button/Button';
import { useServices } from '@/hooks/useServices';
import { useAuthStore } from '@/stores/auth.store';
import styles from './Sidebar.module.css';

interface SidebarProps {
  mobileOpen: boolean;
  onNavigate(): void;
}

export function Sidebar({ mobileOpen, onNavigate }: SidebarProps) {
  const { auth } = useServices();
  const queryClient = useQueryClient();
  const teacher = useAuthStore((s) => s.teacher);
  const clear = useAuthStore((s) => s.clear);

  async function onLogout() {
    try {
      await auth.logout();
    } finally {
      clear();
      queryClient.clear();
    }
  }

  return (
    <aside className={[styles.sidebar, mobileOpen ? styles.open : ''].join(' ')}>
      <div className={styles.brand}>
        <span className={styles.logo} aria-hidden="true">
          ◆
        </span>
        <div>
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
                className={({ isActive }) => [styles.link, isActive ? styles.active : ''].join(' ')}
              >
                <NavIcon name={item.icon} />
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {teacher ? (
        <div className={styles.foot}>
          <div className={styles.who}>
            <Avatar name={`${teacher.prenom} ${teacher.nom}`} size="sm" photoUrl={teacher.photoUrl} />
            <div>
              <div className={styles.name}>
                {teacher.prenom} {teacher.nom}
              </div>
              <div className={styles.role}>Administrateur plateforme</div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onLogout}>
            Déconnexion
          </Button>
        </div>
      ) : null}
    </aside>
  );
}
