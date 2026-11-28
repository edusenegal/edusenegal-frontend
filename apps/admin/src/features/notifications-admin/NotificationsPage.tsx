import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Segmented, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import type { PlatformNotification } from '@/types/domain';

const LEVEL_TONE = { info: 'info', warning: 'warning', danger: 'danger' } as const;
const LEVEL_LABEL = { info: 'Info', warning: 'Alerte', danger: 'Incident' } as const;

export default function NotificationsPage() {
  const { platformNotifications } = useServices();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['platform-notifications'], queryFn: () => platformNotifications.list() });
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['platform-notifications'] });
  const markRead = useMutation({ mutationFn: (id: string) => platformNotifications.markRead(id), onSuccess: invalidate });
  const markAll = useMutation({ mutationFn: () => platformNotifications.markAllRead(), onSuccess: invalidate });

  const items = useMemo(
    () => (query.data ?? []).filter((n) => filter === 'all' || !n.read),
    [query.data, filter],
  );
  const unread = (query.data ?? []).filter((n) => !n.read).length;

  function open(n: PlatformNotification) {
    if (!n.read) markRead.mutate(n.id);
    if (n.to) navigate(n.to);
  }

  return (
    <div>
      <PageHeader
        title="Notifications & incidents"
        subtitle={`${unread} non lue(s).`}
        action={<Button variant="secondary" disabled={unread === 0} loading={markAll.isPending} onClick={() => markAll.mutate()}>Tout marquer comme lu</Button>}
      />

      <div style={{ marginBottom: 16 }}>
        <Segmented options={[{ value: 'all', label: 'Toutes' }, { value: 'unread', label: `Non lues (${unread})` }]} value={filter} onChange={(v) => setFilter(v)} />
      </div>

      <Card>
        <StateView loading={query.isLoading} error={query.error} empty={items.length === 0} emptyLabel="Aucune notification.">
          <div style={{ padding: '4px 0' }}>
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => open(n)}
                style={{
                  display: 'flex', gap: 12, alignItems: 'flex-start', width: '100%', textAlign: 'left',
                  padding: '14px 24px', background: n.read ? 'none' : 'var(--color-bg-muted, rgba(79,70,229,0.06))',
                  border: 'none', borderBottom: '1px solid var(--color-border)', cursor: 'pointer', color: 'inherit',
                }}
              >
                <Badge tone={LEVEL_TONE[n.level]}>{LEVEL_LABEL[n.level]}</Badge>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: n.read ? 400 : 700, fontSize: 14 }}>{n.title}</div>
                  <div className="text-sm text-muted">{n.message}</div>
                  <div className="text-xs text-muted" style={{ marginTop: 2 }}>{n.at}</div>
                </div>
                {!n.read ? <span aria-label="non lu" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-primary, #4f46e5)', marginTop: 6 }} /> : null}
              </button>
            ))}
          </div>
        </StateView>
      </Card>
    </div>
  );
}
