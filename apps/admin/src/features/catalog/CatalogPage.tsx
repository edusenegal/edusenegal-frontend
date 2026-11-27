import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Field, Input, Select, Sheet, StateView, Table, Textarea, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import type { Feature, OveragePolicy, Pack } from '@/types/domain';

const CATEGORIES = ['ADMINISTRATION', 'PEDAGOGIE', 'FINANCE', 'VIE_SCOLAIRE', 'COMMUNICATION', 'REPORTING'];
const ROLES = ['DIRECTOR', 'CENSEUR', 'COMPTABLE', 'TEACHER', 'LIBRARIAN', 'PARENT', 'STUDENT'];
const POLICIES: OveragePolicy[] = ['BLOCK', 'BILL_EXTRA', 'ALLOW'];
const POLICY_LABEL: Record<string, string> = { BLOCK: 'Bloqué au-delà', BILL_EXTRA: 'Facturé en sus', ALLOW: 'Illimité toléré' };

function fmtXOF(n: number | null): string {
  if (n === null) return '—';
  if (n === 0) return 'Gratuit';
  return `${n.toLocaleString('fr-FR')} FCFA`;
}

export default function CatalogPage() {
  const { catalog } = useServices();
  const queryClient = useQueryClient();

  const packsQuery = useQuery({ queryKey: ['admin-packs'], queryFn: () => catalog.listPacks() });
  const featuresQuery = useQuery({ queryKey: ['admin-features'], queryFn: () => catalog.listFeatures() });

  const [error, setError] = useState<string | null>(null);

  // ── Création d'une fonctionnalité ───────────────────────────────
  const [featOpen, setFeatOpen] = useState(false);
  const [fCode, setFCode] = useState('');
  const [fLabel, setFLabel] = useState('');
  const [fCat, setFCat] = useState(CATEGORIES[0]!);
  const [fDesc, setFDesc] = useState('');
  const [fRoles, setFRoles] = useState<Set<string>>(new Set());

  const createFeature = useMutation({
    mutationFn: () =>
      catalog.createFeature({ code: fCode, label: fLabel, category: fCat, description: fDesc.trim() || undefined, allowedRoles: [...fRoles] }),
    onSuccess: () => {
      setFeatOpen(false);
      setFCode(''); setFLabel(''); setFCat(CATEGORIES[0]!); setFDesc(''); setFRoles(new Set());
      queryClient.invalidateQueries({ queryKey: ['admin-features'] });
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Création impossible.'),
  });

  // ── Création d'un pack ──────────────────────────────────────────
  const [packOpen, setPackOpen] = useState(false);
  const [pCode, setPCode] = useState('');
  const [pLabel, setPLabel] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pFeatures, setPFeatures] = useState<Set<string>>(new Set());
  const [chatMax, setChatMax] = useState('');
  const [chatPolicy, setChatPolicy] = useState<OveragePolicy>('BLOCK');
  const [smsMax, setSmsMax] = useState('');
  const [smsPolicy, setSmsPolicy] = useState<OveragePolicy>('BLOCK');

  const createPack = useMutation({
    mutationFn: () =>
      catalog.createPack({
        code: pCode,
        label: pLabel,
        priceMonthly: pPrice.trim() === '' ? null : Number(pPrice),
        currency: 'XOF',
        featureCodes: [...pFeatures],
        limits: [
          { limitType: 'CHAT', maxPerMonth: chatMax.trim() === '' ? null : Number(chatMax), overagePolicy: chatPolicy },
          { limitType: 'SMS', maxPerMonth: smsMax.trim() === '' ? null : Number(smsMax), overagePolicy: smsPolicy },
        ],
      }),
    onSuccess: () => {
      setPackOpen(false);
      setPCode(''); setPLabel(''); setPPrice(''); setPFeatures(new Set());
      setChatMax(''); setChatPolicy('BLOCK'); setSmsMax(''); setSmsPolicy('BLOCK');
      queryClient.invalidateQueries({ queryKey: ['admin-packs'] });
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Création impossible.'),
  });

  // ── Édition des fonctionnalités d'un pack ───────────────────────
  const [editPack, setEditPack] = useState<Pack | null>(null);
  const [editFeatures, setEditFeatures] = useState<Set<string>>(new Set());
  const updatePackFeatures = useMutation({
    mutationFn: () => catalog.updatePackFeatures(editPack!.code, [...editFeatures]),
    onSuccess: () => {
      setEditPack(null);
      queryClient.invalidateQueries({ queryKey: ['admin-packs'] });
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Mise à jour impossible.'),
  });

  function toggle(set: Set<string>, setter: (s: Set<string>) => void, code: string) {
    const next = new Set(set);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setter(next);
  }

  const packCols: Column<Pack>[] = [
    { key: 'pack', header: 'Pack', render: (p) => <div><strong>{p.label}</strong><div className="text-sm text-muted">{p.code}</div></div> },
    { key: 'prix', header: 'Prix', align: 'right', render: (p) => fmtXOF(p.priceMonthly) },
    { key: 'features', header: 'Fonctionnalités', render: (p) => `${p.featureCodes.length}` },
    {
      key: 'limites',
      header: 'Limites',
      render: (p) => (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {p.limits.map((l) => <Badge key={l.limitType} tone="neutral">{l.limitType}: {l.maxPerMonth === null ? '∞' : l.maxPerMonth}</Badge>)}
        </div>
      ),
    },
    { key: 'etat', header: 'État', render: (p) => <Badge tone={p.active ? 'success' : 'neutral'}>{p.active ? 'Actif' : 'Inactif'}</Badge> },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (p) => (
        <Button variant="ghost" size="sm" onClick={() => { setEditPack(p); setEditFeatures(new Set(p.featureCodes)); }}>
          Fonctionnalités
        </Button>
      ),
    },
  ];

  const featCols: Column<Feature>[] = [
    { key: 'feat', header: 'Fonctionnalité', render: (f) => <div><strong>{f.label}</strong><div className="text-sm text-muted">{f.code}</div></div> },
    { key: 'cat', header: 'Catégorie', render: (f) => <Badge tone="info">{f.category}</Badge> },
    { key: 'roles', header: 'Rôles', render: (f) => f.allowedRoles.join(', ') || '—' },
  ];

  return (
    <div>
      <PageHeader title="Abonnements & packs" subtitle="Catalogue des offres et des fonctionnalités de la plateforme." />

      {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, marginBottom: 12 }}>{error}</p> : null}

      <Card style={{ marginBottom: 16 }}>
        <CardHeader title="Packs" action={<Button variant="primary" size="sm" onClick={() => setPackOpen(true)}>+ Nouveau pack</Button>} />
        <StateView loading={packsQuery.isLoading} error={packsQuery.error} empty={packsQuery.data?.length === 0} emptyLabel="Aucun pack.">
          <Table columns={packCols} rows={packsQuery.data ?? []} rowKey={(p) => p.id} />
        </StateView>
      </Card>

      <Card>
        <CardHeader title="Fonctionnalités" action={<Button variant="primary" size="sm" onClick={() => setFeatOpen(true)}>+ Nouvelle fonctionnalité</Button>} />
        <StateView loading={featuresQuery.isLoading} error={featuresQuery.error} empty={featuresQuery.data?.length === 0} emptyLabel="Aucune fonctionnalité.">
          <Table columns={featCols} rows={featuresQuery.data ?? []} rowKey={(f) => f.id} />
        </StateView>
      </Card>

      {/* Sheet création fonctionnalité */}
      <Sheet
        title="Nouvelle fonctionnalité"
        open={featOpen}
        onClose={() => setFeatOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setFeatOpen(false)}>Annuler</Button>
            <Button variant="primary" loading={createFeature.isPending} disabled={!fCode.trim() || !fLabel.trim() || fRoles.size === 0} onClick={() => createFeature.mutate()}>Créer</Button>
          </>
        }
      >
        <div className="flex-col gap-12">
          <Field label="Code" required><Input value={fCode} onChange={(e) => setFCode(e.target.value)} placeholder="MESSAGERIE_INTERNE" style={{ textTransform: 'uppercase' }} /></Field>
          <Field label="Libellé" required><Input value={fLabel} onChange={(e) => setFLabel(e.target.value)} placeholder="Messagerie interne" /></Field>
          <Field label="Catégorie"><Select value={fCat} onChange={(e) => setFCat(e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
          <Field label="Description"><Textarea rows={2} value={fDesc} onChange={(e) => setFDesc(e.target.value)} /></Field>
          <Field label="Rôles autorisés" required>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {ROLES.map((r) => (
                <label key={r} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input type="checkbox" checked={fRoles.has(r)} onChange={() => toggle(fRoles, setFRoles, r)} />{r}
                </label>
              ))}
            </div>
          </Field>
        </div>
      </Sheet>

      {/* Sheet création pack */}
      <Sheet
        title="Nouveau pack"
        open={packOpen}
        onClose={() => setPackOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPackOpen(false)}>Annuler</Button>
            <Button variant="primary" loading={createPack.isPending} disabled={!pCode.trim() || !pLabel.trim() || pFeatures.size === 0} onClick={() => createPack.mutate()}>Créer</Button>
          </>
        }
      >
        <div className="flex-col gap-12">
          <Field label="Code" required><Input value={pCode} onChange={(e) => setPCode(e.target.value)} placeholder="STANDARD" style={{ textTransform: 'uppercase' }} /></Field>
          <Field label="Libellé" required><Input value={pLabel} onChange={(e) => setPLabel(e.target.value)} placeholder="Standard" /></Field>
          <Field label="Prix mensuel (FCFA)" hint="Vide = gratuit"><Input type="number" min={0} value={pPrice} onChange={(e) => setPPrice(e.target.value)} /></Field>
          <Field label="Fonctionnalités incluses" required>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {(featuresQuery.data ?? []).map((f) => (
                <label key={f.code} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={pFeatures.has(f.code)} onChange={() => toggle(pFeatures, setPFeatures, f.code)} />
                  {f.label} <span className="text-muted">({f.code})</span>
                </label>
              ))}
            </div>
          </Field>
          <Field label="Limite CHAT / mois" hint="Vide = illimité">
            <div style={{ display: 'flex', gap: 8 }}>
              <Input type="number" min={0} value={chatMax} onChange={(e) => setChatMax(e.target.value)} style={{ maxWidth: 120 }} />
              <Select value={chatPolicy} onChange={(e) => setChatPolicy(e.target.value as OveragePolicy)}>{POLICIES.map((p) => <option key={p} value={p}>{POLICY_LABEL[p]}</option>)}</Select>
            </div>
          </Field>
          <Field label="Limite SMS / mois" hint="Vide = illimité">
            <div style={{ display: 'flex', gap: 8 }}>
              <Input type="number" min={0} value={smsMax} onChange={(e) => setSmsMax(e.target.value)} style={{ maxWidth: 120 }} />
              <Select value={smsPolicy} onChange={(e) => setSmsPolicy(e.target.value as OveragePolicy)}>{POLICIES.map((p) => <option key={p} value={p}>{POLICY_LABEL[p]}</option>)}</Select>
            </div>
          </Field>
        </div>
      </Sheet>

      {/* Sheet édition des fonctionnalités d'un pack */}
      <Sheet
        title={editPack ? `Fonctionnalités — ${editPack.label}` : 'Fonctionnalités'}
        open={editPack !== null}
        onClose={() => setEditPack(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditPack(null)}>Annuler</Button>
            <Button variant="primary" loading={updatePackFeatures.isPending} onClick={() => updatePackFeatures.mutate()}>Enregistrer</Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {(featuresQuery.data ?? []).map((f) => (
            <label key={f.code} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input type="checkbox" checked={editFeatures.has(f.code)} onChange={() => toggle(editFeatures, setEditFeatures, f.code)} />
              {f.label} <span className="text-muted">({f.code})</span>
            </label>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
