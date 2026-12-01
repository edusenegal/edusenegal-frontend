import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar } from '@/components/ui/Avatar/Avatar';
import { useServices } from '@/hooks/useServices';
import { useAuthStore } from '@/stores/auth.store';
import styles from './AccountMenu.module.css';

/**
 * Menu compte de la Topbar : avatar + identité, accès Paramètres et
 * Déconnexion. Remplace l'ancien pied de sidebar (où le bouton de
 * déconnexion chevauchait le nom).
 */
export function AccountMenu() {
  const { auth } = useServices();
  const queryClient = useQueryClient();
  const director = useAuthStore((s) => s.director);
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

  const name = director ? `${director.prenom} ${director.nom}` : 'Compte';

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <Avatar name={name} size="sm" photoUrl={director?.photoUrl} />
        <span className={styles.meta}>
          <span className={styles.name}>{name}</span>
          <span className={styles.role}>Direction</span>
        </span>
        <svg className={styles.chev} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div className={styles.menu} role="menu">
          <div className={styles.head}>
            <Avatar name={name} size="sm" photoUrl={director?.photoUrl} />
            <div className={styles.headText}>
              <div className={styles.name}>{name}</div>
              <div className={styles.sub}>Direction</div>
            </div>
          </div>
          <Link to="/parametres" className={styles.item} role="menuitem" onClick={() => setOpen(false)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
            </svg>
            Paramètres
          </Link>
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
