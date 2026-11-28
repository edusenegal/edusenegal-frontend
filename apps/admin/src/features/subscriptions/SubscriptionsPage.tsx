import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Field, Select, Sheet, StateView, Table, useConfirm, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { SubscriptionRow, SubscriptionRowStatus } from '@/types/domain';

const STATUS_TONE = { ACTIVE: 'success', TRIAL: 'info', SUSPENDED: 'warning', CANCELLED: 'danger' } as const;
const STATUS_LABEL = { ACTIVE: 'Actif', TRIAL: 'Essai', SUSPENDED: 'Suspendu', CANCELLED: 'Résilié' } as const;
const fmtXOF = (n: number | null) => (n === null ? '—' : n === 0 ? 'Gratuit' : `${n.toLocaleString('fr-FR')} FCFA`);

export default function SubscriptionsPage() {
  const { subscriptions, catalog } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const subsQuery = useQuery({ queryKey: ['subscriptions'], queryFn: () => subscriptions.listAll() });
  const packsQuery = useQuery({ queryKey: ['admin-packs'], queryFn: () => catalog.listPacks() });

  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionRowStatus>('all');
  const [detail, setDetail] = useState<SubscriptionRow | null>(null);
  const [newPlan, setNewPlan] = useState('');

  const filtered = useMemo(
    () => (subsQuery.data ?? []).filter((s) => statusFilter === 'all' || s.status === statusFilter),
    [subsQuery.data, statusFilter],
  );

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['subscriptions'] });

  const changePlan = useMutation({
    mutationFn: () => subscriptions.changePlan(detail!.id, newPlan),
    onSuccess: () => { invalidate(); setDetail(null); toast.success('Formule changée.'); },
    onError: () => toast.error('Changement impossible.'),
  });
  const renew = useMutation({
    mutationFn: (id: string) => subscriptions.renew(id),
    onSuccess: () => { invalidate(); setDetail(null); toast.success('Abonnement renouvelé.'); },
    onError: () => toast.error('Renouvellement impossible.'),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => subscriptions.cancel(id),
    onSuccess: () => { invalidate(); setDetail(null); toast.success('Abonnement résilié.'); },
    onError: () => toast.error('Résiliation impossible.'),
  });

  const cols: Column<SubscriptionRow>[] = [
    { key: 'ecole', header: 'Établissement', render: (s) => <strong>{s.schoolName}</strong> },
    { key: 'plan', header: 'Formule', render: (s) => <Badge tone="info">{s.planLabel}</Badge> },
    { key: 'prix', header: 'Prix', align: 'right', render: (s) => fmtXOF(s.priceMonthly) },
    { key: 'debut', header: 'Début', render: (s) => s.startedAt },
    { key: 'renouv', header: 'Renouvellement', render: (s) => s.renewsAt ?? '—' },
    { key: 'statut', header: 'Statut', render: (s) => <Badge tone={STATUS_TONE[s.status]}>{STATUS_LABEL[s.status]}</Badge> },
    { key: 'action', header: '', align: 'right', render: (s) => <Button variant="ghost" size="sm" onClick={() => { setDetail(s); setNewPlan(s.planCode); }}>Détail</Button> },
  ];

  return (
    <div>
      <PageHeader title="Abonnements" subtitle="Abonnements des écoles à SenÉtude." />

      <Card>
        <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap', alignItems: 'end' }}>
          <Field label="Statut">
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
              <option value="all">Tous</option>
              <option value="ACTIVE">Actif</option>
              <option value="TRIAL">Essai</option>
              <option value="SUSPENDED">Suspendu</option>
              <option value="CANCELLED">Résilié</option>
            </Select>
          </Field>
        </div>
        <StateView loading={subsQuery.isLoading} error={subsQuery.error} empty={filtered.length === 0} emptyLabel="Aucun abonnement.">
          <Table columns={cols} rows={filtered} rowKey={(s) => s.id} />
        </StateView>
      </Card>

      <Sheet
        title={detail ? `Abonnement — ${detail.schoolName}` : 'Abonnement'}
        open={detail !== null}
        onClose={() => setDetail(null)}
        footer={
          detail ? (
            <>
              <Button
                variant="secondary"
                loading={renew.isPending}
                onClick={() => renew.mutate(detail.id)}
              >
                Renouveler
              </Button>
              <Button
                variant="primary"
                disabled={!newPlan || newPlan === detail.planCode}
                loading={changePlan.isPending}
                onClick={() => changePlan.mutate()}
              >
                Changer de formule
              </Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="flex-col gap-12">
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13.5 }}>
              <span>Statut : <Badge tone={STATUS_TONE[detail.status]}>{STATUS_LABEL[detail.status]}</Badge></span>
              <span>Depuis : <strong>{detail.startedAt}</strong></span>
              <span>Renouvellement : <strong>{detail.renewsAt ?? '—'}</strong></span>
            </div>
            <Field label="Formule">
              <Select value={newPlan} onChange={(e) => setNewPlan(e.target.value)}>
                {(packsQuery.data ?? []).map((p) => <option key={p.code} value={p.code}>{p.label} ({fmtXOF(p.priceMonthly)})</option>)}
              </Select>
            </Field>
            {detail.status !== 'CANCELLED' ? (
              <div>
                <Button
                  variant="ghost"
                  onClick={async () => {
                    const ok = await confirm({ title: 'Résilier l’abonnement', message: `Résilier l’abonnement de ${detail.schoolName} ? L’accès sera coupé en fin de période.`, danger: true });
                    if (ok) cancel.mutate(detail.id);
                  }}
                >
                  Résilier l’abonnement
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
