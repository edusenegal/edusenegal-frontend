import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Avatar, Button, Card, Segmented, Select, StateView, useConfirm } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import type { StaffStatus } from '@/types/domain';
import { PersonalDocumentsSection } from '@/components/documents/PersonalDocumentsSection';
import styles from './TeacherDetailPage.module.css';
import { RemunerationTab } from './RemunerationTab';
import { AdminResetPasswordSheet } from '@/features/auth/AdminResetPasswordSheet';
import { AbsencesTab } from './AbsencesTab';
import { ScheduleTab } from './ScheduleTab';

const STATUT_LABEL: Record<StaffStatus, string> = {
  actif: 'Actif',
  suspendu: 'Suspendu',
  transfere: 'Transféré',
  en_attente: 'En attente d’activation',
};

type Tab = 'profil' | 'classes' | 'emploi' | 'documents' | 'remuneration' | 'absences';

export default function TeacherDetailPage() {
  const { teacherId = '' } = useParams();
  const { teachers, classes, subjects } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('profil');
  const [pwdResetOpen, setPwdResetOpen] = useState(false);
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
      {/*
        Censeur/surveillant général : les informations de l'enseignant
        (nom, téléphone, e-mail, statut, matières) ne peuvent pas être
        modifiées depuis cette application — acte réservé à la direction.
        Pas de bouton « Modifier » ici, contrairement à l'espace directeur.
      */}
      <PageHeader
        title={t?.nom ?? '…'}
        subtitle={t ? `${(subjectNames(t.subjectIds, subjectList.data)) || 'Aucune matière'} · ${t.classes.join(', ') || 'Aucune classe'}` : undefined}
        action={
          <Button variant="secondary" onClick={() => setPwdResetOpen(true)} disabled={!t}>
            🔑 Mot de passe
          </Button>
        }
      />
      <AdminResetPasswordSheet
        open={pwdResetOpen}
        onClose={() => setPwdResetOpen(false)}
        userId={teacherId}
        userName={t?.nom}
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

                <h3 className={`${styles.sectionTitle} mt-lg`}>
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
