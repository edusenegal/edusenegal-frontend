import { AppRoutes } from '@/app/router';

/**
 * La console d'administration n'est pas rattachée à une école : pas de
 * branding par tenant à appliquer. On rend directement les routes (le nom
 * conserve son emplacement dans `main.tsx`).
 */
export function BrandingGate() {
  return <AppRoutes />;
}
