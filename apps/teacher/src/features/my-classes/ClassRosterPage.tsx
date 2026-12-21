import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, Pager, Segmented, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { CahierDeTextePanel } from '@/features/cahier/CahierDeTextePanel';

const PAGE_SIZE = 12;
type Tab = 'eleves' | 'cahier';

function initials(prenom: string, nom: string): string {
  return `${(prenom[0] ?? '').toUpperCase()}${(nom[0] ?? '').toUpperCase()}`;
}

export default function ClassRosterPage() {
  const { classId = '' } = useParams();
  const navigate = useNavigate();
  const { myClasses } = useServices();

  const [tab, setTab] = useState<Tab>('eleves');
  const [page, setPage] = useState(0);

  const classesQuery = useQuery({ queryKey: ['my-classes'], queryFn: () => myClasses.list() });
  const rosterQuery = useQuery({ queryKey: ['roster', classId], queryFn: () => myClasses.roster(classId) });
  const classe = classesQuery.data?.find((c) => c.id === classId);

  const roster = rosterQuery.data ?? [];
  const totalPages = Math.max(1, Math.ceil(roster.length / PAGE_SIZE));
  const pageRows = roster.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div>
      <PageHeader
        title={classe ? `Classe — ${classe.nom}` : 'Classe'}
        subtitle="Élèves inscrits et cahier de texte de la classe."
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" size="sm" onClick={() => navigate('/notes/classe')}>Notes</Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/appel')}>Appel</Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/examens')}>Examens</Button>
          </div>
        }
      />

      <div style={{ marginBottom: 12 }}>
        <Segmented<Tab>
          options={[
            { value: 'eleves', label: roster.length ? `Élèves (${roster.length})` : 'Élèves' },
            { value: 'cahier', label: 'Cahier de texte' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'eleves' ? (
        <Card>
          <StateView
            loading={rosterQuery.isLoading}
            error={rosterQuery.error}
            empty={roster.length === 0}
            emptyLabel="Aucun élève inscrit."
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {pageRows.map((s, i) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 4px',
                    borderTop: i === 0 ? 'none' : '1px solid var(--color-border)',
                  }}
                >
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      background: 'color-mix(in srgb, var(--brand-primary) 14%, var(--color-surface))',
                      color: 'var(--brand-primary-strong)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12.5,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {initials(s.prenom, s.nom)}
                  </span>
                  <span style={{ fontSize: 14 }}>
                    {s.prenom} {s.nom}
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--color-text-faint)' }}>
                    #{page * PAGE_SIZE + i + 1}
                  </span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10 }}>
              <Pager page={page} totalPages={totalPages} totalElements={roster.length} onChange={setPage} />
            </div>
          </StateView>
        </Card>
      ) : (
        <CahierDeTextePanel classId={classId} />
      )}
    </div>
  );
}
