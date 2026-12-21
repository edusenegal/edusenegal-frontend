import { jsPDF } from 'jspdf';

/** Données d'une facture/reçu de paiement (mêmes champs que `PaymentReceipt`). */
export interface FactureData {
  schoolName: string;
  studentName: string;
  classe: string;
  matricule?: string | null;
  objet: string;
  echeance?: string | null;
  amountFcfa: number;
  channelLabel: string;
  reference: string;
  dateTime: string;
  statusLabel: string;
  anneeScolaire?: string | null;
}

function fcfa(n: number): string {
  return `${Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, ' ')} FCFA`;
}

/** Télécharge la facture au format PDF (A5), sans passer par la boîte d'impression. */
export function downloadFacturePdf(d: FactureData): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'portrait' });
  const W = doc.internal.pageSize.getWidth();
  const M = 12;
  let y = 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20, 20, 20);
  doc.text(d.schoolName || 'École', M, y);

  doc.setFontSize(12);
  doc.setTextColor(21, 122, 89);
  doc.text('FACTURE / REÇU', W - M, y, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  y += 5;
  doc.text(`N° ${d.reference}`, W - M, y, { align: 'right' });
  y += 4;
  doc.text(d.dateTime, W - M, y, { align: 'right' });

  y += 4;
  doc.setDrawColor(21, 122, 89);
  doc.setLineWidth(0.6);
  doc.line(M, y, W - M, y);
  y += 8;

  doc.setFontSize(8);
  doc.setTextColor(110, 110, 110);
  doc.text('Facturé à', M, y);
  y += 5;
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(d.studentName, M, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  y += 5;
  const idLine = [d.classe, d.matricule ? `Mat. ${d.matricule}` : ''].filter(Boolean).join('  ·  ');
  if (idLine) {
    doc.setTextColor(90, 90, 90);
    doc.text(idLine, M, y);
    y += 2;
  }

  y += 6;
  doc.setFontSize(9);
  const row = (label: string, value: string) => {
    doc.setTextColor(110, 110, 110);
    doc.text(label, M, y);
    doc.setTextColor(20, 20, 20);
    doc.text(value, W - M, y, { align: 'right' });
    y += 6;
  };
  row('Objet', d.objet);
  if (d.echeance) row('Échéance', d.echeance);
  row('Moyen de paiement', d.channelLabel);
  row('Référence', d.reference);
  row('Date', d.dateTime);
  if (d.anneeScolaire) row('Année scolaire', d.anneeScolaire);

  y += 2;
  doc.setFillColor(243, 244, 246);
  doc.rect(M, y, W - 2 * M, 14, 'F');
  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Montant payé', M + 3, y + 9);
  doc.setFontSize(14);
  doc.setTextColor(21, 122, 89);
  doc.text(fcfa(d.amountFcfa), W - M - 3, y + 9, { align: 'right' });
  y += 20;

  doc.setTextColor(20, 20, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Statut : ${d.statusLabel}`, M, y);
  y += 10;

  doc.setTextColor(140, 140, 140);
  doc.setFontSize(7);
  doc.text('Quittance électronique générée par SénÉtude. Ce document atteste du règlement ci-dessus.', M, y, {
    maxWidth: W - 2 * M,
  });

  const safeRef = (d.reference || 'recu').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'recu';
  doc.save(`recu_${safeRef}.pdf`);
}
