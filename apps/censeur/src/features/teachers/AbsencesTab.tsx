import { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Badge, Button, DateInput, Field, Select, StateView, Textarea, useConfirm } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { isoToFR, todayISO } from '@/utils/format';
import styles from './TeacherDetailPage.module.css';

/** Absences du personnel, saisies par la direction — alimentent le calcul d'une demande de paiement en mode "par jour". */
export function AbsencesTab({ teacherId }: { teacherId: string }) {
  const { staffAbsences } = useServices();
  const queryClient = useQueryClient();

  const confirm = useConfirm();
  const absences = useQuery({ queryKey: ['teacher-absences', teacherId], queryFn: () => staffAbsences.list(teacherId) });

  const [dateDebut, setDateDebut] = useState(todayISO());
  const [dateFin, setDateFin] = useState(todayISO());
  const [justifiee, setJustifiee] = useState(false);
  const [motif, setMotif] = useState('');

  const recordMutation = useMutation({
    mutationFn: () =>
      staffAbsences.record(teacherId, {
        dateDebut: isoToFR(dateDebut),
        dateFin: isoToFR(dateFin),
        justifiee,
        motif: motif.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher-absences', teacherId] });
      setMotif('');
      setJustifiee(false);
    },
  });

  const removeMutation = useMutation({
    mutationFn: (absenceId: string) => staffAbsences.remove(absenceId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['teacher-absences', teacherId] }),
  });

  return (
    <>
      <div className={styles.calHead}>
        <h3 className={styles.sectionTitle}>Enregistrer une absence</h3>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 'var(--space-md)' }}>
        <Field label="Du">
          <DateInput value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} />
        </Field>
        <Field label="Au">
          <DateInput value={dateFin} onChange={(e) => setDateFin(e.target.value)} />
        </Field>
        <Field label="Justifiée">
          <Select value={justifiee ? 'oui' : 'non'} onChange={(e) => setJustifiee(e.target.value === 'oui')}>
            <option value="non">Non justifiée</option>
            <option value="oui">Justifiée</option>
          </Select>
        </Field>
        <Field label="Motif (optionnel)">
          <Textarea rows={1} value={motif} onChange={(e) => setMotif(e.target.value)} />
        </Field>
        <Button variant="primary" loading={recordMutation.isPending} onClick={() => recordMutation.mutate()}>
          Enregistrer
        </Button>
      </div>

      <h3 className={styles.sectionTitle}>Absences enregistrées</h3>
      <StateView
        loading={absences.isLoading}
        error={absences.error}
        empty={(absences.data?.length ?? 0) === 0}
        emptyLabel="Aucune absence enregistrée pour cet enseignant."
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Du</th>
              <th>Au</th>
              <th>Statut</th>
              <th>Motif</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {absences.data?.map((a) => (
              <tr key={a.id}>
                <td className={styles.mono}>{a.dateDebut}</td>
                <td className={styles.mono}>{a.dateFin}</td>
                <td>
                  <Badge tone={a.justifiee ? 'success' : 'warning'}>{a.justifiee ? 'Justifiée' : 'Non justifiée'}</Badge>
                </td>
                <td>{a.motif ?? '—'}</td>
                <td className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => { void confirm({ title: 'Supprimer l’absence', message: 'Supprimer cette absence enregistrée ?', danger: true }).then((ok) => { if (ok) removeMutation.mutate(a.id); }); }}>
                    ✕
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </StateView>
    </>
  );
}
