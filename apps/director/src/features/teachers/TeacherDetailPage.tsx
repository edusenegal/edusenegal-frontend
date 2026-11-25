import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Badge, Button, Card, DateInput, Field, Input, Segmented, Select, Sheet, StateView, Textarea, useConfirm } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import { buildDownloadFilename, downloadBlob, fmtXOF, isoToFR, todayISO, exportCsv } from '@/utils/format';
import type { ClassEvent, EventType, SalaryMode, SignedDocument, StaffStatus, Teacher, TeacherScheduleSlot } from '@/types/domain';
import { PersonalDocumentsSection } from '@/components/documents/PersonalDocumentsSection';
import { TeacherFormSheet } from './TeacherFormSheet';
import styles from './TeacherDetailPage.module.css';
import { RemunerationTab } from './RemunerationTab';
import { AbsencesTab } from './AbsencesTab';
import { ScheduleTab } from './ScheduleTab';

const STATUT_LABEL: Record<StaffStatus, string> = {
  actif: 'Actif',
  suspendu: 'Suspendu',
  transfere: 'Transféré',
  en_attente: 'En attente d’activation',
};

type Tab = 'profil' | 'classes' | 'emploi' | 'documents' | 'remuneration' | 'absences';

const SALARY_MODE_LABEL: Record<SalaryMode, string> = {
  fixe: 'Fixe (mensuel)',
  par_jour: 'Par jour travaillé',
  par_heure: 'Par heure',
};

export default function TeacherDetailPage() {
  const { teacherId = '' } = useParams();
  const navigate = useNavigate();
  const { teachers, classes, subjects } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('profil');
  const [editOpen, setEditOpen] = useState(false);
  const [classToAdd, setClassToAdd] = useState('');

  const teacherQuery = useQuery({ queryKey: ['teacher', teacherId], queryFn: () => teachers.get(teacherId) });
  const classList = useQuery({ queryKey: ['classes'], queryFn: () => classes.list() });
  const subjectList = useQuery({ queryKey: ['subjects'], queryFn: () => subjects.list() });
  const documents = useQuery({
    queryKey: ['teacher-documents', teacherId],
    queryFn: () => teachers.listDocuments(teacherId),
    enabled: tab === 'documents',
  });

  const t = teacherQuery.data;

  const addClassMutation = useMutation({
    mutationFn: (classId: string) => teachers.addClass(teacherId, classId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher', teacherId] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      setClassToAdd('');
    },
  });
  const removeClassMutation = useMutation({
    mutationFn: (classId: string) => teachers.removeClass(teacherId, classId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher', teacherId] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
    },
  });

  const availableClasses = (classList.data ?? []).filter((c) => !(t?.classes ?? []).includes(c.name));
  // `Teacher.classes` ne porte que des noms (voir son commentaire) — on
  // résout l'id de classe nécessaire aux routes `class-service` via la
  // liste complète des classes de l'école.
  const classIdByName = new Map((classList.data ?? []).map((c) => [c.name, c.id]));

  const tabs: { value: Tab; label: string }[] = [
    { value: 'profil', label: 'Profil' },
    { value: 'classes', label: 'Classes' },
    { value: 'emploi', label: 'Emploi du temps' },
    { value: 'documents', label: 'Documents' },
    { value: 'remuneration', label: 'Rémunération' },
    { value: 'absences', label: 'Absences' },
  ];

  return (
    <div>
      <Link to="/enseignants" className={styles.back}>
        ← Enseignants
      </Link>
      <PageHeader
        title={t?.nom ?? '…'}
        subtitle={t ? `${(subjectNames(t.subjectIds, subjectList.data)) || 'Aucune matière'} · ${t.classes.join(', ') || 'Aucune classe'}` : undefined}
        action={
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            ✎ Modifier
          </Button>
        }
      />

      <StateView loading={teacherQuery.isLoading} error={teacherQuery.error}>
        <Card>
          <Segmented<Tab> options={tabs} value={tab} onChange={setTab} />
          <div className={styles.body}>
            {tab === 'profil' && t ? (
              <div className={styles.rows}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 4 }}>
                  <Avatar name={t.nom} size="md" photoUrl={t.photoUrl} />
                  <div style={{ fontWeight: 600, fontSize: 16 }}>{t.nom}</div>
                </div>
                <Row k="Nom complet" v={t.nom} />
                <Row k="Matières" v={subjectNames(t.subjectIds, subjectList.data) || '—'} />
                <Row k="Téléphone" v={t.tel} />
                <Row k="E-mail" v={t.email} />
                <Row k="Statut" v={STATUT_LABEL[t.statut]} />
                <Row k="Classes" v={t.classes.join(', ') || 'Aucune'} />
              </div>
            ) : null}

            {tab === 'classes' ? (
              <>
                <p className={styles.hint}>
                  Les classes de cet enseignant se gèrent uniquement depuis cette liste — choisissez une classe existante de
                  l’établissement pour l’ajouter.
                </p>
                <div className={styles.classList}>
                  {(t?.classes ?? []).length === 0 ? (
                    <p className={styles.muted}>Aucune classe assignée pour le moment.</p>
                  ) : (
                    t?.classes.map((cn) => (
                      <div key={cn} className={styles.classRow}>
                        <strong>{cn}</strong>
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={removeClassMutation.isPending && removeClassMutation.variables === classIdByName.get(cn)}
                          onClick={() => {
                            const classId = classIdByName.get(cn);
                            if (!classId) return;
                            void confirm({ title: 'Retirer la classe', message: `Retirer ${cn} de cet enseignant ?`, danger: true }).then((ok) => { if (ok) removeClassMutation.mutate(classId); });
                          }}
                        >
                          ✕ Retirer
                        </Button>
                      </div>
                    ))
                  )}
                </div>
                <div className={styles.addRow}>
                  <Select id="tc-add-select" value={classToAdd} onChange={(e) => setClassToAdd(e.target.value)}>
                    <option value="">— Choisir une classe —</option>
                    {availableClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                  <Button
                    variant="secondary"
                    disabled={!classToAdd}
                    loading={addClassMutation.isPending}
                    onClick={() => addClassMutation.mutate(classToAdd)}
                  >
                    + Ajouter
                  </Button>
                </div>
              </>
            ) : null}

            {tab === 'emploi' ? <ScheduleTab teacherId={teacherId} /> : null}

            {tab === 'documents' ? (
              <>
                <div className={styles.calHead}>
                  <h3 className={styles.sectionTitle}>Documents administratifs</h3>
                  <Button variant="secondary" size="sm" onClick={() => navigate('/signatures')}>
                    🖊 Signer un document
                  </Button>
                </div>
                <StateView
                  loading={documents.isLoading}
                  error={documents.error}
                  empty={(documents.data?.length ?? 0) === 0}
                  emptyLabel="Aucun document signé pour cet enseignant pour le moment."
                >
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Série</th>
                        <th>Type</th>
                        <th>Date</th>
                        <th>Signataire</th>
                      </tr>
                    </thead>
                    <tbody>
                      {documents.data?.map((d) => (
                        <tr key={d.serie}>
                          <td className={styles.mono}>{d.serie}</td>
                          <td>{d.type}</td>
                          <td className={styles.mono}>{d.date}</td>
                          <td>{d.signataire}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </StateView>

                <h3 className={styles.sectionTitle} className="mt-lg">
                  Pièces personnelles
                </h3>
                <p className={styles.hint}>
                  CNI, diplôme, certification — distinct des documents administratifs signés ci-dessus.
                </p>
                <PersonalDocumentsSection ownerId={teacherId} ownerType="personnel" />
              </>
            ) : null}

            {tab === 'remuneration' && t ? <RemunerationTab teacherId={teacherId} teacher={t} /> : null}

            {tab === 'absences' ? <AbsencesTab teacherId={teacherId} /> : null}
          </div>
        </Card>
      </StateView>

      <TeacherFormSheet open={editOpen} onClose={() => setEditOpen(false)} teacher={t} />
    </div>
  );
}

/** Résout des ids `Subject` en noms affichables, dans l'ordre fourni. */
function subjectNames(subjectIds: string[], allSubjects: { id: string; nom: string }[] | undefined): string {
  if (!allSubjects) return '';
  const byId = new Map(allSubjects.map((sub) => [sub.id, sub.nom]));
  return subjectIds.map((id) => byId.get(id) ?? id).join(', ');
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className={styles.row}>
      <span className={styles.muted}>{k}</span>
      <span>{v}</span>
    </div>
  );
}

/**
 * Éditeur de salaire + historique des bulletins — un seul des trois montants
 * est pertinent selon `salaryMode` (même règle qu'`UpdateSalaryRequest`
 * côté backend) ; `teachers.updateSalary` revalide côté mock, mais on évite
 * déjà ici de soumettre les deux champs non pertinents.
 */
