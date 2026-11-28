/**
 * Navigation de la console d'administration plateforme (SUPER_ADMIN).
 * La barre latérale ne fait que parcourir ces groupes ; ajouter un écran ne
 * touche que ce fichier et `app/router.tsx`.
 */
export interface NavItem {
  to: string;
  label: string;
  icon: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Pilotage',
    items: [{ to: '/', label: 'Vue d’ensemble', icon: 'dashboard' }],
  },
  {
    label: 'Clients',
    items: [
      { to: '/ecoles', label: 'Établissements', icon: 'building' },
      { to: '/utilisateurs', label: 'Utilisateurs & rôles', icon: 'users' },
    ],
  },
  {
    label: 'Monétisation',
    items: [
      { to: '/abonnements', label: 'Abonnements', icon: 'credit-card' },
      { to: '/catalogue', label: 'Offres & packs', icon: 'tag' },
      { to: '/paiements', label: 'Paiements & facturation', icon: 'banknote' },
    ],
  },
  {
    label: 'Système',
    items: [
      { to: '/audit', label: 'Activité & audit', icon: 'list' },
      { to: '/notifications', label: 'Notifications & incidents', icon: 'bell' },
      { to: '/parametres', label: 'Paramètres', icon: 'settings' },
    ],
  },
];

export function labelForPath(pathname: string): string {
  // Ordre : on teste d'abord les chemins les plus longs pour éviter que '/'
  // ne capture toutes les routes.
  const items = NAV_GROUPS.flatMap((g) => g.items).sort((a, b) => b.to.length - a.to.length);
  for (const item of items) {
    if (item.to === pathname || (item.to !== '/' && pathname.startsWith(item.to))) {
      return item.label;
    }
  }
  return 'Administration';
}
