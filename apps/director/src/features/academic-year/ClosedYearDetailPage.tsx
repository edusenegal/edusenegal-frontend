import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Segmented, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { fmtXOF } from '@/utils/format';
import type { NiveauReussite, YearResult } from '@/types/domain';
import styles from './ClosedYearDetailPage.module.css';

const MENTION_LABEL: Record<string, string> = {
  excellent: 'Excellent', tres_bien: 'Très bien', bien: 'Bien',
  assez_bien: 'Assez bien', passable: 'Passable', insuffisant: 'Insuffisant',
};
const DECISION_LABELS: Record<string, string> = {
  admis: 'Admis(e)', admis_exceptionnel: 'Admis(e) exceptionnel', redouble: 'Redouble', exclu: 'Exclu(e)',
};
const CHANNEL_LABEL: Record<string, string> = {
  WAVE: 'Wave', ORANGE_MONEY: 'Orange Money', CASH: 'Espèces',
  CHEQUE: 'Chèque', VIREMENT_BANCAIRE: 'Virement', BANK_CARD: 'Carte',
};
const CHANNEL_COLOR: Record<string, string> = {
  WAVE: 'var(--color-info)', ORANGE_MONEY: 'var(--color-warning)', CASH: 'var(--color-neutral)',
  CHEQUE: 'var(--brand-primary)', VIREMENT_BANCAIRE: 'var(--color-success)', BANK_CARD: 'var(--color-text-muted)',
};

const pct = (n: number) => `${Math.round(n * 10) / 10} %`;
const initials = (s: string) => s.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const mgTone = (m: number) => (m >= 12 ? styles.g : m >= 10 ? styles.a : styles.r);
function toneClass(t?: 'ok' | 'warn' | 'bad' | 'neutral') {
  return t === 'ok' ? styles.ok : t === 'warn' ? styles.warn : t === 'bad' ? styles.bad : t === 'neutral' ? styles.neutral : '';
}

type Tab = 'academique' | 'rh' | 'finances' | 'documents' | 'diplomes';

function Tile({ label, value, sub, feat }: { label: string; value: string; sub?: string; feat?: boolean }) {
  return (
    <div className={[styles.tile, feat ? styles.feat : ''].join(' ')}>
      <div className="k" style={{ fontSize: '10.5px', fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', opacity: feat ? 0.82 : 0.65 }}>{label}</div>
      <div className="v" style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 25, letterSpacing: '-.02em', marginTop: 7 }}>{value}</div>
      {sub ? <div className="d" style={{ fontSize: 12, marginTop: 3, opacity: 0.7 }}>{sub}</div> : null}
    </div>
  );
}

function Panel({ title, mini, children }: { title: string; mini?: string; children: ReactNode }) {
  return (
    <div className={styles.panel}>
      <div className={styles.phead}><h3>{title}</h3>{mini ? <span className={styles.mini}>{mini}</span> : null}</div>
      {children}
    </div>
  );
}

function Donut({ value, caption, legend }: { value: number; caption: string; legend?: { sw: string; label: string }[] }) {
  return (
    <div className={styles.donut}>
      <div className={styles.ring} style={{ ['--p' as string]: String(value) }}>
        <div className={styles.c}><b>{pct(value)}</b><span>{caption}</span></div>
      </div>
      {legend ? (
        <div className={styles.legend}>
          {legend.map((l, i) => (
            <div key={i} className={styles.li}><span className={styles.sw} style={{ background: l.sw }} />{l.label}</div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Bars({ rows }: { rows: { label: string; value: string; pct: number }[] }) {
  return (
    <div className={styles.bars}>
      {rows.map((r, i) => (
        <div key={i} className={styles.barrow}>
          <span className={styles.nm}>{r.label}</span>
          <span className={styles.track}><i style={{ width: `${Math.max(2, Math.min(100, r.pct))}%` }} /></span>
          <span className={styles.val}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

interface Chip { label: string; value: ReactNode; tone?: 'ok' | 'warn' | 'bad' | 'neutral'; mg?: number }
function Row({ avatar, rank, title, sub, chips, onClick, cta }: {
  avatar?: string; rank?: ReactNode; title: string; sub?: string; chips: Chip[]; onClick?: () => void; cta?: string;
}) {
  return (
    <div
      className={[styles.lrow, onClick ? styles.clickable : ''].join(' ')}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } } : undefined}
    >
      <div className={styles.lmain}>
        {rank !== undefined ? <span className={styles.rank}>{rank}</span> : avatar ? <span className={styles.av}>{avatar}</span> : null}
        <div className={styles.lnames}><span className={styles.ltitle}>{title}</span>{sub ? <span className={styles.lsub}>{sub}</span> : null}</div>
      </div>
      <div className={styles.lmeta}>
        {chips.map((c, i) => (
          <span key={i} className={styles.chip}>
            <i>{c.label}</i>
            {c.tone ? <span className={[styles.pill, toneClass(c.tone)].join(' ')}>{c.value}</span>
              : <b className={c.mg !== undefined ? mgTone(c.mg) : undefined}>{c.value}</b>}
          </span>
        ))}
      </div>
      {cta ? <span className={styles.cta}>{cta} →</span> : onClick ? (
        <svg className={styles.chev} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
      ) : <span />}
    </div>
  );
}

/**
 * Détail d'une année scolaire clôturée — design « dashboard » (B).
 * Onglets Académique · RH · Finances · Documents · Diplômés. Listes qui
 * deviennent des cards empilées en dessous de 620 px. Drill-down classe → élèves.
 */
export default function ClosedYearDetailPage() {
  const { yearId } = useParams<{ yearId: string }>();
  const navigate = useNavigate();
  const { school, bilanAnnuel, paymentConfig, classes, academicResults, students, teachers, leaves, signatures } = useServices();

  const [tab, setTab] = useState<Tab>('academique');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  const yearQuery = useQuery({
    queryKey: ['academic-years'],
    queryFn: () => school.listAcademicYears(),
    select: (all) => all.find((y) => y.id === yearId),
  });
  const year = yearQuery.data;

  const classesQuery = useQuery({
    queryKey: ['classes-by-year', yearId],
    queryFn: () => classes.listByYear(yearId!),
    enabled: Boolean(yearId),
  });
  const bilanQuery = useQuery({ queryKey: ['bilan-annuel'], queryFn: () => bilanAnnuel.getBilan(), enabled: tab === 'academique' });
  const yearResultsQuery = useQuery({
    queryKey: ['year-results-class', selectedClassId],
    queryFn: () => academicResults.getClassYearResults(selectedClassId!),
    enabled: tab === 'academique' && Boolean(selectedClassId),
  });
  const recoveryQuery = useQuery({ queryKey: ['school-recovery'], queryFn: () => paymentConfig.getSchoolRecovery(), enabled: tab === 'finances' });
  const teachersQuery = useQuery({ queryKey: ['teachers'], queryFn: () => teachers.list(), enabled: tab === 'rh' });
  const leavesQuery = useQuery({ queryKey: ['leaves'], queryFn: () => leaves.list(), enabled: tab === 'rh' });
  const signedDocsQuery = useQuery({ queryKey: ['signed-bulletins'], queryFn: () => signatures.listDocuments(), enabled: tab === 'documents' });
  const graduatesQuery = useQuery({ queryKey: ['graduates'], queryFn: () => academicResults.getGraduates(), enabled: tab === 'diplomes' });
  const expelledQuery = useQuery({ queryKey: ['expelled'], queryFn: () => students.getExpelled(), enabled: tab === 'diplomes' });

  const selectedClassName = useMemo(
    () => (classesQuery.data ?? []).find((c) => c.id === selectedClassId)?.name ?? '',
    [classesQuery.data, selectedClassId],
  );

  const b = bilanQuery.data;
  const rec = recoveryQuery.data;
  const channelRows = rec
    ? Object.entries(rec.byChannel).sort((a, b2) => b2[1] - a[1]).map(([canal, montant]) => ({ canal, montant }))
    : [];
  const channelTotal = channelRows.reduce((a, r) => a + r.montant, 0) || 1;

  return (
    <div>
      <PageHeader
        title={year ? `Bilan de l'année ${year.label}` : 'Année scolaire'}
        subtitle={year ? `${year.dateDebut} → ${year.dateFin} · Clôturée — lecture seule` : ''}
        action={<Button variant="ghost" onClick={() => navigate('/annee-scolaire')}>← Retour</Button>}
      />

      <div className={styles.tabsWrap}>
        <Segmented<Tab>
          options={[
            { value: 'academique', label: 'Académique' },
            { value: 'rh', label: 'RH' },
            { value: 'finances', label: 'Finances' },
            { value: 'documents', label: 'Documents' },
            { value: 'diplomes', label: 'Diplômés & Renvoyés' },
          ]}
          value={tab}
          onChange={(v) => { setTab(v); setSelectedClassId(null); }}
        />
      </div>

      {/* ── ACADÉMIQUE ── */}
      {tab === 'academique' ? (
        <StateView loading={bilanQuery.isLoading} error={bilanQuery.error}>
          {b ? (
            <>
              <div className={styles.kpis}>
                <Tile feat label="Effectif" value={String(b.effectif.valeurActuelle)} sub="élèves" />
                <Tile label="Taux de réussite" value={pct(b.tauxReussite.valeurActuelle)} />
                <Tile label="Moyenne générale" value={`${b.moyenneGenerale.valeurActuelle}/20`} />
                <Tile label="Présence" value={pct(b.tauxPresence.valeurActuelle)} />
                <Tile label="Mentions" value={String(b.mentions)} />
              </div>
              <div className={styles.grid2}>
                <Panel title="Réussite globale" mini="moyenne ≥ 10">
                  <Donut value={b.tauxReussite.valeurActuelle} caption="admis·es" legend={[
                    { sw: 'var(--brand-primary)', label: `Admis·es — ${pct(b.tauxReussite.valeurActuelle)}` },
                    { sw: 'var(--color-surface-muted)', label: 'Échec / redoublement' },
                    { sw: 'var(--color-warning)', label: `Présence — ${pct(b.tauxPresence.valeurActuelle)}` },
                  ]} />
                </Panel>
                {b.reussiteParNiveau.length ? (
                  <Panel title="Réussite par niveau">
                    <Bars rows={(b.reussiteParNiveau as NiveauReussite[]).map((n) => ({ label: n.niveau, value: pct(n.taux), pct: n.taux }))} />
                  </Panel>
                ) : <div />}
              </div>
            </>
          ) : null}

          <Panel title="Bilan par classe" mini={`${classesQuery.data?.length ?? 0} classes · clic = résultats`}>
            <StateView loading={classesQuery.isLoading} error={classesQuery.error} empty={classesQuery.data?.length === 0}>
              <div className={styles.list}>
                {(classesQuery.data ?? []).map((c) => (
                  <Row key={c.id} avatar={initials(c.name)} title={c.name}
                    sub={`${c.effectif} élèves · capacité ${c.capacite}`}
                    chips={[
                      { label: 'Effectif', value: c.effectif },
                      { label: 'Remplissage', value: `${Math.round((c.effectif / Math.max(1, c.capacite)) * 100)} %`, tone: c.effectif / Math.max(1, c.capacite) > 0.95 ? 'warn' : 'ok' },
                    ]}
                    onClick={() => setSelectedClassId(c.id)} cta="Résultats" />
                ))}
              </div>
            </StateView>
          </Panel>

          {selectedClassId ? (
            <Panel title={`Résultats — ${selectedClassName}`}>
              <StateView loading={yearResultsQuery.isLoading} error={yearResultsQuery.error}
                empty={yearResultsQuery.data?.length === 0} emptyLabel="Aucun résultat annuel pour cette classe.">
                <div className={styles.list}>
                  {(yearResultsQuery.data ?? []).map((r: YearResult) => (
                    <Row key={r.id} rank={r.rangClasse} title={r.studentNom}
                      chips={[
                        { label: 'Moyenne', value: `${r.moyenneAnnuelle.toFixed(2)}`, mg: r.moyenneAnnuelle },
                        { label: 'Mention', value: MENTION_LABEL[r.mention] ?? r.mention },
                        { label: 'Décision', value: DECISION_LABELS[r.decision] ?? r.decision,
                          tone: r.decision === 'admis' || r.decision === 'admis_exceptionnel' ? 'ok' : r.decision === 'redouble' ? 'warn' : 'bad' },
                      ]}
                      onClick={() => navigate(`/resultats/eleve/${r.studentId}`)} cta="Bulletins" />
                  ))}
                </div>
              </StateView>
            </Panel>
          ) : null}
        </StateView>
      ) : null}

      {/* ── RH ── */}
      {tab === 'rh' ? (
        <>
          <Panel title="Enseignants">
            <StateView loading={teachersQuery.isLoading} error={teachersQuery.error} empty={teachersQuery.data?.length === 0}>
              <div className={styles.list}>
                {((teachersQuery.data ?? []) as any[]).map((t) => (
                  <Row key={t.id} avatar={initials(`${t.prenom ?? ''} ${t.nom}`)} title={`${t.prenom ?? ''} ${t.nom}`.trim()}
                    sub={t.subjects?.map((s: { nom: string }) => s.nom).join(', ') || 'Aucune matière'}
                    chips={[
                      { label: 'Statut', value: t.statut, tone: t.statut === 'actif' ? 'ok' : 'neutral' },
                      { label: 'Tél.', value: t.tel ?? '—' },
                    ]} />
                ))}
              </div>
            </StateView>
          </Panel>
          <Panel title="Congés & absences">
            <StateView loading={leavesQuery.isLoading} error={leavesQuery.error} empty={leavesQuery.data?.length === 0} emptyLabel="Aucun congé enregistré.">
              <div className={styles.list}>
                {((leavesQuery.data ?? []) as any[]).map((l) => (
                  <Row key={l.id} avatar={initials(l.staffName ?? '—')} title={l.staffName ?? '—'} sub={l.type}
                    chips={[
                      { label: 'Période', value: `${l.startDate} → ${l.endDate}` },
                      { label: 'Statut', value: l.status, tone: l.status === 'approuve' ? 'ok' : l.status === 'refuse' ? 'bad' : 'warn' },
                    ]} />
                ))}
              </div>
            </StateView>
          </Panel>
        </>
      ) : null}

      {/* ── FINANCES ── */}
      {tab === 'finances' ? (
        <StateView loading={recoveryQuery.isLoading} error={recoveryQuery.error}>
          {rec ? (
            <>
              <div className={styles.kpis}>
                <Tile feat label="Encaissé" value={fmtXOF(rec.totalCollectedFcfa)} />
                <Tile label="Attendu" value={fmtXOF(rec.totalExpectedFcfa)} />
                <Tile label="Reste à recouvrer" value={fmtXOF(rec.totalRemainingFcfa)} />
                <Tile label="Taux de recouvrement" value={pct(rec.collectionRate)} />
              </div>
              <div className={styles.grid2}>
                <Panel title="Recouvrement" mini="part encaissée">
                  <Donut value={rec.collectionRate} caption="encaissé" legend={[
                    { sw: 'var(--color-success)', label: `${rec.paidStudents} élèves soldés` },
                    { sw: 'var(--color-warning)', label: `${rec.overdueStudents} en retard` },
                    { sw: 'var(--color-neutral)', label: `${rec.pendingStudents} en attente` },
                  ]} />
                </Panel>
                <Panel title="Encaissements par canal" mini={fmtXOF(channelTotal)}>
                  {channelRows.length ? (
                    <>
                      <div className={styles.segbar}>
                        {channelRows.map((r) => (
                          <i key={r.canal} style={{ width: `${(r.montant / channelTotal) * 100}%`, background: CHANNEL_COLOR[r.canal] ?? 'var(--color-neutral)' }} />
                        ))}
                      </div>
                      <div className={styles.seglg}>
                        {channelRows.map((r) => (
                          <span key={r.canal} className={styles.li}>
                            <span className={styles.sw} style={{ background: CHANNEL_COLOR[r.canal] ?? 'var(--color-neutral)' }} />
                            {CHANNEL_LABEL[r.canal] ?? r.canal} · {fmtXOF(r.montant)}
                          </span>
                        ))}
                      </div>
                    </>
                  ) : <div className={styles.bars}>Aucun encaissement.</div>}
                </Panel>
              </div>
            </>
          ) : null}
        </StateView>
      ) : null}

      {/* ── DOCUMENTS ── */}
      {tab === 'documents' ? (
        <Panel title="Documents signés & cachetés">
          <StateView loading={signedDocsQuery.isLoading} error={signedDocsQuery.error} empty={signedDocsQuery.data?.length === 0} emptyLabel="Aucun document signé pour cette année.">
            <div className={styles.list}>
              {((signedDocsQuery.data ?? []) as any[]).map((d) => (
                <Row key={d.id} avatar={initials(d.cible ?? 'Doc')} title={d.cible ?? '—'} sub={d.type ?? 'Document'}
                  chips={[
                    { label: 'Action', value: d.action === 'CACHET' ? 'Cacheté' : 'Signé', tone: 'neutral' },
                    { label: 'Date', value: d.signedAt ?? '—' },
                  ]} />
              ))}
            </div>
          </StateView>
        </Panel>
      ) : null}

      {/* ── DIPLÔMÉS & RENVOYÉS ── */}
      {tab === 'diplomes' ? (
        <>
          <Panel title="Diplômés">
            <StateView loading={graduatesQuery.isLoading} error={graduatesQuery.error} empty={graduatesQuery.data?.length === 0} emptyLabel="Aucun diplômé enregistré pour cette année.">
              <div className={styles.list}>
                {((graduatesQuery.data ?? []) as YearResult[]).map((r) => (
                  <Row key={r.id} avatar={initials(r.studentNom)} title={r.studentNom}
                    chips={[
                      { label: 'Moyenne', value: r.moyenneAnnuelle.toFixed(2), mg: r.moyenneAnnuelle },
                      { label: 'Mention', value: r.diplomaMention ? (MENTION_LABEL[r.diplomaMention] ?? r.diplomaMention) : '—', tone: r.diplomaMention ? 'ok' : undefined },
                    ]} />
                ))}
              </div>
            </StateView>
          </Panel>
          <Panel title="Renvoyés">
            <StateView loading={expelledQuery.isLoading} error={expelledQuery.error} empty={expelledQuery.data?.length === 0} emptyLabel="Aucun élève renvoyé.">
              <div className={styles.list}>
                {(expelledQuery.data ?? []).map((s) => (
                  <Row key={s.id} avatar={initials(`${s.prenom} ${s.nom}`)} title={`${s.prenom} ${s.nom}`}
                    chips={[{ label: 'Classe', value: s.classe }]} />
                ))}
              </div>
            </StateView>
          </Panel>
        </>
      ) : null}
    </div>
  );
}
