import { useMemo, useState, type CSSProperties } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, DateInput, Field, Select, Sheet, StateView, Textarea, type BadgeTone } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { CahierEntry } from '@/types/cahier';

const SERIF = "Georgia, 'Times New Roman', 'Noto Serif', serif";

const VISA_LABEL: Record<CahierEntry['visaStatus'], string> = {
  EN_ATTENTE: 'À viser',
  VISE: 'Visé',
  OBSERVATION: 'Observation',
};
const VISA_TONE: Record<CahierEntry['visaStatus'], BadgeTone> = {
  EN_ATTENTE: 'warning',
  VISE: 'success',
  OBSERVATION: 'danger',
};
const DEVOIR_LABEL: Record<string, string> = {
  EXERCICE: 'Exercice',
  DEVOIR_MAISON: 'Devoir maison',
  LECTURE: 'Lecture',
  PROJET: 'Projet',
  AUTRE: 'Autre',
};

/** En-tête officiel : logo + nom de l'école, IA / IEF. */
interface RegisterHeader {
  schoolName: string;
  logoUrl: string | null;
  ia: string | null;
  ief: string | null;
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function frDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}
function devoirsText(e: CahierEntry): string {
  return e.devoirs
    .map((d) => `${d.enonce}${d.type ? ` (${DEVOIR_LABEL[d.type] ?? d.type})` : ''}${d.dateRemise ? ` — à rendre le ${d.dateRemise}` : ''}`)
    .join(' · ');
}

/** Impression du registre (document autonome, mise en forme officielle). */
function printRegister(titleLine: string, rowsHtml: string, header: RegisterHeader): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    iframe.remove();
    return;
  }
  const logoCell = header.logoUrl
    ? `<img src="${escapeHtml(header.logoUrl)}" alt="" style="max-height:52px;max-width:120px;object-fit:contain;" />`
    : '';
  const iaIef = [header.ia, header.ief].filter(Boolean).map((v) => escapeHtml(v as string)).join('<br>');
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Cahier de texte</title><style>
    *{font-family:${SERIF};box-sizing:border-box;color:#111;}
    body{margin:18mm 14mm;}
    .hdr{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;border-bottom:1px solid #333;padding-bottom:8px;}
    .hl{width:120px;}
    .hc{flex:1;text-align:center;}
    .hc .sn{font-size:15px;font-weight:bold;}
    .hc .ct{font-size:13px;font-weight:bold;margin-top:2px;}
    .hr{width:150px;text-align:right;font-size:11px;color:#333;}
    .sub{text-align:center;font-size:12px;color:#444;margin:8px 0 14px;}
    table{width:100%;border-collapse:collapse;font-size:11px;}
    th,td{border:1px solid #333;padding:6px 8px;vertical-align:top;text-align:left;}
    th{background:#eee;font-style:italic;}
    .lab{font-style:italic;text-decoration:underline;}
    .foot{display:flex;justify-content:space-between;font-style:italic;font-size:12px;margin-top:16px;}
    @page{margin:14mm;}
  </style></head><body>
    <div class="hdr">
      <div class="hl">${logoCell}</div>
      <div class="hc"><div class="sn">${escapeHtml(header.schoolName)}</div><div class="ct">Cahier de texte</div></div>
      <div class="hr">${iaIef}</div>
    </div>
    <p class="sub">${escapeHtml(titleLine)}</p>
    <table>
      <thead><tr><th style="width:90px;">Classe</th><th style="width:96px;">Date et horaire</th><th>Activités et objectifs</th><th style="width:96px;">Signature</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="foot"><span>Observation(s) de l'inspecteur</span><span>Observation(s) du directeur</span></div>
  </body></html>`);
  doc.close();
  win.onafterprint = () => setTimeout(() => iframe.remove(), 800);
  // Un logo distant (URL présignée) a besoin d'un court délai pour se charger
  // avant l'impression ; sans logo on imprime presque aussitôt.
  setTimeout(() => { try { win.focus(); win.print(); } catch { iframe.remove(); } }, header.logoUrl ? 600 : 200);
}

export default function CahierRegistrePage() {
  const { cahier, classes, school } = useServices();
  const queryClient = useQueryClient();
  const [date, setDate] = useState('');
  const [classId, setClassId] = useState('');
  const [selected, setSelected] = useState<CahierEntry | null>(null);
  const [observation, setObservation] = useState('');
  const [visaError, setVisaError] = useState<string | null>(null);

  // Le registre reste quotidien, mais on charge les 90 derniers jours en une
  // fois : on se positionne ainsi d'emblée sur le DERNIER jour qui a des
  // séances (sinon, par défaut sur « aujourd'hui », la page restait vide tant
  // qu'aucune séance n'était saisie le jour même) et on navigue de jour en jour.
  const rangeFrom = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const schoolQuery = useQuery({ queryKey: ['school'], queryFn: () => school.getSchool() });
  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classes.list() });
  const register = useQuery({
    queryKey: ['cahier-registre', classId],
    queryFn: () => cahier.listRegister(rangeFrom, todayISO(), classId || undefined),
  });

  const allRows = register.data ?? [];
  // Jours (du plus récent au plus ancien) ayant au moins une séance.
  const datesWithEntries = useMemo(
    () => Array.from(new Set(allRows.map((e) => e.date))).sort((a, b) => b.localeCompare(a)),
    [allRows],
  );
  const effectiveDate = date || datesWithEntries[0] || todayISO();
  const rows = useMemo(
    () => allRows.filter((e) => e.date === effectiveDate),
    [allRows, effectiveDate],
  );
  // Jour précédent / suivant QUI A des séances, pour une navigation utile.
  const idxInDates = datesWithEntries.indexOf(effectiveDate);
  const olderDate = idxInDates >= 0 && idxInDates < datesWithEntries.length - 1 ? datesWithEntries[idxInDates + 1] : null;
  const newerDate = idxInDates > 0 ? datesWithEntries[idxInDates - 1] : null;
  const className = useMemo(() => {
    const map = new Map((classesQuery.data ?? []).map((c) => [c.id, c.name]));
    return (id: string, fallback: string | null) => map.get(id) ?? fallback ?? id;
  }, [classesQuery.data]);

  const headerInfo: RegisterHeader = {
    schoolName: schoolQuery.data?.name ?? '',
    logoUrl: schoolQuery.data?.logoUrl ?? null,
    ia: schoolQuery.data?.ia ?? null,
    ief: schoolQuery.data?.ief ?? null,
  };

  const titleLine = `${classId ? className(classId, null) : 'Toutes les classes'} — ${frDate(effectiveDate)}`;

  // Visa depuis le registre : le superviseur/directeur/censeur clique une ligne,
  // consulte le détail et vise (ou renvoie en correction) sans quitter la page.
  const visaMutation = useMutation({
    mutationFn: ({ status }: { status: 'VISE' | 'OBSERVATION' }) =>
      cahier.visa(selected!.id, status, status === 'OBSERVATION' ? observation : undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cahier-registre'] });
      toast.success('Visa enregistré.');
      setSelected(null);
    },
    onError: () => setVisaError('Action impossible.'),
  });

  function openEntry(e: CahierEntry) {
    setSelected(e);
    setObservation(e.visaObservation ?? '');
    setVisaError(null);
  }
  function requestCorrection() {
    if (!observation.trim()) {
      setVisaError('Précisez l’observation à transmettre à l’enseignant.');
      return;
    }
    visaMutation.mutate({ status: 'OBSERVATION' });
  }

  function download() {
    const rowsHtml = rows
      .map((e) => {
        const activites = [
          `<span class="lab">Titre de la leçon :</span> ${escapeHtml(e.titre)}`,
          `<span class="lab">Activité :</span> ${escapeHtml(e.contenu)}`,
          e.devoirs.length ? `<span class="lab">Devoirs / support :</span> ${escapeHtml(devoirsText(e))}` : '',
          `<span class="lab">Enseignant :</span> ${escapeHtml(e.teacherName ?? '—')}`,
        ]
          .filter(Boolean)
          .join('<br>');
        return `<tr>
          <td><b>${escapeHtml(className(e.classId, e.className))}</b><br><span style="font-size:10px;">${escapeHtml(e.subjectName ?? '')}</span></td>
          <td>${escapeHtml(frDate(e.date))}${e.period ? `<br>${escapeHtml(e.period)}` : ''}</td>
          <td>${activites}</td>
          <td>${VISA_LABEL[e.visaStatus]}</td>
        </tr>`;
      })
      .join('');
    printRegister(titleLine, rowsHtml, headerInfo);
  }

  const th: CSSProperties = {
    fontFamily: SERIF,
    fontStyle: 'italic',
    fontSize: 12.5,
    textAlign: 'left',
    padding: '8px 10px',
    borderBottom: '1px solid var(--color-border-strong)',
    background: 'var(--color-surface-muted)',
  };
  const td: CSSProperties = {
    padding: '10px',
    borderBottom: '1px solid var(--color-border)',
    verticalAlign: 'top',
    fontSize: 13,
  };
  const lab: CSSProperties = { fontStyle: 'italic', textDecoration: 'underline', color: 'var(--color-text-muted)' };

  return (
    <div>
      <PageHeader
        title="Cahier de texte — Registre"
        subtitle="Registre officiel du jour : contenu enseigné par classe et par séance, visa de la direction. Cliquez une ligne pour viser. Export PDF conforme."
        action={
          <Button variant="primary" disabled={rows.length === 0} onClick={download}>
            Télécharger le PDF du jour
          </Button>
        }
      />

      <Card padded style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'end', gap: 6 }}>
            <Button variant="ghost" size="sm" disabled={!olderDate} onClick={() => olderDate && setDate(olderDate)}>‹ Préc.</Button>
            <div style={{ width: 170 }}>
              <Field label="Jour">
                <DateInput value={effectiveDate} onChange={(e) => setDate(e.target.value)} />
              </Field>
            </div>
            <Button variant="ghost" size="sm" disabled={!newerDate} onClick={() => newerDate && setDate(newerDate)}>Suiv. ›</Button>
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <Field label="Classe">
              <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">Toutes les classes</option>
                {(classesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </Card>

      <Card>
        {/* En-tête officiel : logo (gauche) · nom de l'école (centre) · IA / IEF (droite). */}
        <div style={{ fontFamily: SERIF, padding: '6px 0 10px', borderBottom: '1px solid var(--color-border)', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ width: 120, display: 'flex', alignItems: 'center' }}>
              {headerInfo.logoUrl ? (
                <img src={headerInfo.logoUrl} alt="" style={{ maxHeight: 54, maxWidth: 120, objectFit: 'contain' }} />
              ) : null}
            </div>
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{headerInfo.schoolName}</div>
              <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>Cahier de texte</div>
            </div>
            <div style={{ width: 150, textAlign: 'right', fontSize: 11.5, color: 'var(--color-text-muted)' }}>
              {headerInfo.ia ? <div>{headerInfo.ia}</div> : null}
              {headerInfo.ief ? <div>{headerInfo.ief}</div> : null}
            </div>
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', textAlign: 'center', marginTop: 6 }}>{titleLine}</div>
        </div>
        <StateView
          loading={register.isLoading}
          error={register.error}
          empty={rows.length === 0}
          emptyLabel="Aucune séance renseignée pour cette date (90 derniers jours chargés)."
          onRetry={() => register.refetch()}
        >
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ ...th, width: 150 }}>Classe</th>
                  <th style={{ ...th, width: 120 }}>Date et horaire</th>
                  <th style={th}>Activités et objectifs</th>
                  <th style={{ ...th, width: 110 }}>Signature</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr
                    key={e.id}
                    onClick={() => openEntry(e)}
                    style={{ cursor: 'pointer' }}
                    title="Voir le détail et viser"
                  >
                    <td style={td}>
                      <div style={{ fontWeight: 700 }}>{className(e.classId, e.className)}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{e.subjectName ?? ''}</div>
                    </td>
                    <td style={td}>
                      {frDate(e.date)}
                      {e.period ? <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>{e.period}</div> : null}
                    </td>
                    <td style={td}>
                      <div><span style={lab}>Titre de la leçon :</span> {e.titre}</div>
                      <div style={{ marginTop: 4 }}><span style={lab}>Activité :</span> {e.contenu}</div>
                      {e.devoirs.length ? (
                        <div style={{ marginTop: 4 }}><span style={lab}>Devoirs / support :</span> {devoirsText(e)}</div>
                      ) : null}
                      <div style={{ marginTop: 4 }}><span style={lab}>Enseignant :</span> {e.teacherName ?? '—'}</div>
                    </td>
                    <td style={td}>
                      <Badge tone={VISA_TONE[e.visaStatus]}>{VISA_LABEL[e.visaStatus]}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </StateView>
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 12.5, color: 'var(--color-text-muted)', display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
          <span>Observation(s) de l'inspecteur</span>
          <span>Observation(s) du directeur</span>
        </div>
      </Card>

      {/* Détail d'une séance + visa — ouvert en cliquant une ligne du registre. */}
      <Sheet
        title={selected ? `${selected.subjectName ?? 'Séance'} — ${frDate(selected.date)}` : 'Séance'}
        open={selected !== null}
        onClose={() => setSelected(null)}
        width="lg"
      >
        {selected ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="text-body text-muted" style={{ fontSize: 13 }}>
              {className(selected.classId, selected.className)}
              {selected.period ? ` · ${selected.period}` : ''}
              {selected.teacherName ? ` · ${selected.teacherName}` : ''}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <strong style={{ fontSize: 14 }}>{selected.titre}</strong>
              <Badge tone={VISA_TONE[selected.visaStatus]}>{VISA_LABEL[selected.visaStatus]}</Badge>
            </div>

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>Contenu</div>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13 }}>{selected.contenu}</p>
            </div>

            {selected.devoirs.length > 0 ? (
              <div>
                <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>Devoirs</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                  {selected.devoirs.map((d, i) => (
                    <li key={i}>
                      {d.enonce}
                      {d.type ? ` — ${DEVOIR_LABEL[d.type] ?? d.type}` : ''}
                      {d.dateRemise ? ` (à rendre le ${d.dateRemise})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {selected.locked ? (
              <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: 10, fontSize: 13 }}>
                <Badge tone="success">Visé</Badge> — séance verrouillée, plus de modification possible.
              </div>
            ) : (
              <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Field label="Observation (pour un renvoi en correction)">
                  <Textarea rows={2} value={observation} onChange={(e) => setObservation(e.target.value)} />
                </Field>
                {visaError ? <p style={{ color: 'var(--color-danger)', fontSize: 13, margin: 0 }}>{visaError}</p> : null}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button variant="primary" loading={visaMutation.isPending} onClick={() => visaMutation.mutate({ status: 'VISE' })}>
                    Viser (verrouiller)
                  </Button>
                  <Button variant="secondary" loading={visaMutation.isPending} onClick={requestCorrection}>
                    Renvoyer pour correction
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
