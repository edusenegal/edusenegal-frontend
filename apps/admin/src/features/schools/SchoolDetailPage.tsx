import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Field, Input, Select, Sheet, StateView, useConfirm } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import { toast } from '@/services/toast';
import type { Pack } from '@/types/domain';

const STATUS_TONE = { ACTIVE: 'success', SUSPENDED: 'warning', CANCELLED: 'danger' } as const;
const STATUS_LABEL = { ACTIVE: 'Actif', SUSPENDED: 'Suspendu', CANCELLED: 'Résilié' } as const;
const POLICY_LABEL: Record<string, string> = { BLOCK: 'Bloqué au-delà', BILL_EXTRA: 'Facturé en sus', ALLOW: 'Illimité toléré' };
const TYPES = ['PRIMAIRE', 'COLLEGE', 'LYCEE', 'UNIVERSITE'];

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
  const confirm = useConfirm();
  const { schools, catalog } = useServices();

  const schoolsQuery = useQuery({ queryKey: ['admin-schools'], queryFn: () => schools.list() });
  const school = schoolsQuery.data?.find((s) => s.id === schoolId);

  const subQuery = useQuery({ queryKey: ['admin-subscription', schoolId], queryFn: () => schools.getSubscription(schoolId!), enabled: Boolean(schoolId) });
  const packsQuery = useQuery({ queryKey: ['admin-packs'], queryFn: () => catalog.listPacks() });

  const [packCode, setPackCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'LYCEE', ownership: 'PRIVE', region: '', city: '', phone: '', email: '' });

  useEffect(() => { if (subQuery.data?.packCode) setPackCode(subQuery.data.packCode); }, [subQuery.data?.packCode]);
  useEffect(() => {
    if (school) setForm({ name: school.name, type: school.type ?? 'LYCEE', ownership: school.ownership ?? 'PRIVE', region: school.region ?? '', city: school.city ?? '', phone: school.phone ?? '', email: school.email ?? '' });
  }, [school?.id]);

  const invalidate = () => { queryClient.invalidateQueries({ queryKey: ['admin-schools'] }); queryClient.invalidateQueries({ queryKey: ['admin-subscription', schoolId] }); };

  const assign = useMutation({
    mutationFn: () => schools.assignPack(schoolId!, packCode),
    onSuccess: () => { invalidate(); setError(null); toast.success('Pack assigné.'); },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Assignation impossible.'),
  });
  const setActive = useMutation({
    mutationFn: (active: boolean) => schools.setActive(schoolId!, active),
    onSuccess: () => { invalidate(); toast.success('État mis à jour.'); },
    onError: () => toast.error('Action impossible.'),
  });
  const update = useMutation({
    mutationFn: () => schools.update(schoolId!, form),
    onSuccess: () => { invalidate(); setEditOpen(false); toast.success('Établissement mis à jour.'); },
    onError: () => toast.error('Mise à jour impossible.'),
  });

  const currentPack = packsQuery.data?.find((p) => p.code === packCode);

  async function onToggleActive() {
    if (!school) return;
    const target = !school.active;
    const ok = await confirm({
      title: target ? 'Réactiver l’établissement' : 'Suspendre l’établissement',
      message: target ? `Réactiver ${school.name} ?` : `Suspendre ${school.name} ? Les comptes de l’école perdront l’accès.`,
      danger: !target,
    });
    if (ok) setActive.mutate(target);
  }

  return (
    <div>
      <PageHeader
        title={school?.name ?? 'École'}
        subtitle={school ? `${school.indicatif}${school.region ? ` · ${school.region}` : ''}` : ''}
        action={
          <div className="flex gap-8">
            <Button variant="ghost" onClick={() => navigate('/ecoles')}>← Établissements</Button>
            {school ? <Button variant="secondary" onClick={() => setEditOpen(true)}>Modifier</Button> : null}
            {school ? (
              <Button variant={school.active ? 'secondary' : 'primary'} loading={setActive.isPending} onClick={onToggleActive}>
                {school.active ? 'Suspendre' : 'Réactiver'}
              </Button>
            ) : null}
          </div>
        }
      />

      <StateView loading={schoolsQuery.isLoading} error={schoolsQuery.error} empty={!school && !schoolsQuery.isLoading} emptyLabel="École introuvable.">
        {school ? (
          <>
            <Card style={{ marginBottom: 16 }}>
              <CardHeader title="Établissement" action={<Badge tone={school.active ? 'success' : 'warning'}>{school.active ? 'Active' : 'Suspendue'}</Badge>} />
              <div style={{ display: 'flex', gap: 24, padding: '12px 24px', flexWrap: 'wrap', fontSize: 13.5 }}>
                <span>Type : <strong>{school.type ?? '—'}</strong></span>
                <span>Statut : <strong>{school.ownership === 'PUBLIC' ? 'Public' : school.ownership === 'PRIVE' ? 'Privé' : '—'}</strong></span>
                <span>Ville : <strong>{school.city ?? '—'}</strong></span>
                <span>Élèves : <strong>{school.studentCount ?? '—'}</strong></span>
                <span>Utilisateurs : <strong>{school.userCount ?? '—'}</strong></span>
                <span>Téléphone : <strong>{school.phone ?? '—'}</strong></span>
                <span>E-mail : <strong>{school.email ?? '—'}</strong></span>
                <span>Inscrite le : <strong>{school.createdAt ?? '—'}</strong></span>
              </div>
            </Card>

            <Card style={{ marginBottom: 16 }}>
              <CardHeader
                title="Abonnement"
                action={subQuery.data ? <Badge tone={STATUS_TONE[subQuery.data.status]}>{STATUS_LABEL[subQuery.data.status]}</Badge> : <Badge tone="warning">Aucun abonnement</Badge>}
              />
              <div style={{ display: 'flex', gap: 16, padding: '12px 24px', flexWrap: 'wrap', alignItems: 'end' }}>
                <Field label="Pack">
                  <Select value={packCode} onChange={(e) => setPackCode(e.target.value)} style={{ minWidth: 220 }}>
                    <option value="">— choisir un pack —</option>
                    {(packsQuery.data ?? []).map((p) => <option key={p.code} value={p.code}>{p.label} ({fmtXOF(p.priceMonthly)})</option>)}
                  </Select>
                </Field>
                <Button variant="primary" disabled={!packCode || packCode === subQuery.data?.packCode} loading={assign.isPending} onClick={() => assign.mutate()}>
                  {subQuery.data ? 'Changer le pack' : 'Assigner le pack'}
                </Button>
              </div>
              {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, padding: '0 24px 12px', margin: 0 }}>{error}</p> : null}
            </Card>

            {currentPack ? <PackCard pack={currentPack} /> : null}
          </>
        ) : null}
      </StateView>

      <Sheet
        title="Modifier l’établissement"
        open={editOpen}
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditOpen(false)}>Annuler</Button>
            <Button variant="primary" loading={update.isPending} disabled={!form.name.trim()} onClick={() => update.mutate()}>Enregistrer</Button>
          </>
        }
      >
        <div className="flex-col gap-12">
          <Field label="Nom" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Type"><Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
          <Field label="Statut">
            <Select value={form.ownership} onChange={(e) => setForm({ ...form, ownership: e.target.value })}>
              <option value="PUBLIC">Public</option>
              <option value="PRIVE">Privé</option>
            </Select>
          </Field>
          <div className="grid-2">
            <Field label="Région"><Input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></Field>
            <Field label="Ville"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
          </div>
          <div className="grid-2">
            <Field label="Téléphone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="E-mail"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
