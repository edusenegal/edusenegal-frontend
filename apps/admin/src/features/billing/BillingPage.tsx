import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Field, Segmented, Select, Sheet, StatTile, StateView, Table, type Column } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { Invoice, Transaction, TxStatus } from '@/types/domain';

const TX_TONE = { reussi: 'success', echoue: 'danger', en_attente: 'warning' } as const;
const TX_LABEL = { reussi: 'Réussi', echoue: 'Échoué', en_attente: 'En attente' } as const;
const TYPE_LABEL = { abonnement: 'Abonnement', commission: 'Commission', module: 'Module' } as const;
const INV_TONE = { payee: 'success', impayee: 'danger', en_attente: 'warning' } as const;
const INV_LABEL = { payee: 'Payée', impayee: 'Impayée', en_attente: 'En attente' } as const;
const fmtXOF = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;

export default function BillingPage() {
  const { billing } = useServices();
  const txQuery = useQuery({ queryKey: ['transactions'], queryFn: () => billing.listTransactions() });
  const invQuery = useQuery({ queryKey: ['invoices'], queryFn: () => billing.listInvoices() });

  const [tab, setTab] = useState<'tx' | 'inv'>('tx');
  const [txStatus, setTxStatus] = useState<'all' | TxStatus>('all');
  const [invoice, setInvoice] = useState<Invoice | null>(null);

  const txs = txQuery.data ?? [];
  const counts = useMemo(() => ({
    reussi: txs.filter((t) => t.status === 'reussi').length,
    echoue: txs.filter((t) => t.status === 'echoue').length,
    en_attente: txs.filter((t) => t.status === 'en_attente').length,
  }), [txs]);
  const filteredTx = useMemo(() => txs.filter((t) => txStatus === 'all' || t.status === txStatus), [txs, txStatus]);

  const txCols: Column<Transaction>[] = [
    { key: 'ref', header: 'Référence', render: (t) => <div><strong>{t.ref}</strong><div className="text-sm text-muted">{t.date}</div></div> },
    { key: 'ecole', header: 'Établissement', render: (t) => t.schoolName },
    { key: 'type', header: 'Type', render: (t) => <Badge tone="neutral">{TYPE_LABEL[t.type]}</Badge> },
    { key: 'canal', header: 'Canal', render: (t) => t.method },
    { key: 'montant', header: 'Montant', align: 'right', render: (t) => fmtXOF(t.amountFcfa) },
    { key: 'statut', header: 'Statut', render: (t) => <Badge tone={TX_TONE[t.status]}>{TX_LABEL[t.status]}</Badge> },
  ];

  const invCols: Column<Invoice>[] = [
    { key: 'num', header: 'Facture', render: (i) => <div><strong>{i.number}</strong><div className="text-sm text-muted">{i.period}</div></div> },
    { key: 'ecole', header: 'Établissement', render: (i) => i.schoolName },
    { key: 'montant', header: 'Montant', align: 'right', render: (i) => fmtXOF(i.amountFcfa) },
    { key: 'statut', header: 'Statut', render: (i) => <Badge tone={INV_TONE[i.status]}>{INV_LABEL[i.status]}</Badge> },
    { key: 'action', header: '', align: 'right', render: (i) => <Button variant="ghost" size="sm" onClick={() => setInvoice(i)}>Voir</Button> },
  ];

  return (
    <div>
      <PageHeader title="Paiements & facturation" subtitle="Transactions SenÉtude Pay et factures des écoles (montants en FCFA)." />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
        <StatTile label="Réussis" value={String(counts.reussi)} tone="success" />
        <StatTile label="Échoués" value={String(counts.echoue)} tone="danger" />
        <StatTile label="En attente" value={String(counts.en_attente)} tone="warning" />
      </div>

      <div style={{ marginBottom: 16 }}>
        <Segmented options={[{ value: 'tx', label: 'Transactions' }, { value: 'inv', label: 'Factures' }]} value={tab} onChange={(v) => setTab(v)} />
      </div>

      {tab === 'tx' ? (
        <Card>
          <div style={{ display: 'flex', gap: 12, padding: '12px 24px', alignItems: 'end' }}>
            <Field label="Statut">
              <Select value={txStatus} onChange={(e) => setTxStatus(e.target.value as typeof txStatus)}>
                <option value="all">Tous</option>
                <option value="reussi">Réussi</option>
                <option value="echoue">Échoué</option>
                <option value="en_attente">En attente</option>
              </Select>
            </Field>
          </div>
          <StateView loading={txQuery.isLoading} error={txQuery.error} empty={filteredTx.length === 0} emptyLabel="Aucune transaction.">
            <Table columns={txCols} rows={filteredTx} rowKey={(t) => t.id} />
          </StateView>
        </Card>
      ) : (
        <Card>
          <StateView loading={invQuery.isLoading} error={invQuery.error} empty={invQuery.data?.length === 0} emptyLabel="Aucune facture.">
            <Table columns={invCols} rows={invQuery.data ?? []} rowKey={(i) => i.id} />
          </StateView>
        </Card>
      )}

      <Sheet
        title={invoice ? `Facture ${invoice.number}` : 'Facture'}
        open={invoice !== null}
        onClose={() => setInvoice(null)}
        footer={invoice ? <Button variant="primary" onClick={() => toast.info('Téléchargement simulé (prototype).')}>Télécharger le PDF</Button> : null}
      >
        {invoice ? (
          <div className="flex-col gap-12">
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13.5 }}>
              <span>Établissement : <strong>{invoice.schoolName}</strong></span>
              <span>Période : <strong>{invoice.period}</strong></span>
              <span>Émise le : <strong>{invoice.issuedAt}</strong></span>
              <span>Statut : <Badge tone={INV_TONE[invoice.status]}>{INV_LABEL[invoice.status]}</Badge></span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5 }}>
              <tbody>
                {invoice.lines.map((l, idx) => (
                  <tr key={idx} className="border-top">
                    <td style={{ padding: '8px 0' }}>{l.label}</td>
                    <td style={{ padding: '8px 0', textAlign: 'right', fontWeight: 600 }}>{fmtXOF(l.amountFcfa)}</td>
                  </tr>
                ))}
                <tr className="border-top">
                  <td style={{ padding: '10px 0', fontWeight: 700 }}>Total</td>
                  <td style={{ padding: '10px 0', textAlign: 'right', fontWeight: 700 }}>{fmtXOF(invoice.amountFcfa)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
