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
    label: 'Plateforme',
    items: [
      { to: '/', label: 'Écoles', icon: 'user-square' },
      { to: '/catalogue', label: 'Abonnements & packs', icon: 'credit-card' },
    ],
  },
];

export function labelForPath(pathname: string): string {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.to === pathname || (item.to !== '/' && pathname.startsWith(item.to))) {
        return item.label;
      }
    }
  }
  return 'Administration';
}
