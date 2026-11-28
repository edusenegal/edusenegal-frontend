import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Field, Input, Pager, Select, Sheet, StateView, Table, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { SchoolTenant } from '@/types/domain';

const TYPE_LABEL: Record<string, string> = { PRIMAIRE: 'Primaire', PRIMARY: 'Primaire', COLLEGE: 'Collège', LYCEE: 'Lycée', UNIVERSITE: 'Université', UNIVERSITY: 'Université' };
const TYPES = ['PRIMAIRE', 'COLLEGE', 'LYCEE', 'UNIVERSITE'];
const PAGE_SIZE = 8;

export default function SchoolsPage() {
  const { schools } = useServices();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['admin-schools'], queryFn: () => schools.list() });

  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [page, setPage] = useState(1);

  // Création
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', type: 'LYCEE', ownership: 'PRIVE', region: '', city: '', phone: '', email: '', directorFirstName: '', directorLastName: '', directorPhone: '', directorEmail: '' });
  const create = useMutation({
    mutationFn: () => schools.create(f),
    onSuccess: () => {
      setOpen(false);
      setF({ name: '', type: 'LYCEE', ownership: 'PRIVE', region: '', city: '', phone: '', email: '', directorFirstName: '', directorLastName: '', directorPhone: '', directorEmail: '' });
      queryClient.invalidateQueries({ queryKey: ['admin-schools'] });
      toast.success('École créée.');
    },
    onError: () => toast.error('Création impossible.'),
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (query.data ?? []).filter((s) => {
      if (typeFilter !== 'all' && s.type !== typeFilter) return false;
      if (statusFilter === 'active' && !s.active) return false;
      if (statusFilter === 'suspended' && s.active) return false;
      if (!term) return true;
      return `${s.name} ${s.indicatif} ${s.city ?? ''} ${s.region ?? ''}`.toLowerCase().includes(term);
    });
  }, [query.data, q, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageSafe = Math.min(page, totalPages);
  const rows = filtered.slice((pageSafe - 1) * PAGE_SIZE, pageSafe * PAGE_SIZE);

  const columns: Column<SchoolTenant>[] = [
    { key: 'nom', header: 'Établissement', render: (s) => <div><strong>{s.name}</strong><div className="text-sm text-muted">{s.indicatif}</div></div> },
    { key: 'ville', header: 'Ville', render: (s) => [s.city, s.region].filter(Boolean).join(' · ') || '—' },
    { key: 'type', header: 'Type', render: (s) => (s.type ? TYPE_LABEL[s.type] ?? s.type : '—') },
    { key: 'plan', header: 'Formule', render: (s) => (s.plan ? <Badge tone="info">{s.plan}</Badge> : '—') },
    { key: 'users', header: 'Utilisateurs', align: 'right', render: (s) => s.userCount ?? '—' },
    { key: 'impayes', header: 'Impayés SenÉtude', align: 'right', render: (s) => (s.unpaidCount ? <Badge tone="danger">{s.unpaidCount}</Badge> : <Badge tone="success">0</Badge>) },
    { key: 'cree', header: 'Inscrit le', render: (s) => s.createdAt ?? '—' },
    { key: 'etat', header: 'État', render: (s) => <Badge tone={s.active ? 'success' : 'warning'}>{s.active ? 'Active' : 'Suspendue'}</Badge> },
    { key: 'action', header: '', align: 'right', render: (s) => <Button variant="ghost" size="sm" onClick={() => navigate(`/ecoles/${s.id}`)}>Gérer →</Button> },
  ];

  return (
    <div>
      <PageHeader
        title="Établissements"
        subtitle="Registre des écoles clientes de la plateforme."
        action={<Button variant="primary" onClick={() => setOpen(true)}>+ Nouvel établissement</Button>}
      />

      <Card>
        <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap', alignItems: 'end' }}>
          <Field label="Rechercher"><Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Nom, indicatif, ville…" /></Field>
          <Field label="Type">
            <Select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}>
              <option value="all">Tous</option>
              {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
            </Select>
          </Field>
          <Field label="État">
            <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as typeof statusFilter); setPage(1); }}>
              <option value="all">Tous</option>
              <option value="active">Active</option>
              <option value="suspended">Suspendue</option>
            </Select>
          </Field>
        </div>
        <StateView loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} empty={filtered.length === 0} emptyLabel="Aucun établissement ne correspond.">
          <Table columns={columns} rows={rows} rowKey={(s) => s.id} />
          <div style={{ padding: '8px 24px' }}>
            <Pager page={pageSafe} totalPages={totalPages} totalElements={filtered.length} onChange={setPage} />
          </div>
        </StateView>
      </Card>

      <Sheet
        title="Nouvel établissement"
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Annuler</Button>
            <Button variant="primary" loading={create.isPending} disabled={!f.name.trim()} onClick={() => create.mutate()}>Créer</Button>
          </>
        }
      >
        <div className="flex-col gap-12">
          <Field label="Nom de l’établissement" required><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Type">
            <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select>
          </Field>
          <Field label="Statut">
            <Select value={f.ownership} onChange={(e) => setF({ ...f, ownership: e.target.value })}>
              <option value="PUBLIC">Public</option>
              <option value="PRIVE">Privé</option>
            </Select>
          </Field>
          <div className="grid-2">
            <Field label="Région"><Input value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} /></Field>
            <Field label="Ville"><Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
          </div>
          <div className="grid-2">
            <Field label="Téléphone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="E-mail"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          </div>

          <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 12, marginTop: 4 }}>
            <strong style={{ fontSize: 13.5 }}>Directeur de l’établissement</strong>
            <p className="text-sm text-muted" style={{ margin: '2px 0 10px' }}>Un compte directeur est créé et invité par e-mail.</p>
            <div className="grid-2">
              <Field label="Prénom"><Input value={f.directorFirstName} onChange={(e) => setF({ ...f, directorFirstName: e.target.value })} /></Field>
              <Field label="Nom"><Input value={f.directorLastName} onChange={(e) => setF({ ...f, directorLastName: e.target.value })} /></Field>
            </div>
            <div className="grid-2">
              <Field label="Téléphone"><Input value={f.directorPhone} onChange={(e) => setF({ ...f, directorPhone: e.target.value })} /></Field>
              <Field label="E-mail"><Input type="email" value={f.directorEmail} onChange={(e) => setF({ ...f, directorEmail: e.target.value })} /></Field>
            </div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
