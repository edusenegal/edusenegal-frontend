import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, StateView, Table, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import type { SchoolTenant } from '@/types/domain';

const TYPE_LABEL: Record<string, string> = {
  PRIMAIRE: 'Primaire',
  PRIMARY: 'Primaire',
  COLLEGE: 'Collège',
  LYCEE: 'Lycée',
  UNIVERSITE: 'Université',
  UNIVERSITY: 'Université',
};

export default function SchoolsPage() {
  const { schools } = useServices();
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ['admin-schools'], queryFn: () => schools.list() });

  const columns: Column<SchoolTenant>[] = [
    {
      key: 'nom',
      header: 'Établissement',
      render: (s) => (
        <div>
          <strong>{s.name}</strong>
          <div className="text-sm text-muted">{s.indicatif}</div>
        </div>
      ),
    },
    { key: 'type', header: 'Type', render: (s) => (s.type ? TYPE_LABEL[s.type] ?? s.type : '—') },
    {
      key: 'ownership',
      header: 'Statut',
      render: (s) =>
        s.ownership ? (
          <Badge tone={s.ownership === 'PUBLIC' ? 'info' : 'neutral'}>
            {s.ownership === 'PUBLIC' ? 'Public' : 'Privé'}
          </Badge>
        ) : (
          '—'
        ),
    },
    { key: 'region', header: 'Région', render: (s) => [s.city, s.region].filter(Boolean).join(' · ') || '—' },
    {
      key: 'active',
      header: 'État',
      render: (s) => <Badge tone={s.active ? 'success' : 'warning'}>{s.active ? 'Active' : 'Suspendue'}</Badge>,
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (s) => (
        <Button variant="ghost" size="sm" onClick={() => navigate(`/ecoles/${s.id}`)}>
          Gérer →
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title="Écoles" subtitle="Registre des établissements de la plateforme SenÉtude." />
      <Card>
        <StateView
          loading={query.isLoading}
          error={query.error}
          onRetry={() => query.refetch()}
          empty={query.data?.length === 0}
          emptyLabel="Aucune école enregistrée."
        >
          <Table columns={columns} rows={query.data ?? []} rowKey={(s) => s.id} />
        </StateView>
      </Card>
    </div>
  );
}
