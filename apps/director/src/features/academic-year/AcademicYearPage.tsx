import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';

const STATUS_TONE = { ouverte: 'success', cloturee: 'neutral', planifiee: 'info' } as const;
const STATUS_LABEL = { ouverte: 'Ouverte', cloturee: 'Clôturée', planifiee: 'Planifiée' } as const;

export default function AcademicYearPage() {
  const { school } = useServices();
  const navigate = useNavigate();

  const years = useQuery({ queryKey: ['academic-years'], queryFn: () => school.listAcademicYears() });
  const hasOpenYear = years.data?.some((y) => y.statut === 'ouverte') ?? false;
  const openYear = years.data?.find((y) => y.statut === 'ouverte') ?? null;
  // Clôture possible seulement une fois la période de l'année écoulée
  // (date de fin passée). dateFin est au format jj/mm/aaaa.
  const finTs = (() => {
    const m = openYear?.dateFin?.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59).getTime() : null;
  })();
  const periodeTerminee = finTs == null ? true : Date.now() >= finTs;

  return (
    <div>
      <PageHeader
        title="Année scolaire"
        subtitle="Historique des années scolaires, ouverture et clôture."
        action={
          hasOpenYear ? (
            // Une seule action : clôturer l’année en cours ouvre la suivante
            // (bascule complète). Pas de bouton « ouvrir » distinct tant qu’une
            // année est ouverte.
            <span
              title={
                periodeTerminee
                  ? 'Clôturer cette année et basculer sur la suivante.'
                  : `Clôture possible à partir du ${openYear?.dateFin} (fin de l’année scolaire).`
              }
            >
              <Button
                variant="primary"
                disabled={!periodeTerminee}
                onClick={() => navigate('/annee-scolaire/cloturer')}
              >
                Clôturer l’année scolaire
              </Button>
            </span>
          ) : (
            <Button variant="primary" onClick={() => navigate('/annee-scolaire/ouvrir')}>
              + Ouvrir une année scolaire
            </Button>
          )
        }
      />

      <Card>
        <CardHeader title="Historique" />
        <StateView loading={years.isLoading} error={years.error} empty={years.data?.length === 0}>
          <div style={{ padding: '4px 0' }}>
            {years.data?.map((y) => {
              const isClosed = y.statut === 'cloturee';
              return (
                <div
                  key={y.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 24px',
                    borderBottom: '1px solid var(--color-border)',
                    cursor: isClosed ? 'pointer' : undefined,
                  }}
                  onClick={isClosed ? () => navigate(`/annee-scolaire/${y.id}`) : undefined}
                  role={isClosed ? 'button' : undefined}
                  tabIndex={isClosed ? 0 : undefined}
                  onKeyDown={
                    isClosed
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') navigate(`/annee-scolaire/${y.id}`);
                        }
                      : undefined
                  }
                >
                  <div>
                    <strong>{y.label}</strong>
                    <div className="text-sm text-muted">
                      {y.dateDebut} → {y.dateFin}
                    </div>
                  </div>
                  <div className="flex items-center gap-10">
                    <Badge tone={STATUS_TONE[y.statut]}>{STATUS_LABEL[y.statut]}</Badge>
                    {isClosed ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/annee-scolaire/${y.id}`);
                        }}
                      >
                        Voir le détail →
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </StateView>
      </Card>
    </div>
  );
}
