import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card, CardHeader, Segmented, StatTile, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import type { SeriesPoint } from '@/types/domain';

function fmtXOF(n: number): string {
  return `${n.toLocaleString('fr-FR')} FCFA`;
}

/** Mini histogramme SVG sans dépendance, lisible en clair comme en sombre. */
function BarChart({ data, format }: { data: SeriesPoint[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 160, padding: '16px 24px' }}>
      {data.map((d) => (
        <div key={d.label} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <div className="text-xs text-muted" style={{ whiteSpace: 'nowrap' }}>{format ? format(d.value) : d.value}</div>
          <div
            style={{
              width: '100%',
              maxWidth: 48,
              height: `${(d.value / max) * 110}px`,
              background: 'var(--color-primary, #4f46e5)',
              borderRadius: '6px 6px 0 0',
              transition: 'height .3s ease',
            }}
            aria-hidden="true"
          />
          <div className="text-xs text-muted">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

const PERIODS = [
  { value: '30j', label: '30 jours' },
  { value: '90j', label: '90 jours' },
  { value: '12m', label: '12 mois' },
] as const;

export default function OverviewPage() {
  const navigate = useNavigate();
  const { adminDashboard } = useServices();
  const [period, setPeriod] = useState<'30j' | '90j' | '12m'>('90j');

  const query = useQuery({ queryKey: ['admin-overview'], queryFn: () => adminDashboard.getOverview() });
  const o = query.data;

  const ALERT_TONE = { info: 'info', warning: 'warning', danger: 'danger' } as const;

  return (
    <div>
      <PageHeader
        title="Vue d’ensemble"
        subtitle="Santé générale de la plateforme SenÉtude."
        action={<Segmented options={[...PERIODS]} value={period} onChange={(v) => setPeriod(v)} />}
      />

      <StateView loading={query.isLoading} error={query.error} onRetry={() => query.refetch()}>
        {o ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 16 }}>
              <StatTile label="Établissements actifs" value={`${o.kpis.schoolsActive}/${o.kpis.schoolsTotal}`} onClick={() => navigate('/ecoles')} />
              <StatTile label="Élèves" value={o.kpis.students.toLocaleString('fr-FR')} />
              <StatTile label="Abonnements actifs" value={String(o.kpis.subscriptionsActive)} onClick={() => navigate('/abonnements')} />
              <StatTile label="MRR" value={fmtXOF(o.kpis.mrrFcfa)} tone="success" />
              <StatTile label="Paiements en attente" value={`${o.kpis.paymentsPendingCount} · ${fmtXOF(o.kpis.paymentsPendingFcfa)}`} tone="warning" onClick={() => navigate('/paiements')} />
              <StatTile label="Élèves impayés (plateforme)" value={o.billing.unpaidStudents.toLocaleString('fr-FR')} tone="danger" onClick={() => navigate('/ecoles')} />
              <StatTile label="Reste à encaisser" value={fmtXOF(o.billing.remainingFcfa)} tone="warning" onClick={() => navigate('/ecoles')} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 16 }}>
              <Card>
                <CardHeader title="Revenus (FCFA)" />
                <BarChart data={o.revenueSeries} format={(n) => `${Math.round(n / 1000)}k`} />
              </Card>
              <Card>
                <CardHeader title="Nouvelles inscriptions" />
                <BarChart data={o.enrollmentSeries} />
              </Card>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
              <Card>
                <CardHeader title="Alertes & tâches" />
                <div style={{ padding: '4px 0' }}>
                  {o.alerts.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => a.to && navigate(a.to)}
                      style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', textAlign: 'left', padding: '12px 24px', background: 'none', border: 'none', borderBottom: '1px solid var(--color-border)', cursor: a.to ? 'pointer' : 'default', color: 'inherit' }}
                    >
                      <Badge tone={ALERT_TONE[a.level]}>{a.level === 'danger' ? 'Critique' : a.level === 'warning' ? 'À suivre' : 'Info'}</Badge>
                      <span style={{ fontSize: 13.5 }}>{a.message}</span>
                    </button>
                  ))}
                </div>
              </Card>

              <Card>
                <CardHeader title="Activité récente" action={<a onClick={() => navigate('/audit')} style={{ cursor: 'pointer', fontSize: 13, color: 'var(--color-primary)' }}>Tout voir →</a>} />
                <div style={{ padding: '4px 0' }}>
                  {o.recentActivity.map((e) => (
                    <div key={e.id} style={{ padding: '10px 24px', borderBottom: '1px solid var(--color-border)' }}>
                      <div style={{ fontSize: 13.5 }}><strong>{e.action}</strong> — {e.target}</div>
                      <div className="text-xs text-muted">{e.at} · {e.actor}</div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </>
        ) : null}
      </StateView>
    </div>
  );
}
