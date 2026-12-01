import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useServices } from '@/hooks/useServices';
import styles from './YearChip.module.css';

/**
 * Pastille « année scolaire active » : affiche l'année ouverte et mène à
 * l'écran de gestion de l'année (ouverture / clôture). Contexte, pas un
 * sélecteur libre — l'application reste cadrée sur l'année de la session.
 */
export function YearChip() {
  const { school } = useServices();
  const { data } = useQuery({ queryKey: ['academic-years'], queryFn: () => school.listAcademicYears() });
  const current = data?.find((y) => y.statut === 'ouverte') ?? data?.[0];
  if (!current) return null;

  return (
    <Link to="/annee-scolaire" className={styles.chip} title="Année scolaire active">
      <span className={styles.dot} aria-hidden="true" />
      {current.label}
    </Link>
  );
}
