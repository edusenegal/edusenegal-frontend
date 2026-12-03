import { Navigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card, StatTile, Table, Badge, type Column } from '@/components/ui';
import { useYearStore } from '@/stores/year.store';
import { CLOSED_YEAR_FINANCE, type ClosedYearArrear, type ClosedYearBreakdownItem } from '@/data/closed-year.mock';
import { fmtXOF } from '@/utils/format';
import styles from './ClosedYearFinancePage.module.css';

/**
 * Bilan financier d'une année scolaire clôturée (lecture seule, données mockées).
 *
 * Atteint via le sélecteur d'année de la Topbar. Donne au comptable la vue
 * d'ensemble de l'exercice passé : entrées, dépenses, solde net, reste à
 * recouvrer, répartition des flux et liste des élèves n'ayant pas soldé.
 */
export default function ClosedYearFinancePage() {
  const selected = useYearStore((s) => s.selected);
  const data = selected ? CLOSED_YEAR_FINANCE[selected.id] : undefined;

  // Pas d'année clôturée sélectionnée : rien à afficher ici.
  if (!selected || !data) return <Navigate to="/" replace />;

  const soldeNet = data.entrees - data.depenses;
  const encaisseScolarite = data.totalFacture - data.dus;
  const tauxRecouvrement = Math.round((encaisseScolarite / data.totalFacture) * 100);
  const maxEntree = Math.max(...data.entreesBreakdown.map((b) => b.montant));
  const maxDepense = Math.max(...data.depensesBreakdown.map((b) => b.montant));

  const columns: Column<ClosedYearArrear>[] = [
    { key: 'nom', header: 'Élève', render: (r) => <span className={styles.name}>{r.nom}</span> },
    { key: 'classe', header: 'Classe', render: (r) => r.classe },
    { key: 'du', header: 'Dû', align: 'right', render: (r) => fmtXOF(r.du) },
    { key: 'paye', header: 'Payé', align: 'right', render: (r) => fmtXOF(r.paye) },
    { key: 'reste', header: 'Reste', align: 'right', render: (r) => <strong className={styles.reste}>{fmtXOF(r.reste)}</strong> },
    {
      key: 'statut',
      header: 'Statut',
      render: (r) => <Badge tone={r.statut === 'impaye' ? 'danger' : 'warning'}>{r.statut === 'impaye' ? 'Impayé' : 'Partiel'}</Badge>,
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        title={`Bilan financier · ${data.yearLabel}`}
        subtitle={`Année clôturée · ${data.effectif} élèves · lecture seule`}
      />

      <div className={styles.kpis}>
        <StatTile label="Entrées (encaissées)" value={fmtXOF(data.entrees)} tone="success" />
        <StatTile label="Dépenses (sorties)" value={fmtXOF(data.depenses)} tone="warning" />
        <StatTile label="Solde net" value={fmtXOF(soldeNet)} delta={soldeNet >= 0 ? 'Excédent' : 'Déficit'} tone={soldeNet >= 0 ? 'success' : 'danger'} />
        <StatTile label="Reste à recouvrer" value={fmtXOF(data.dus)} delta={`${data.arrearsCount} élèves`} tone="danger" />
      </div>

      <div className={styles.rate}>
        <Card padded>
          <div className={styles.rateHead}>
            <span className={styles.rateLabel}>Taux de recouvrement de la scolarité</span>
            <span className={styles.ratePct}>{tauxRecouvrement}%</span>
          </div>
          <div className={styles.rateBar}>
            <span style={{ width: `${tauxRecouvrement}%` }} />
          </div>
          <div className={styles.rateFoot}>
            {fmtXOF(encaisseScolarite)} encaissés sur {fmtXOF(data.totalFacture)} facturés
          </div>
        </Card>
      </div>

      <div className={styles.cols}>
        <Breakdown title="Répartition des entrées" items={data.entreesBreakdown} total={data.entrees} max={maxEntree} tone="in" />
        <Breakdown title="Répartition des dépenses" items={data.depensesBreakdown} total={data.depenses} max={maxDepense} tone="out" />
      </div>

      <section className={styles.arrears}>
        <div className={styles.arrearsHead}>
          <h2 className={styles.h2}>Élèves n’ayant pas complété leur paiement</h2>
          <Badge tone="danger">{data.arrearsCount} élèves · {fmtXOF(data.dus)}</Badge>
        </div>
        <Card padded={false}>
          <Table columns={columns} rows={data.arrears} rowKey={(r) => r.id} />
        </Card>
        {data.arrears.length < data.arrearsCount ? (
          <p className={styles.more}>
            {data.arrears.length} élèves affichés sur {data.arrearsCount}.
          </p>
        ) : null}
      </section>
    </div>
  );
}

function Breakdown({
  title,
  items,
  total,
  max,
  tone,
}: {
  title: string;
  items: ClosedYearBreakdownItem[];
  total: number;
  max: number;
  tone: 'in' | 'out';
}) {
  return (
    <Card padded>
      <div className={styles.bkHead}>
        <h2 className={styles.h2}>{title}</h2>
        <span className={styles.bkTotal}>{fmtXOF(total)}</span>
      </div>
      <ul className={styles.bkList}>
        {items.map((it) => {
          const pct = Math.round((it.montant / total) * 100);
          return (
            <li key={it.label} className={styles.bkItem}>
              <div className={styles.bkRow}>
                <span className={styles.bkLabel}>{it.label}</span>
                <span className={styles.bkAmount}>{fmtXOF(it.montant)}</span>
              </div>
              <div className={styles.bkBar}>
                <span className={tone === 'in' ? styles.barIn : styles.barOut} style={{ width: `${Math.round((it.montant / max) * 100)}%` }} />
              </div>
              <span className={styles.bkPct}>{pct}%</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
