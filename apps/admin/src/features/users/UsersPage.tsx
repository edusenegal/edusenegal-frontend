import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Field, Input, Segmented, Select, Sheet, StateView, Table, useConfirm, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { PlatformRole, PlatformUser, PlatformUserStatus } from '@/types/domain';

const STATUS_TONE = { active: 'success', invited: 'warning', suspended: 'danger' } as const;
const STATUS_LABEL = { active: 'Actif', invited: 'Invitation en attente', suspended: 'Suspendu' } as const;

export default function UsersPage() {
  const { platformUsers } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const usersQuery = useQuery({ queryKey: ['platform-users'], queryFn: () => platformUsers.list() });
  const rolesQuery = useQuery({ queryKey: ['platform-roles'], queryFn: () => platformUsers.listRoles() });

  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PlatformUserStatus>('all');

  // Invitation
  const [inviteOpen, setInviteOpen] = useState(false);
  const [iName, setIName] = useState('');
  const [iEmail, setIEmail] = useState('');
  const [iRole, setIRole] = useState('SUPPORT');
  const [iScope, setIScope] = useState('Plateforme');

  const invite = useMutation({
    mutationFn: () => platformUsers.invite({ name: iName, email: iEmail, role: iRole, scope: iScope }),
    onSuccess: () => {
      setInviteOpen(false);
      setIName(''); setIEmail(''); setIRole('SUPPORT'); setIScope('Plateforme');
      queryClient.invalidateQueries({ queryKey: ['platform-users'] });
      toast.success('Invitation envoyée.');
    },
    onError: () => toast.error('Invitation impossible.'),
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: PlatformUserStatus }) => platformUsers.setStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['platform-users'] });
      toast.success('Statut mis à jour.');
    },
    onError: () => toast.error('Action impossible.'),
  });

  const resetPwd = useMutation({
    mutationFn: (id: string) => platformUsers.resetPassword(id),
    onSuccess: () => toast.success('Mot de passe réinitialisé — e-mail envoyé à l’utilisateur.'),
    onError: () => toast.error('Réinitialisation impossible.'),
  });
  const remove = useMutation({
    mutationFn: (id: string) => platformUsers.remove(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['platform-users'] }); toast.success('Utilisateur supprimé.'); },
    onError: () => toast.error('Suppression impossible.'),
  });
  const [edit, setEdit] = useState<PlatformUser | null>(null);
  const [eForm, setEForm] = useState({ name: '', email: '', role: 'SUPPORT', scope: 'Plateforme' });
  const update = useMutation({
    mutationFn: () => platformUsers.update(edit!.id, eForm),
    onSuccess: () => { setEdit(null); queryClient.invalidateQueries({ queryKey: ['platform-users'] }); toast.success('Utilisateur mis à jour.'); },
    onError: () => toast.error('Mise à jour impossible.'),
  });
  function openEdit(u: PlatformUser) {
    setEForm({ name: u.name, email: u.email, role: u.role, scope: u.scope });
    setEdit(u);
  }
  async function onReset(u: PlatformUser) {
    const ok = await confirm({ title: 'Réinitialiser le mot de passe', message: `Envoyer un nouveau mot de passe à ${u.email} ?` });
    if (ok) resetPwd.mutate(u.id);
  }
  async function onDelete(u: PlatformUser) {
    const ok = await confirm({ title: 'Supprimer l’utilisateur', message: `Supprimer définitivement ${u.name} (${u.email}) ?`, danger: true });
    if (ok) remove.mutate(u.id);
  }

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (usersQuery.data ?? []).filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!term) return true;
      return `${u.name} ${u.email} ${u.scope} ${u.role}`.toLowerCase().includes(term);
    });
  }, [usersQuery.data, q, statusFilter]);

  async function onSuspend(u: PlatformUser) {
    const target = u.status === 'suspended' ? 'active' : 'suspended';
    const ok = await confirm({
      title: target === 'suspended' ? 'Suspendre l’utilisateur' : 'Réactiver l’utilisateur',
      message: `${u.name} (${u.email}) — confirmer ?`,
      danger: target === 'suspended',
    });
    if (ok) setStatus.mutate({ id: u.id, status: target });
  }

  const userCols: Column<PlatformUser>[] = [
    { key: 'nom', header: 'Utilisateur', render: (u) => <div><strong>{u.name}</strong><div className="text-sm text-muted">{u.email}</div></div> },
    { key: 'role', header: 'Rôle', render: (u) => <Badge tone="info">{u.role}</Badge> },
    { key: 'scope', header: 'Périmètre', render: (u) => u.scope },
    { key: 'statut', header: 'Statut', render: (u) => <Badge tone={STATUS_TONE[u.status]}>{STATUS_LABEL[u.status]}</Badge> },
    { key: 'last', header: 'Dernière activité', render: (u) => u.lastActive ?? '—' },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (u) => (
        <div className="flex items-center gap-8" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <Button variant="ghost" size="sm" onClick={() => openEdit(u)}>Modifier</Button>
          <Button variant="ghost" size="sm" loading={resetPwd.isPending && resetPwd.variables === u.id} onClick={() => onReset(u)}>Réinit. mot de passe</Button>
          <Button variant="ghost" size="sm" onClick={() => onSuspend(u)} loading={setStatus.isPending && setStatus.variables?.id === u.id}>
            {u.status === 'suspended' ? 'Réactiver' : 'Suspendre'}
          </Button>
          <Button variant="ghost" size="sm" loading={remove.isPending && remove.variables === u.id} onClick={() => onDelete(u)}>Supprimer</Button>
        </div>
      ),
    },
  ];

  const roleCols: Column<PlatformRole>[] = [
    { key: 'role', header: 'Rôle', render: (r) => <div><strong>{r.label}</strong><div className="text-sm text-muted">{r.code}</div></div> },
    { key: 'desc', header: 'Description', render: (r) => r.description },
    { key: 'perms', header: 'Permissions', render: (r) => <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{r.permissions.map((p) => <Badge key={p} tone="neutral">{p}</Badge>)}</div> },
    { key: 'count', header: 'Comptes', align: 'right', render: (r) => r.userCount },
  ];

  return (
    <div>
      <PageHeader
        title="Utilisateurs & rôles"
        subtitle="Comptes de la plateforme et de leurs périmètres."
        action={<Button variant="primary" onClick={() => setInviteOpen(true)}>+ Inviter un utilisateur</Button>}
      />

      <div style={{ marginBottom: 16 }}>
        <Segmented options={[{ value: 'users', label: 'Utilisateurs' }, { value: 'roles', label: 'Rôles & permissions' }]} value={tab} onChange={(v) => setTab(v)} />
      </div>

      {tab === 'users' ? (
        <Card>
          <div style={{ display: 'flex', gap: 12, padding: '12px 24px', flexWrap: 'wrap', alignItems: 'end' }}>
            <Field label="Rechercher"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, e-mail, école…" /></Field>
            <Field label="Statut">
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}>
                <option value="all">Tous</option>
                <option value="active">Actif</option>
                <option value="invited">Invitation en attente</option>
                <option value="suspended">Suspendu</option>
              </Select>
            </Field>
          </div>
          <StateView loading={usersQuery.isLoading} error={usersQuery.error} empty={filtered.length === 0} emptyLabel="Aucun utilisateur.">
            <Table columns={userCols} rows={filtered} rowKey={(u) => u.id} />
          </StateView>
        </Card>
      ) : (
        <Card>
          <CardHeader title="Rôles" />
          <StateView loading={rolesQuery.isLoading} error={rolesQuery.error} empty={rolesQuery.data?.length === 0}>
            <Table columns={roleCols} rows={rolesQuery.data ?? []} rowKey={(r) => r.code} />
          </StateView>
        </Card>
      )}

      <Sheet
        title="Modifier l’utilisateur"
        open={edit !== null}
        onClose={() => setEdit(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEdit(null)}>Annuler</Button>
            <Button variant="primary" loading={update.isPending} disabled={!eForm.name.trim() || !eForm.email.trim()} onClick={() => update.mutate()}>Enregistrer</Button>
          </>
        }
      >
        <div className="flex-col gap-12">
          <Field label="Nom complet" required><Input value={eForm.name} onChange={(e) => setEForm({ ...eForm, name: e.target.value })} /></Field>
          <Field label="E-mail" required><Input type="email" value={eForm.email} onChange={(e) => setEForm({ ...eForm, email: e.target.value })} /></Field>
          <Field label="Rôle">
            <Select value={eForm.role} onChange={(e) => setEForm({ ...eForm, role: e.target.value })}>
              <option value="SUPER_ADMIN">Super administrateur</option>
              <option value="SUPPORT">Support</option>
              <option value="BILLING">Facturation</option>
            </Select>
          </Field>
          <Field label="Périmètre"><Input value={eForm.scope} onChange={(e) => setEForm({ ...eForm, scope: e.target.value })} /></Field>
        </div>
      </Sheet>

      <Sheet
        title="Inviter un utilisateur"
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setInviteOpen(false)}>Annuler</Button>
            <Button variant="primary" loading={invite.isPending} disabled={!iName.trim() || !iEmail.trim()} onClick={() => invite.mutate()}>Envoyer l’invitation</Button>
          </>
        }
      >
        <div className="flex-col gap-12">
          <Field label="Nom complet" required><Input value={iName} onChange={(e) => setIName(e.target.value)} /></Field>
          <Field label="E-mail" required><Input type="email" value={iEmail} onChange={(e) => setIEmail(e.target.value)} /></Field>
          <Field label="Rôle">
            <Select value={iRole} onChange={(e) => setIRole(e.target.value)}>
              <option value="SUPER_ADMIN">Super administrateur</option>
              <option value="SUPPORT">Support</option>
              <option value="BILLING">Facturation</option>
            </Select>
          </Field>
          <Field label="Périmètre" hint="« Plateforme » ou le nom d’une école."><Input value={iScope} onChange={(e) => setIScope(e.target.value)} /></Field>
        </div>
      </Sheet>
    </div>
  );
}
