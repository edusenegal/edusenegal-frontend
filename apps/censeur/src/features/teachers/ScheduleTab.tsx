import { useQuery } from '@tanstack/react-query';
import { Badge, Button, Card, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { exportCsv } from '@/utils/format';
import type { ClassEvent, EventType, TeacherScheduleSlot } from '@/types/domain';

const SCHEDULE_DAYS: TeacherScheduleSlot['jour'][] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

const EVENT_TONE: Record<EventType, 'info' | 'warning' | 'danger' | 'neutral'> = {
  Devoir: 'info',
  Composition: 'warning',
  Examen: 'danger',
  'Conseil de classe': 'neutral',
};

/**
 * Emploi du temps du professeur dans cet établissement (lecture seule pour le
 * censeur/surveillant général) ET les évaluations qu'il a planifiées — devoirs,
 * examens, compositions. Données réelles via `teachers.getSchedule`
 * (`GET /timetables/teacher/{id}`) et `teachers.getPlannedEvaluations`
 * (`GET /exams/teacher/{id}`), schedule-service, toutes classes confondues.
 */
export function ScheduleTab({ teacherId }: { teacherId: string }) {
  const { teachers } = useServices();
  const query = useQuery({
    queryKey: ['teacher-schedule', teacherId],
    queryFn: () => teachers.getSchedule(teacherId),
  });
  const evalQuery = useQuery({
    queryKey: ['teacher-evaluations', teacherId],
    queryFn: () => teachers.getPlannedEvaluations(teacherId),
  });

  const byDay = new Map<string, TeacherScheduleSlot[]>();
  for (const slot of query.data ?? []) {
    const list = byDay.get(slot.jour) ?? [];
    list.push(slot);
    byDay.set(slot.jour, list);
  }
  for (const list of byDay.values()) list.sort((a, b) => a.heureDebut.localeCompare(b.heureDebut));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h3 style={{ fontSize: 14, margin: 0 }}>Emploi du temps hebdomadaire</h3>
          <Button
            variant="secondary"
            size="sm"
            disabled={(query.data?.length ?? 0) === 0}
            onClick={() => {
              const headers = ['Jour', 'Début', 'Fin', 'Classe', 'Matière', 'Salle', 'Remplaçant'];
              const data = (query.data ?? []).map((sl) => [
                sl.jour,
                sl.heureDebut,
                sl.heureFin,
                sl.classe,
                sl.matiere ?? '',
                sl.salle ?? '',
                sl.remplacant ?? '',
              ]);
              exportCsv('emploi_du_temps_enseignant.csv', headers, data);
            }}
          >
            Exporter (CSV)
          </Button>
        </div>
        <StateView
          loading={query.isLoading}
          error={query.error}
          empty={(query.data?.length ?? 0) === 0}
          emptyLabel="Aucun créneau dans l'emploi du temps de cet enseignant."
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
            {SCHEDULE_DAYS.map((day) => {
              const slots = byDay.get(day) ?? [];
              return (
                <Card key={day} padded>
                  <h4 style={{ fontSize: 13.5, margin: '0 0 8px', color: 'var(--color-text-muted)' }}>{day}</h4>
                  <div className="flex-col gap-8">
                    {slots.length === 0 ? (
                      <p style={{ fontSize: 12.5, color: 'var(--color-text-faint)' }}>Aucun cours.</p>
                    ) : (
                      slots.map((slot, i) => (
                        <div
                          key={i}
                          style={{
                            padding: '8px 10px',
                            border: '1px solid var(--color-border)',
                            borderRadius: 8,
                            background: 'var(--color-surface)',
                          }}
                        >
                          <div className="text-sm text-muted">
                            {slot.heureDebut} – {slot.heureFin}
                          </div>
                          <div style={{ fontWeight: 600 }}>{slot.matiere ?? 'Permanence'}</div>
                          <div style={{ fontSize: 12.5 }}>{slot.classe}</div>
                          {slot.salle ? (
                            <div className="text-xs text-faint">Salle {slot.salle}</div>
                          ) : null}
                          {slot.remplacant ? (
                            <div style={{ marginTop: 4 }}>
                              <Badge tone="warning">Remplacé par {slot.remplacant}</Badge>
                            </div>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </StateView>
      </section>

      <section>
        <h3 style={{ fontSize: 14, margin: '0 0 10px' }}>Évaluations planifiées</h3>
        <StateView
          loading={evalQuery.isLoading}
          error={evalQuery.error}
          empty={(evalQuery.data?.length ?? 0) === 0}
          emptyLabel="Aucune évaluation (devoir, examen, composition) planifiée par cet enseignant."
        >
          <div className="flex-col gap-8">
            {(evalQuery.data ?? []).map((ev: ClassEvent) => (
              <Card key={ev.id} padded>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <Badge tone={EVENT_TONE[ev.type]}>{ev.type}</Badge>
                  <strong style={{ fontSize: 14 }}>{ev.titre}</strong>
                  <span style={{ marginLeft: 'auto', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                    {ev.date} · {ev.heureDebut}–{ev.heureFin}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 4 }}>
                  {[ev.classe, ev.matiere, ev.salle ? `Salle ${ev.salle}` : null].filter(Boolean).join(' · ') || '—'}
                </div>
              </Card>
            ))}
          </div>
        </StateView>
      </section>
    </div>
  );
}
