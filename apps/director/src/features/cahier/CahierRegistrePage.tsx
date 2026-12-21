import { useMemo, useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, DateInput, Field, Select, StateView, type BadgeTone } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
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
function printRegister(titleLine: string, rowsHtml: string): void {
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
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Cahier de texte</title><style>
    *{font-family:${SERIF};box-sizing:border-box;color:#111;}
    body{margin:18mm 14mm;}
    h1{font-size:16px;text-align:center;margin:0 0 2px;}
    .sub{text-align:center;font-size:12px;color:#444;margin:0 0 14px;}
    table{width:100%;border-collapse:collapse;font-size:11px;}
    th,td{border:1px solid #333;padding:6px 8px;vertical-align:top;text-align:left;}
    th{background:#eee;font-style:italic;}
    .lab{font-style:italic;text-decoration:underline;}
    .foot{display:flex;justify-content:space-between;font-style:italic;font-size:12px;margin-top:16px;}
    @page{margin:14mm;}
  </style></head><body>
    <h1>Cahier de texte</h1>
    <p class="sub">${escapeHtml(titleLine)}</p>
    <table>
      <thead><tr><th style="width:90px;">Classe</th><th style="width:96px;">Date et horaire</th><th>Activités et objectifs</th><th style="width:96px;">Signature</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div class="foot"><span>Observation(s) de l'inspecteur</span><span>Observation(s) du directeur</span></div>
  </body></html>`);
  doc.close();
  win.onafterprint = () => setTimeout(() => iframe.remove(), 800);
  setTimeout(() => { try { win.focus(); win.print(); } catch { iframe.remove(); } }, 200);
}

export default function CahierRegistrePage() {
  const { cahier, classes } = useServices();
  const [date, setDate] = useState(todayISO());
  const [classId, setClassId] = useState('');

  const classesQuery = useQuery({ queryKey: ['classes'], queryFn: () => classes.list() });
  const register = useQuery({
    queryKey: ['cahier-registre', date, classId],
    queryFn: () => cahier.listRegister(date, date, classId || undefined),
    enabled: date !== '',
  });

  const rows = register.data ?? [];
  const className = useMemo(() => {
    const map = new Map((classesQuery.data ?? []).map((c) => [c.id, c.name]));
    return (id: string, fallback: string | null) => map.get(id) ?? fallback ?? id;
  }, [classesQuery.data]);

  const titleLine = `${classId ? className(classId, null) : 'Toutes les classes'} — ${frDate(date)}`;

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
    printRegister(titleLine, rowsHtml);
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
        subtitle="Registre officiel du jour : contenu enseigné par classe et par séance, visa de la direction. Export PDF conforme."
        action={
          <Button variant="primary" disabled={rows.length === 0} onClick={download}>
            Télécharger le PDF du jour
          </Button>
        }
      />

      <Card padded style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
          <div style={{ width: 170 }}>
            <Field label="Jour">
              <DateInput value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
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
        <div style={{ fontFamily: SERIF, textAlign: 'center', padding: '6px 0 10px' }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Cahier de texte</div>
          <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>{titleLine}</div>
        </div>
        <StateView
          loading={register.isLoading}
          error={register.error}
          empty={rows.length === 0}
          emptyLabel="Aucune séance renseignée pour cette date."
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
                  <tr key={e.id}>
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
    </div>
  );
}
