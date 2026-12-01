import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar } from '@/components/ui/Avatar/Avatar';
import { useServices } from '@/hooks/useServices';
import { useAuthStore } from '@/stores/auth.store';
import styles from './AccountMenu.module.css';

/** Menu compte de la Topbar : identité, déconnexion. */
export function AccountMenu() {
  const { auth } = useServices();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.teacher);
  const clear = useAuthStore((s) => s.clear);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  async function onLogout() {
    try {
      await auth.logout();
    } finally {
      clear();
      queryClient.clear();
    }
  }

  const name = profile ? `${profile.prenom} ${profile.nom}` : 'Compte';

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={name} size="sm" photoUrl={profile?.photoUrl} />
        <span className={styles.meta}>
          <span className={styles.name}>{name}</span>
          <span className={styles.role}>Administrateur plateforme</span>
        </span>
        <svg className={styles.chev} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div className={styles.menu} role="menu">
          <div className={styles.head}>
            <Avatar name={name} size="sm" photoUrl={profile?.photoUrl} />
            <div className={styles.headText}>
              <div className={styles.name}>{name}</div>
              <div className={styles.sub}>Administrateur plateforme</div>
            </div>
          </div>
          <div className={styles.divider} />
          <button type="button" className={[styles.item, styles.danger].join(' ')} role="menuitem" onClick={onLogout}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 4h3a1 1 0 011 1v14a1 1 0 01-1 1h-3" />
              <path d="M10 12H3M6 8l-3 4 3 4" />
            </svg>
            Déconnexion
          </button>
        </div>
      ) : null}
    </div>
  );
}
