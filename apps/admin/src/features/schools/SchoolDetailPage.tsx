import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Field, Select, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import type { Pack } from '@/types/domain';

const STATUS_TONE = { ACTIVE: 'success', SUSPENDED: 'warning', CANCELLED: 'danger' } as const;
const STATUS_LABEL = { ACTIVE: 'Actif', SUSPENDED: 'Suspendu', CANCELLED: 'Résilié' } as const;
const POLICY_LABEL: Record<string, string> = { BLOCK: 'Bloqué au-delà', BILL_EXTRA: 'Facturé en sus', ALLOW: 'Illimité toléré' };

function fmtXOF(n: number | null): string {
  if (n === null) return '—';
  if (n === 0) return 'Gratuit';
  return `${n.toLocaleString('fr-FR')} FCFA/mois`;
}

function PackCard({ pack }: { pack: Pack }) {
  return (
    <Card style={{ marginBottom: 16 }}>
      <CardHeader title={`Pack ${pack.label}`} action={<Badge tone="neutral">{fmtXOF(pack.priceMonthly)}</Badge>} />
      <div style={{ padding: '4px 24px 16px' }}>
        <div className="text-sm text-muted" style={{ marginBottom: 6 }}>Fonctionnalités incluses</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {pack.featureCodes.length ? pack.featureCodes.map((f) => <Badge key={f} tone="info">{f}</Badge>) : <span className="text-muted">Aucune</span>}
        </div>
        <div className="text-sm text-muted" style={{ marginBottom: 6 }}>Limites mensuelles</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {pack.limits.length ? pack.limits.map((l) => (
            <Badge key={l.limitType} tone="neutral">
              {l.limitType} : {l.maxPerMonth === null ? 'illimité' : l.maxPerMonth} ({POLICY_LABEL[l.overagePolicy] ?? l.overagePolicy})
            </Badge>
          )) : <span className="text-muted">Aucune</span>}
        </div>
      </div>
    </Card>
  );
}

export default function SchoolDetailPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { schools, catalog } = useServices();

  const schoolsQuery = useQuery({ queryKey: ['admin-schools'], queryFn: () => schools.list() });
  const school = schoolsQuery.data?.find((s) => s.id === schoolId);

  const subQuery = useQuery({
    queryKey: ['admin-subscription', schoolId],
    queryFn: () => schools.getSubscription(schoolId!),
    enabled: Boolean(schoolId),
  });
  const packsQuery = useQuery({ queryKey: ['admin-packs'], queryFn: () => catalog.listPacks() });

  const [packCode, setPackCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (subQuery.data?.packCode) setPackCode(subQuery.data.packCode);
  }, [subQuery.data?.packCode]);

  const assign = useMutation({
    mutationFn: () => schools.assignPack(schoolId!, packCode),
    onSuccess: (sub) => {
      setDone(`Pack « ${sub.packCode} » assigné.`);
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['admin-subscription', schoolId] });
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Assignation impossible.'),
  });

  const currentPack = packsQuery.data?.find((p) => p.code === packCode);

  return (
    <div>
      <PageHeader
        title={school?.name ?? 'École'}
        subtitle={school ? `${school.indicatif}${school.region ? ` · ${school.region}` : ''}` : ''}
        action={<Button variant="ghost" onClick={() => navigate('/')}>← Écoles</Button>}
      />

      <StateView loading={schoolsQuery.isLoading} error={schoolsQuery.error} empty={!school && !schoolsQuery.isLoading} emptyLabel="École introuvable.">
        {school ? (
          <>
            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Établissement" />
              <div style={{ display: 'flex', gap: 24, padding: '12px 24px', flexWrap: 'wrap', fontSize: 13.5 }}>
                <span>Type : <strong>{school.type ?? '—'}</strong></span>
                <span>Statut : <strong>{school.ownership === 'PUBLIC' ? 'Public' : school.ownership === 'PRIVE' ? 'Privé' : '—'}</strong></span>
                <span>Ville : <strong>{school.city ?? '—'}</strong></span>
                <span>Téléphone : <strong>{school.phone ?? '—'}</strong></span>
                <span>E-mail : <strong>{school.email ?? '—'}</strong></span>
                <span>État : <Badge tone={school.active ? 'success' : 'warning'}>{school.active ? 'Active' : 'Suspendue'}</Badge></span>
              </div>
            </Card>

            <Card style={{ marginBottom: 16 }}>
              <CardHeader
                title="Abonnement"
                action={
                  subQuery.data ? (
                    <Badge tone={STATUS_TONE[subQuery.data.status]}>{STATUS_LABEL[subQuery.data.status]}</Badge>
                  ) : (
                    <Badge tone="warning">Aucun abonnement</Badge>
                  )
                }
              />
              <div style={{ display: 'flex', gap: 16, padding: '12px 24px', flexWrap: 'wrap', alignItems: 'end' }}>
                <Field label="Pack">
                  <Select value={packCode} onChange={(e) => setPackCode(e.target.value)} style={{ minWidth: 220 }}>
                    <option value="">— choisir un pack —</option>
                    {(packsQuery.data ?? []).map((p) => (
                      <option key={p.code} value={p.code}>{p.label} ({fmtXOF(p.priceMonthly)})</option>
                    ))}
                  </Select>
                </Field>
                <Button
                  variant="primary"
                  disabled={!packCode || packCode === subQuery.data?.packCode}
                  loading={assign.isPending}
                  onClick={() => { setDone(null); assign.mutate(); }}
                >
                  {subQuery.data ? 'Changer le pack' : 'Assigner le pack'}
                </Button>
              </div>
              {done ? <p style={{ color: 'var(--color-success)', fontSize: 13, padding: '0 24px 12px', margin: 0 }}>{done}</p> : null}
              {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, padding: '0 24px 12px', margin: 0 }}>{error}</p> : null}
            </Card>

            {currentPack ? <PackCard pack={currentPack} /> : null}
          </>
        ) : null}
      </StateView>
    </div>
  );
}
