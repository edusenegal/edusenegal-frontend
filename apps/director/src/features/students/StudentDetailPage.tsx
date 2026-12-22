import { useEffect, useState, type ReactNode } from 'react';
import { fmtPct, fmtXOF } from '@/utils/format';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Field, PaymentChannelIcon, Select, Sheet, StateView, useConfirm } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import { toast } from '@/services/toast';
import type { Mention, StudentPayment } from '@/types/domain';
import { PaymentReceipt } from './PaymentReceipt';
import { CHANNEL_LABELS } from '@/features/payments/pricing';
import { PersonalDocumentsSection } from '@/components/documents/PersonalDocumentsSection';
import { StudentEditSheet } from './StudentEditSheet';
import { AdminResetPasswordSheet } from '@/features/auth/AdminResetPasswordSheet';
import { ParentsCard } from '@/features/students/ParentsCard';
import { StudentGradesTab } from './StudentGradesTab';
import styles from './StudentDetailPage.module.css';

const MENTION_LABEL: Record<Mention, string> = {
  insuffisant: 'Insuffisant',
  passable: 'Passable',
  assez_bien: 'Assez bien',
  bien: 'Bien',
  tres_bien: 'Très bien',
  excellent: 'Excellent',
};

const PAY_STATUS_LABEL: Record<string, string> = {
  COMPLETED: 'Payé', PENDING: 'En attente', PROCESSING: 'En cours',
  FAILED: 'Échoué', CANCELLED: 'Annulé', REFUNDED: 'Remboursé',
};
const PAY_STATUS_TONE: Record<string, 'success' | 'warning' | 'danger' | 'neutral'> = {
  COMPLETED: 'success', PENDING: 'warning', PROCESSING: 'warning',
  FAILED: 'danger', CANCELLED: 'neutral', REFUNDED: 'neutral',
};

const STATUS_TONE = { actif: 'success', suspendu: 'danger', transfere: 'neutral' } as const;
const STATUS_LABEL = { actif: 'Actif', suspendu: 'Suspendu', transfere: 'Transféré' } as const;

export default function StudentDetailPage() {
  const { studentId = '' } = useParams();
  const navigate = useNavigate();
  const { students, classes, academicResults, paymentConfig, school } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [editOpen, setEditOpen] = useState(false);
  const [pwdResetOpen, setPwdResetOpen] = useState(false);
  const [tab, setTab] = useState<'infos' | 'notes' | 'paiements'>('infos');
  // Assignation de classe (nouvelle demande direction) — un élève créé sans
  // classe depuis la liste « Élèves » (voir `StudentFormSheet`) se la voit
  // assigner ici, sans passer par l'assistant de transfert interne (prévu
  // pour déplacer un élève d'une classe VERS une autre, pas pour en poser
  // une première — voir `TransfersPage`).
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignClassId, setAssignClassId] = useState('');
  const [assignError, setAssignError] = useState<string | null>(null);

  const studentQuery = useQuery({ queryKey: ['student', studentId], queryFn: () => students.get(studentId) });
  const s = studentQuery.data;

  // Fin de cycle (CM2/3ème/Terminale) : saisie Diplômé/mention, à tout moment.
  const isTerminalClass = !!s && /terminale|\btle\b|cm2|3\s*[eè]me?|\b3e\b/i.test(s.classe ?? '');
  const [diplome, setDiplome] = useState(false);
  const [mention, setMention] = useState<Mention>('passable');
  const yearResultQuery = useQuery({
    queryKey: ['student-year-result', studentId],
    queryFn: () => academicResults.getStudentYearResult(studentId),
    enabled: !!s && isTerminalClass,
  });
  useEffect(() => {
    const yr = yearResultQuery.data;
    if (!yr) return;
    setDiplome(yr.diplome ?? false);
    if (yr.diplomaMention) setMention(yr.diplomaMention);
  }, [yearResultQuery.data]);
  const diplomaMutation = useMutation({
    mutationFn: () => academicResults.setDiploma(studentId, s?.classeId ?? '', { diplome, diplomaMention: diplome ? mention : null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-year-result', studentId] });
      toast.success(diplome ? `Diplôme enregistré — mention ${MENTION_LABEL[mention]}.` : 'Enregistré — élève non diplômé (redouble).');
    },
    onError: (err: unknown) => toast.error(err instanceof AppError ? err.message : "Impossible d'enregistrer le diplôme. Réessayez."),
  });

  // Données dynamiques de la fiche (demande explicite : plus de 0 figé).
  // Moyenne : academic-service (dernier semestre calculé — « — » si pas encore
  // disponible). Absences/retards : pointages réels (attendance-service).
  // Taux de paiement : payment-service (par élève).
  const marksQuery = useQuery({
    queryKey: ['student-marks', studentId],
    queryFn: () => students.getAttendanceMarks(studentId),
    enabled: !!s,
  });
  const averageQuery = useQuery({
    queryKey: ['student-average', studentId, s?.classeId ?? ''],
    queryFn: () => academicResults.getStudentAverage(studentId, s?.classeId ?? ''),
    enabled: !!s?.classeId,
  });
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const paymentsQuery = useQuery({
    queryKey: ['student-payments', studentId],
    queryFn: () => paymentConfig.getStudentPayments(studentId),
    enabled: !!s,
  });
  const schoolQuery = useQuery({ queryKey: ['school'], queryFn: () => school.getSchool() });
  const [receiptPmt, setReceiptPmt] = useState<StudentPayment | null>(null);

  const PRINT_CSS = `@media print {
    body { background: #fff !important; }
    body * { visibility: hidden !important; }
    #receipt-print, #receipt-print * { visibility: visible !important; }
    #receipt-print { position: fixed; left: 0; top: 0; width: 100%; padding: 24px 0; }
  }`;

  async function shareReceipt() {
    if (!receiptPmt || !s) return;
    const summary = [
      `Reçu SénÉtude — ${s.prenom} ${s.nom} (${s.classe})`,
      `${receiptPmt.period ?? 'Paiement'} · ${fmtXOF(receiptPmt.amountFcfa)}`,
      `${receiptPmt.paidDate ?? ''}${receiptPmt.reference ? ` · Réf ${receiptPmt.reference}` : ''}`,
    ].join('\n');
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Reçu de paiement', text: summary });
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(summary);
        toast.success('Détails du reçu copiés.');
      }
    } catch {
      /* partage annulé par l'utilisateur */
    }
  }
  const rateQuery = useQuery({
    queryKey: ['student-rate', studentId, s?.classeId ?? ''],
    queryFn: () => paymentConfig.getPaymentRatesForStudents([studentId], s?.classeId || undefined),
    enabled: !!s,
  });

  // Parents/tuteurs réels (noms + téléphones) — demande direction : la fiche
  // n'affichait qu'un décompte « N parent(s) lié(s) ». On lit ici chaque
  // compte PARENT rattaché (`parentIds`) pour montrer nom et téléphone.
  const parentsQuery = useQuery({
    queryKey: ['student-parents', studentId],
    queryFn: () => students.getParents(studentId),
    enabled: !!s,
  });

  const moyenneLabel = averageQuery.isLoading
    ? '…'
    : typeof averageQuery.data === 'number'
      ? `${averageQuery.data.toFixed(1)}/20`
      : '—';
  const absencesLabel = marksQuery.isLoading ? '…' : String(marksQuery.data?.absent ?? 0);
  const retardsLabel = marksQuery.isLoading ? '…' : String(marksQuery.data?.late ?? 0);
  const rate = rateQuery.data?.[studentId];
  const tauxLabel = rateQuery.isLoading ? '…' : typeof rate === 'number' ? `${fmtPct(rate)}%` : '—';

  const parents = parentsQuery.data ?? [];
  const parentsLabel: ReactNode = parentsQuery.isLoading
    ? '…'
    : parents.length > 0
      ? (
          <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 2, textAlign: 'right' }}>
            {parents.map((pt) => (
              <span key={pt.id}>
                {pt.prenom} {pt.nom} — {pt.tel}
              </span>
            ))}
          </span>
        )
      : s?.parent ?? '—';

  const classList = useQuery({ queryKey: ['classes'], queryFn: () => classes.list(), enabled: assignOpen });

  const assignMutation = useMutation({
    mutationFn: (classId: string) => classes.enroll(classId, studentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['students-page'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      queryClient.invalidateQueries({ queryKey: ['class', assignClassId] });
      setAssignOpen(false);
      setAssignClassId('');
      setAssignError(null);
    },
    onError: (err: unknown) => {
      setAssignError(err instanceof AppError ? err.message : "Impossible d'assigner cette classe.");
    },
  });

  function onAssign() {
    if (!assignClassId) {
      setAssignError('Choisissez une classe.');
      return;
    }
    setAssignError(null);
    assignMutation.mutate(assignClassId);
  }

  const removeMutation = useMutation({
    mutationFn: () => students.remove(studentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      // Même correction que `StudentFormSheet`/`StudentEditSheet`.
      queryClient.invalidateQueries({ queryKey: ['students-page'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      navigate('/eleves');
    },
  });

  async function onDelete() {
    if (!s) return;
    if (
      await confirm({
        title: 'Supprimer l’élève',
        message: `Supprimer ${s.prenom} ${s.nom} de l’établissement ? Cette action est définitive.`,
        danger: true,
      })
    ) {
      removeMutation.mutate();
    }
  }

  // Blocage / déblocage (demande explicite direction) : un compte bloqué ne
  // peut plus se connecter — un message dédié le lui indique à la tentative de
  // connexion (voir la passerelle + LoginPage). `statut === 'suspendu'` reflète
  // `accountStatus = SUSPENDED` côté backend.
  const blockMutation = useMutation({
    mutationFn: (blocked: boolean) => (blocked ? students.block(studentId) : students.unblock(studentId)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['students-page'] });
    },
  });

  const expelMutation = useMutation({
    mutationFn: () => students.expel(studentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', studentId] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['students-page'] });
    },
  });

  async function onToggleBlock() {
    if (!s) return;
    const willBlock = s.statut !== 'suspendu';
    const msg = willBlock
      ? `Bloquer ${s.prenom} ${s.nom} ? L’élève ne pourra plus se connecter tant qu’il n’est pas débloqué.`
      : `Débloquer ${s.prenom} ${s.nom} ? L’accès à son compte sera rétabli.`;
    if (await confirm({ title: willBlock ? 'Bloquer l’élève' : 'Débloquer l’élève', message: msg, danger: willBlock })) {
      blockMutation.mutate(willBlock);
    }
  }

  async function onExpel() {
    if (!s) return;
    const msg = `Renvoyer ${s.prenom} ${s.nom} ? L’élève sera exclu de l’établissement (renvoyé) et ne pourra plus se connecter. Il apparaîtra dans la liste des renvoyés de l’année.`;
    if (await confirm({ title: 'Renvoyer l’élève', message: msg, danger: true })) {
      expelMutation.mutate();
    }
  }

  function onTransfer() {
    if (!s) return;
    navigate('/transferts', { state: { studentId: s.id } });
  }

  return (
    <div>
      <button
        type="button"
        className={styles.back}
        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }}
        onClick={() => navigate(-1)}
      >
        ← Retour
      </button>
      <PageHeader
        title={s ? `${s.prenom} ${s.nom}` : '…'}
        subtitle={s ? `${s.classe} · ${STATUS_LABEL[s.statut]}` : undefined}
        action={
          <div className={styles.actions}>
            {s && !s.classeId ? (
              <Button variant="primary" onClick={() => setAssignOpen(true)}>
                + Assigner une classe
              </Button>
            ) : (
              <Button variant="secondary" onClick={onTransfer} disabled={!s}>
                ⇄ Transférer
              </Button>
            )}
            <Button variant="secondary" onClick={() => setEditOpen(true)} disabled={!s}>
              ✎ Modifier
            </Button>
            <Button variant="secondary" onClick={() => setPwdResetOpen(true)} disabled={!s}>
              🔑 Mot de passe
            </Button>
            <Button
              variant="secondary"
              onClick={onToggleBlock}
              disabled={!s}
              loading={blockMutation.isPending}
            >
              {s?.statut === 'suspendu' ? '✓ Débloquer' : '⊘ Bloquer'}
            </Button>
            <Button
              variant="secondary"
              onClick={onExpel}
              disabled={!s || s?.statut === 'transfere'}
              loading={expelMutation.isPending}
            >
              ⚠ Renvoyer
            </Button>
            <Button variant="ghost" onClick={onDelete} disabled={!s} loading={removeMutation.isPending}>
              ✕ Supprimer
            </Button>
          </div>
        }
      />

      <StateView loading={studentQuery.isLoading} error={studentQuery.error}>
        {s ? (
          <>
            <div className={styles.tabs} role="tablist" aria-label="Sections de la fiche">
              <button
                role="tab"
                aria-selected={tab === 'infos'}
                className={tab === 'infos' ? styles.tabOn : styles.tab}
                onClick={() => setTab('infos')}
              >
                Informations
              </button>
              <button
                role="tab"
                aria-selected={tab === 'notes'}
                className={tab === 'notes' ? styles.tabOn : styles.tab}
                onClick={() => setTab('notes')}
              >
                Notes
              </button>
              <button
                role="tab"
                aria-selected={tab === 'paiements'}
                className={tab === 'paiements' ? styles.tabOn : styles.tab}
                onClick={() => setTab('paiements')}
              >
                Reçus &amp; paiements
              </button>
            </div>

            {tab === 'notes' ? (
              <StudentGradesTab studentId={s.id} />
            ) : tab === 'paiements' ? (
              <Card>
                <div className={styles.body}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <strong>Reçus &amp; paiements</strong>
                  </div>
                  <StateView
                    loading={paymentsQuery.isLoading}
                    error={paymentsQuery.error ? 'Paiements indisponibles.' : null}
                    empty={(paymentsQuery.data ?? []).length === 0}
                    emptyLabel="Aucun paiement enregistré."
                  >
                    <div>
                      {(paymentsQuery.data ?? []).map((pmt: StudentPayment, i) => (
                        <div
                          key={pmt.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setReceiptPmt(pmt)}
                          style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: i === 0 ? 'none' : '1px solid var(--color-border)', cursor: 'pointer' }}
                        >
                          <PaymentChannelIcon channel={pmt.channel} size={28} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 600 }}>{pmt.period ?? '—'}</div>
                            <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                              {pmt.paidDate ? `Payé le ${pmt.paidDate}` : 'Non réglé'}
                              {pmt.reference ? ` · ${pmt.reference}` : ''}
                            </div>
                          </div>
                          <div style={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtXOF(pmt.amountFcfa)}</div>
                          <Badge tone={PAY_STATUS_TONE[pmt.status] ?? 'neutral'}>{PAY_STATUS_LABEL[pmt.status] ?? pmt.status}</Badge>
                          {pmt.receiptUrl ? (
                            <span onClick={(e) => e.stopPropagation()}>
                              <Button variant="ghost" size="sm" onClick={() => setReceiptUrl(pmt.receiptUrl)}>
                                Reçu
                              </Button>
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </StateView>
                </div>
              </Card>
            ) : (
              <>
                {isTerminalClass ? (
                  <Card>
                    <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ fontWeight: 600 }}>Diplôme de fin de cycle</div>
                      <p style={{ fontSize: 13, color: 'var(--color-text-muted)', margin: 0 }}>
                        Classe d'examen ({s.classe}). Renseignez le résultat de l'examen national (CFEE / BFEM / BAC).
                        Un élève non diplômé redouble, même avec une moyenne ≥ 10.
                      </p>
                      <Field label="Diplômé ?">
                        <Select value={diplome ? 'oui' : 'non'} onChange={(e) => setDiplome(e.target.value === 'oui')}>
                          <option value="non">Non</option>
                          <option value="oui">Oui</option>
                        </Select>
                      </Field>
                      {diplome ? (
                        <Field label="Mention">
                          <Select value={mention} onChange={(e) => setMention(e.target.value as Mention)}>
                            <option value="passable">Passable</option>
                            <option value="assez_bien">Assez bien</option>
                            <option value="bien">Bien</option>
                            <option value="tres_bien">Très bien</option>
                            <option value="excellent">Excellent</option>
                          </Select>
                        </Field>
                      ) : null}
                      {yearResultQuery.data ? (
                        <p style={{ fontSize: 12, color: 'var(--color-text-faint)', margin: 0 }}>
                          Dernier enregistrement :{' '}
                          <strong>
                            {yearResultQuery.data.diplome
                              ? `Diplômé${yearResultQuery.data.diplomaMention ? ` · mention ${MENTION_LABEL[yearResultQuery.data.diplomaMention]}` : ''}`
                              : 'Non diplômé (redouble)'}
                          </strong>
                        </p>
                      ) : null}
                      <div>
                        <Button
                          variant="primary"
                          loading={diplomaMutation.isPending}
                          disabled={!s.classeId}
                          onClick={() => diplomaMutation.mutate()}
                        >
                          Enregistrer le diplôme
                        </Button>
                        {!s.classeId ? (
                          <p style={{ fontSize: 12, color: 'var(--color-warning)', marginTop: 6 }}>
                            Cet élève n'est rattaché à aucune classe — impossible d'enregistrer un diplôme.
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </Card>
                ) : null}

                <Card>
                  <div className={styles.body}>
                    <div className={styles.rows}>
                      <Row k="Prénom" v={s.prenom} />
                      <Row k="Nom" v={s.nom} />
                      <Row k="Classe" v={s.classe} />
                      <Row k="Sexe" v={s.sexe === 'F' ? 'Féminin' : 'Masculin'} />
                      <Row k="Date de naissance" v={s.dateNaissance} />
                      <Row k="Parent / tuteur" v={parentsLabel} />
                      <Row k="Téléphone" v={s.tel} />
                      <Row k="Statut" v={<Badge tone={STATUS_TONE[s.statut]}>{STATUS_LABEL[s.statut]}</Badge>} />
                      <Row k="Moyenne" v={moyenneLabel} />
                      <Row k="Absences" v={absencesLabel} />
                      <Row k="Retards" v={retardsLabel} />
                      <Row k="Taux de paiement" v={tauxLabel} />
                    </div>
                  </div>
                </Card>

                <ParentsCard studentId={studentId} />

                <Card style={{ marginTop: 'var(--space-md)' }}>
                  <h3 style={{ margin: '0 0 4px', fontSize: 15 }}>Pièces personnelles</h3>
                  <p className={styles.muted} style={{ fontSize: 12.5, margin: '0 0 10px' }}>
                    CNI de l’élève, acte de naissance, CNI des parents.
                  </p>
                  <PersonalDocumentsSection ownerId={s.id} ownerType="eleve" />
                </Card>
              </>
            )}
          </>
        ) : null}
      </StateView>

      <StudentEditSheet open={editOpen} onClose={() => setEditOpen(false)} student={s ?? null} />
      <AdminResetPasswordSheet open={pwdResetOpen} onClose={() => setPwdResetOpen(false)} userId={studentId} userName={s ? `${s.prenom} ${s.nom}` : undefined} />

      <Sheet
        title="Assigner une classe"
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAssignOpen(false)}>
              Annuler
            </Button>
            <Button variant="primary" onClick={onAssign} loading={assignMutation.isPending}>
              Assigner
            </Button>
          </>
        }
      >
        <Field label="Classe" required>
          <Select value={assignClassId} onChange={(e) => setAssignClassId(e.target.value)}>
            <option value="">— Choisir une classe —</option>
            {classList.data?.map((c) => (
              <option key={c.id} value={c.id} disabled={c.effectif >= c.capacite}>
                {c.name} ({c.effectif}/{c.capacite}
                {c.effectif >= c.capacite ? ' — complète' : ''})
              </option>
            ))}
          </Select>
        </Field>
        {assignError ? <p className="form-error">{assignError}</p> : null}
      </Sheet>

      <Sheet title="Reçu de paiement" open={receiptPmt != null} onClose={() => setReceiptPmt(null)} width="lg">
        {receiptPmt && s ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <style>{PRINT_CSS}</style>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <Button variant="ghost" size="sm" onClick={() => void shareReceipt()}>
                Partager
              </Button>
              <Button variant="secondary" size="sm" onClick={() => window.print()}>
                Exporter en PDF
              </Button>
            </div>
            <div id="receipt-print" className="receipt-print-root" style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
              <PaymentReceipt
                variant="facture"
                data={{
                  schoolName: schoolQuery.data?.name ?? '',
                  studentName: `${s.prenom} ${s.nom}`,
                  classe: s.classe,
                  matricule: null,
                  objet: receiptPmt.period ?? '\u2014',
                  echeance:
                    receiptPmt.totalInstallments > 1
                      ? `${receiptPmt.installmentNumber} / ${receiptPmt.totalInstallments}`
                      : null,
                  amountFcfa: receiptPmt.amountFcfa,
                  channel: receiptPmt.channel,
                  channelLabel: receiptPmt.channel ? CHANNEL_LABELS[receiptPmt.channel] : '\u2014',
                  reference: receiptPmt.reference,
                  dateTime: receiptPmt.paidDate ?? '\u2014',
                  statusLabel: PAY_STATUS_LABEL[receiptPmt.status] ?? receiptPmt.status,
                  statusTone: PAY_STATUS_TONE[receiptPmt.status] ?? 'neutral',
                }}
              />
            </div>
            {receiptPmt.receiptUrl ? (
              <a
                href={receiptPmt.receiptUrl}
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: 13, color: 'var(--color-text-muted)', alignSelf: 'center' }}
              >
                Voir le reçu original
              </a>
            ) : null}
          </div>
        ) : null}
      </Sheet>

      <Sheet title="Reçu de paiement" open={receiptUrl != null} onClose={() => setReceiptUrl(null)} width="lg">
        {receiptUrl ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(receiptUrl) ? (
              <img src={receiptUrl} alt="Reçu" style={{ maxWidth: '100%', borderRadius: 8, border: '1px solid var(--color-border)' }} />
            ) : (
              <iframe src={receiptUrl} title="Reçu" style={{ width: '100%', height: '70vh', border: '1px solid var(--color-border)', borderRadius: 8 }} />
            )}
            <a href={receiptUrl} target="_blank" rel="noreferrer" download className="btn-download" style={{ alignSelf: 'flex-start' }}>
              Télécharger
            </a>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className={styles.row}>
      <span className={styles.muted}>{k}</span>
      <span>{v}</span>
    </div>
  );
}
