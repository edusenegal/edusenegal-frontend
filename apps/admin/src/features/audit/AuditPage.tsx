import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, Field, Input, Sheet, StateView, Table, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import type { AuditEvent } from '@/types/domain';

export default function AuditPage() {
  const { audit } = useServices();
  const query = useQuery({ queryKey: ['audit'], queryFn: () => audit.listEvents() });
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState<AuditEvent | null>(null);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (query.data ?? []).filter((e) => !term || `${e.actor} ${e.action} ${e.target} ${e.schoolName ?? ''}`.toLowerCase().includes(term));
  }, [query.data, q]);

  const cols: Column<AuditEvent>[] = [
    { key: 'at', header: 'Date', render: (e) => <span style={{ whiteSpace: 'nowrap' }}>{e.at}</span> },
    { key: 'actor', header: 'Auteur', render: (e) => e.actor },
    { key: 'action', header: 'Action', render: (e) => <strong>{e.action}</strong> },
    { key: 'target', header: 'Cible', render: (e) => e.target },
    { key: 'ecole', header: 'École', render: (e) => e.schoolName ?? '—' },
    { key: 'action2', header: '', align: 'right', render: (e) => <Button variant="ghost" size="sm" onClick={() => setDetail(e)}>Détail</Button> },
  ];

  return (
    <div>
      <PageHeader title="Activité & audit" subtitle="Journal des actions d’administration." />
      <Card>
        <div style={{ display: 'flex', gap: 12, padding: '12px 24px', alignItems: 'end' }}>
          <Field label="Rechercher"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Auteur, action, école…" /></Field>
        </div>
        <StateView loading={query.isLoading} error={query.error} empty={filtered.length === 0} emptyLabel="Aucun événement.">
          <Table columns={cols} rows={filtered} rowKey={(e) => e.id} />
        </StateView>
      </Card>

      <Sheet title="Détail de l’événement" open={detail !== null} onClose={() => setDetail(null)}>
        {detail ? (
          <div className="flex-col gap-12" style={{ fontSize: 13.5 }}>
            <div>Date : <strong>{detail.at}</strong></div>
            <div>Auteur : <strong>{detail.actor}</strong></div>
            <div>Action : <strong>{detail.action}</strong></div>
            <div>Cible : <strong>{detail.target}</strong></div>
            <div>École : <strong>{detail.schoolName ?? '—'}</strong></div>
            <div style={{ padding: 12, border: '1px solid var(--color-border)', borderRadius: 10 }}>{detail.detail}</div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
