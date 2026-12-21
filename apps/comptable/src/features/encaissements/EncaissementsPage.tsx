import { useMemo, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, Card, Field, DateInput, Input, Select, StateView, StatTile, Table, Sheet, PaymentChannelIcon, type Column, type BadgeTone } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { fmtXOF } from '@/utils/format';
import { exportRowsToXlsx } from '@/utils/xlsx';
import { downloadFacturePdf, type FactureData } from '@/utils/facturePdf';
import { toast } from '@/services/toast';
import { PaymentReceipt } from './PaymentReceipt';
import type { IncomeRow, PaymentChannel, PaymentTransactionStatus, PaymentType } from '@/types/domain';

const TYPE_LABEL: Record<PaymentType, string> = {
  inscription_seule: 'Inscription',
  mensuel: 'Mensuel',
  trimestriel: 'Trimestriel',
  annuel: 'Annuel',
  inscription_mensuel: 'Inscription + mensuel',
  inscription_trimestriel: 'Inscription + trimestriel',
  inscription_annuel: 'Inscription + annuel',
  bourse: 'Bourse',
};
const CHANNEL_LABEL: Record<PaymentChannel, string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  especes: 'Espèces',
  cheque: 'Chèque',
  virement_bancaire: 'Virement',
};
const TX_STATUS_LABEL: Record<PaymentTransactionStatus, string> = {
  en_attente: 'En attente',
  complete: 'Encaissé',
  echoue: 'Échoué',
  rembourse: 'Remboursé',
  en_retard: 'En retard',
};

const TX_STATUS_TONE: Record<PaymentTransactionStatus, BadgeTone> = {
  en_attente: 'warning',
  complete: 'success',
  echoue: 'danger',
  rembourse: 'neutral',
  en_retard: 'warning',
};

const PAGE_SIZE = 20;

/** Horodatage complet (jj/mm/aaaa hh:mm:ss). `paidDate` peut n'être qu'une date ;
 *  on retombe alors sur `createdAt`, qui porte l'heure précise. */
function fullDateTime(datePaiement: string | null, dateCreation: string | null): string {
  const dp = datePaiement ?? '';
  if (dp.includes(':')) return dp;
  const dc = dateCreation ?? '';
  return dc || dp || '—';
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
}

/** Ouvre la boîte d'impression du navigateur sur un document autonome
 *  (iframe caché) — permet « Enregistrer au format PDF ». Renvoie false si
 *  le navigateur a bloqué la fenêtre. */
function printReport(title: string, bodyHtml: string): boolean {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);
  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) { iframe.remove(); return false; }
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    *{font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;box-sizing:border-box;}
    body{margin:24px;color:#111;}
    h1{font-size:18px;margin:0 0 2px;}
    .sub{color:#555;font-size:12px;margin:0 0 16px;}
    table{width:100%;border-collapse:collapse;font-size:11px;}
    th,td{border:1px solid #e2e2e2;padding:6px 8px;text-align:left;vertical-align:top;}
    th{background:#f3f4f6;}
    .r{text-align:right;white-space:nowrap;}
    tfoot td{font-weight:700;background:#fafafa;}
  </style></head><body>${bodyHtml}</body></html>`);
  doc.close();
  win.onafterprint = () => setTimeout(() => iframe.remove(), 800);
  setTimeout(() => { try { win.focus(); win.print(); } catch { iframe.remove(); } }, 200);
  return true;
}

export default function EncaissementsPage() {
  const { payments, school } = useServices();
  const [type, setType] = useState<PaymentType | 'tous'>('tous');
  const [channel, setChannel] = useState<PaymentChannel | 'tous'>('tous');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [nom, setNom] = useState('');
  const [page, setPage] = useState(0);
  const [receiptRow, setReceiptRow] = useState<IncomeRow | null>(null);
  const schoolQuery = useQuery({ queryKey: ['school'], queryFn: () => school.getSchool() });

  const PRINT_CSS = `@media print {
    body { background: #fff !important; }
    body * { visibility: hidden !important; }
    #receipt-print, #receipt-print * { visibility: visible !important; }
    #receipt-print { position: fixed; left: 0; top: 0; width: 100%; padding: 24px 0; }
  }`;

  async function shareReceipt() {
    if (!receiptRow) return;
    const summary = [
      `Reçu SénÉtude — ${receiptRow.studentNom}`,
      `${receiptRow.period ?? TYPE_LABEL[receiptRow.type] ?? 'Paiement'} · ${fmtXOF(receiptRow.montantNetFcfa)}`,
      fullDateTime(receiptRow.datePaiement, receiptRow.dateCreation),
    ].join('\n');
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Reçu de paiement', text: summary });
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(summary);
        toast.success('Détails du reçu copiés.');
      }
    } catch {
      /* partage annulé */
    }
  }

  const filters = useMemo(
    () => ({
      type: type === 'tous' ? undefined : type,
      channel: channel === 'tous' ? undefined : channel,
      from: from || undefined,
      to: to || undefined,
      page,
      size: PAGE_SIZE,
    }),
    [type, channel, from, to, page],
  );

  const query = useQuery({
    queryKey: ['encaissements', filters],
    queryFn: () => payments.getIncomes(filters),
  });

  const rows = query.data?.content ?? [];
  const displayed = nom.trim()
    ? rows.filter((r) => r.studentNom.toLowerCase().includes(nom.trim().toLowerCase()))
    : rows;
  const totalPages = query.data?.totalPages ?? 0;
  const totalElements = query.data?.total ?? 0;
  const totalMontant = displayed.reduce((a, r) => a + r.montantNetFcfa, 0);

  /** Rassemble toutes les lignes correspondant aux filtres (pas seulement la
   *  page affichée). Repli sur la page courante si la requête échoue, puis
   *  applique le filtre « nom » côté client. */
  async function collectRows(): Promise<IncomeRow[]> {
    let list: IncomeRow[];
    try {
      const all = await payments.getIncomes({ ...filters, page: 0, size: 5000 });
      list = all.content ?? [];
    } catch {
      list = rows;
    }
    const term = nom.trim().toLowerCase();
    return term ? list.filter((r) => r.studentNom.toLowerCase().includes(term)) : list;
  }

  const exportMutation = useMutation({
    mutationFn: async () => {
      const list = await collectRows();
      if (list.length === 0) throw new Error('empty');
      const data = list.map((t) => ({
        Date: fullDateTime(t.datePaiement, t.dateCreation),
        Élève: t.studentNom,
        Matricule: t.matricule ?? '',
        Classe: t.classe,
        'Année scolaire': t.anneeScolaire,
        Type: TYPE_LABEL[t.type] ?? t.type,
        Période: t.period ?? '',
        Canal: CHANNEL_LABEL[t.canal] ?? t.canal,
        Référence: t.reference ?? '',
        'Montant brut (FCFA)': t.montantFcfa,
        'Remise bourse (FCFA)': t.remiseFcfa,
        'Montant net (FCFA)': t.montantNetFcfa,
        Statut: TX_STATUS_LABEL[t.statut],
      }));
      exportRowsToXlsx(`encaissements_${new Date().toISOString().slice(0, 10)}`, data, 'Encaissements');
    },
    onSuccess: () => toast.success('Export Excel généré.'),
    onError: () => toast.error('Rien à exporter avec ces filtres.'),
  });

  const pdfMutation = useMutation({
    mutationFn: async () => {
      const list = await collectRows();
      if (list.length === 0) throw new Error('empty');
      const total = list.reduce((a, r) => a + r.montantNetFcfa, 0);
      const parts = [
        type === 'tous' ? 'Tous types' : TYPE_LABEL[type],
        channel === 'tous' ? 'Tous canaux' : CHANNEL_LABEL[channel],
        from ? `du ${from}` : null,
        to ? `au ${to}` : null,
        nom.trim() ? `élève « ${nom.trim()} »` : null,
      ].filter(Boolean) as string[];
      const rowsHtml = list
        .map(
          (r) => `<tr>
            <td>${escapeHtml(fullDateTime(r.datePaiement, r.dateCreation))}</td>
            <td>${escapeHtml(r.studentNom)}</td>
            <td>${escapeHtml(r.matricule ?? '—')}</td>
            <td>${escapeHtml(r.classe)}</td>
            <td>${escapeHtml(TYPE_LABEL[r.type] ?? r.type)}</td>
            <td>${escapeHtml(CHANNEL_LABEL[r.canal] ?? r.canal)}</td>
            <td>${escapeHtml(r.reference ?? '—')}</td>
            <td class="r">${escapeHtml(fmtXOF(r.montantNetFcfa))}</td>
          </tr>`,
        )
        .join('');
      const body = `
        <h1>Encaissements — ${escapeHtml(schoolQuery.data?.name ?? '')}</h1>
        <p class="sub">${escapeHtml(parts.join(' · '))} · Édité le ${escapeHtml(new Date().toLocaleString('fr-FR'))}</p>
        <table>
          <thead><tr>
            <th>Date</th><th>Élève</th><th>Matricule</th><th>Classe</th>
            <th>Type</th><th>Canal</th><th>Référence</th><th class="r">Montant net</th>
          </tr></thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot><tr><td colspan="7">Total — ${list.length} encaissement(s)</td><td class="r">${escapeHtml(fmtXOF(total))}</td></tr></tfoot>
        </table>`;
      if (!printReport('Encaissements', body)) throw new Error('print');
    },
    onError: () => toast.error("Export PDF impossible (fenêtre d'impression bloquée)."),
  });

  const columns: Column<IncomeRow>[] = [
    { key: 'date', header: 'Date & heure', render: (t) => fullDateTime(t.datePaiement, t.dateCreation) },
    {
      key: 'eleve',
      header: 'Élève',
      render: (t) => (
        <span style={{ display: 'inline-flex', flexDirection: 'column' }}>
          <span>{t.studentNom}</span>
          <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>{t.classe}</span>
        </span>
      ),
    },
    { key: 'type', header: 'Type', render: (t) => TYPE_LABEL[t.type] ?? t.type },
    { key: 'periode', header: 'Période', render: (t) => t.period ?? '—' },
    {
      key: 'canal',
      header: 'Canal',
      render: (t) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <PaymentChannelIcon channel={t.canal} size={18} />
          {CHANNEL_LABEL[t.canal] ?? t.canal}
        </span>
      ),
    },
    { key: 'ref', header: 'Référence', render: (t) => t.reference ?? '—' },
    { key: 'montant', header: 'Montant net', align: 'right', render: (t) => fmtXOF(t.montantNetFcfa) },
  ];

  function reset() {
    setType('tous');
    setChannel('tous');
    setFrom('');
    setTo('');
    setNom('');
    setPage(0);
  }

  return (
    <div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 12 }}>
        <StatTile label="Encaissements (page)" value={String(displayed.length)} />
        <StatTile label="Total encaissé (page)" value={fmtXOF(totalMontant)} tone="success" />
        <StatTile label="Total (tous filtres)" value={String(totalElements)} />
      </div>
      <PageHeader
        title="Encaissements"
        subtitle="Paiements encaissés — filtrez par date, type ou canal, puis exportez la vue vers Excel."
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              variant="ghost"
              loading={pdfMutation.isPending}
              disabled={rows.length === 0}
              onClick={() => pdfMutation.mutate()}
            >
              Exporter PDF
            </Button>
            <Button
              variant="secondary"
              loading={exportMutation.isPending}
              disabled={rows.length === 0}
              onClick={() => exportMutation.mutate()}
            >
              Exporter Excel
            </Button>
          </div>
        }
      />

      <Card padded style={{ marginBottom: 12 }}>
        {/* Recherche en vedette (filtre le plus utilisé), puis filtres compacts. */}
        <Field label="Rechercher un élève">
          <Input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Rechercher un élève par nom…" />
        </Field>
        <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 150 }}>
            <Field label="Type">
              <Select value={type} onChange={(e) => { setType(e.target.value as PaymentType | 'tous'); setPage(0); }}>
                <option value="tous">Tous les types</option>
                {(Object.keys(TYPE_LABEL) as PaymentType[]).map((t) => (
                  <option key={t} value={t}>{TYPE_LABEL[t]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div style={{ flex: 1, minWidth: 150 }}>
            <Field label="Canal">
              <Select value={channel} onChange={(e) => { setChannel(e.target.value as PaymentChannel | 'tous'); setPage(0); }}>
                <option value="tous">Tous les canaux</option>
                {(Object.keys(CHANNEL_LABEL) as PaymentChannel[]).map((c) => (
                  <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div style={{ minWidth: 250 }}>
            <Field label="Période">
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <DateInput style={{ flex: 1, minWidth: 0 }} value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} />
                <span style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>→</span>
                <DateInput style={{ flex: 1, minWidth: 0 }} value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} />
              </div>
            </Field>
          </div>
          <Button variant="ghost" onClick={reset} style={{ marginLeft: 'auto' }}>Réinitialiser</Button>
        </div>
      </Card>



      <Card style={{ marginTop: 0 }}>
        <StateView loading={query.isLoading} error={query.error} empty={rows.length === 0} onRetry={() => query.refetch()}>
          <Table columns={columns} rows={displayed} rowKey={(t) => t.id} onRowClick={(t) => setReceiptRow(t)} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, fontSize: 13 }}>
            <span className="text-muted">
              {totalElements} encaissement(s) · page {page + 1} / {Math.max(1, totalPages)}
            </span>
            <div className="flex gap-8">
              <Button variant="ghost" size="sm" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                Précédent
              </Button>
              <Button variant="ghost" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
                Suivant
              </Button>
            </div>
          </div>
        </StateView>
      </Card>

      <Sheet title="Reçu de paiement" open={receiptRow != null} onClose={() => setReceiptRow(null)} width="lg">
        {receiptRow
          ? (() => {
              const factureData: FactureData = {
                schoolName: schoolQuery.data?.name ?? '',
                studentName: receiptRow.studentNom,
                classe: receiptRow.classe,
                matricule: receiptRow.matricule,
                objet: receiptRow.period ?? TYPE_LABEL[receiptRow.type] ?? '\u2014',
                echeance:
                  receiptRow.echeancesTotal > 1
                    ? `${receiptRow.echeanceNumero} / ${receiptRow.echeancesTotal}`
                    : null,
                amountFcfa: receiptRow.montantNetFcfa,
                channelLabel: CHANNEL_LABEL[receiptRow.canal] ?? receiptRow.canal,
                reference: receiptRow.reference ?? receiptRow.id.slice(0, 13).toUpperCase(),
                dateTime: fullDateTime(receiptRow.datePaiement, receiptRow.dateCreation),
                anneeScolaire: receiptRow.anneeScolaire,
                statusLabel: TX_STATUS_LABEL[receiptRow.statut] ?? receiptRow.statut,
              };
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <style>{PRINT_CSS}</style>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <Button variant="ghost" size="sm" onClick={() => void shareReceipt()}>
                      Partager
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => downloadFacturePdf(factureData)}>
                      Télécharger (PDF)
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => window.print()}>
                      Imprimer
                    </Button>
                  </div>
                  <div id="receipt-print" style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
                    <PaymentReceipt
                      variant="facture"
                      data={{
                        ...factureData,
                        channel: receiptRow.canal,
                        statusTone: TX_STATUS_TONE[receiptRow.statut] ?? 'neutral',
                      }}
                    />
                  </div>
                </div>
              );
            })()
          : null}
      </Sheet>
    </div>
  );
}
