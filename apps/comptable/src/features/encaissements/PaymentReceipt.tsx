import type { CSSProperties } from 'react';
import { PaymentChannelIcon, type BadgeTone } from '@/components/ui';
import { fmtXOF } from '@/utils/format';
import type { PaymentChannel } from '@/types/domain';

export type ReceiptVariant = 'officiel' | 'ticket' | 'minimal' | 'facture';

export interface ReceiptData {
  schoolName: string;
  studentName: string;
  classe: string;
  matricule?: string | null;
  /** Objet du paiement : « Scolarité · 1er trimestre », « Inscription »… */
  objet: string;
  echeance?: string | null;
  amountFcfa: number;
  channel: PaymentChannel | null;
  channelLabel: string;
  reference?: string | null;
  dateTime: string;
  anneeScolaire?: string | null;
  statusLabel: string;
  statusTone: BadgeTone;
}

function Toque({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" aria-hidden="true" style={{ display: 'block' }}>
      <polygon fill="currentColor" points="36,13 59,23 36,33 13,23" />
      <path fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" d="M25 29v5q0 4 11 4q11 0 11-4v-5" />
      <path fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" d="M19 57v-9a6 6 0 0 1 12 0v9 M30.5 57v-9a6 6 0 0 1 12 0v9 M42 57v-9a6 6 0 0 1 12 0v9" />
      <line x1="15" y1="57" x2="58" y2="57" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function Wordmark({ color = 'var(--color-text)' }: { color?: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color }}>
      <Toque size={20} />
      <b style={{ fontWeight: 700, letterSpacing: '-.01em' }}>SénÉtude</b>
    </span>
  );
}

const card: CSSProperties = {
  background: 'var(--color-surface)',
  color: 'var(--color-text)',
  border: '1px solid var(--color-border)',
  fontSize: 13,
  width: '100%',
  maxWidth: 400,
  margin: '0 auto',
};

/* ---- 1 · Officiel ---- */
function Officiel(d: ReceiptData) {
  const row = (k: string, v: React.ReactNode) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, padding: '7px 0', borderBottom: '1px dotted var(--color-border)' }}>
      <span style={{ color: 'var(--color-text-muted)' }}>{k}</span>
      <span style={{ fontWeight: 600, textAlign: 'right' }}>{v}</span>
    </div>
  );
  return (
    <div style={{ ...card, borderRadius: 4 }}>
      <div style={{ textAlign: 'center', padding: '20px 20px 14px', borderBottom: '2px solid var(--color-text)' }}>
        <div style={{ display: 'inline-flex', justifyContent: 'center' }}><Wordmark /></div>
        <div style={{ fontWeight: 600, margin: '8px 0 2px' }}>{d.schoolName || '—'}</div>
        <div style={{ fontFamily: 'var(--font-display, inherit)', fontWeight: 600, letterSpacing: '.14em', textTransform: 'uppercase', fontSize: 12, marginTop: 10 }}>Reçu de paiement</div>
        {d.reference ? <div style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>N° {d.reference} · {d.dateTime}</div> : <div style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>{d.dateTime}</div>}
      </div>
      <div style={{ padding: '4px 20px' }}>
        {row('Élève', d.studentName)}
        {row('Classe', d.classe)}
        {d.matricule ? row('Matricule', d.matricule) : null}
        {row('Objet', d.objet)}
        {d.echeance ? row('Échéance', d.echeance) : null}
        {row('Canal', d.channelLabel)}
        {row('Statut', <span style={{ color: 'var(--color-success)' }}>{d.statusLabel}</span>)}
      </div>
      <div style={{ margin: '4px 20px 0', padding: '12px 14px', border: '1.5px solid var(--color-text)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', fontSize: 11 }}>Montant réglé</span>
        <span style={{ fontWeight: 700, fontSize: '1.3rem', fontVariantNumeric: 'tabular-nums' }}>{fmtXOF(d.amountFcfa)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', padding: '16px 20px', color: 'var(--color-text-muted)', fontSize: 10.5 }}>
        <div>Reçu généré par<br />SénÉtude · senetude.com</div>
        <div style={{ textAlign: 'center' }}><div style={{ width: 110, borderTop: '1px solid var(--color-border)', marginBottom: 3 }} />Cachet &amp; signature</div>
      </div>
    </div>
  );
}

/* ---- 2 · Ticket mobile ---- */
function Ticket(d: ReceiptData) {
  const row = (k: string, v: React.ReactNode) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 0' }}>
      <span style={{ color: 'var(--color-text-muted)' }}>{k}</span>
      <span style={{ fontWeight: 600, textAlign: 'right' }}>{v}</span>
    </div>
  );
  return (
    <div style={{ ...card, maxWidth: 320, borderRadius: 16, overflow: 'hidden' }}>
      <div style={{ background: 'var(--color-success)', color: '#fff', textAlign: 'center', padding: '20px 16px 16px' }}>
        <div style={{ width: 46, height: 46, borderRadius: '50%', background: 'rgba(255,255,255,.18)', display: 'grid', placeItems: 'center', margin: '0 auto 8px' }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
        <div style={{ fontWeight: 600 }}>{d.statusLabel}</div>
        <div style={{ fontWeight: 700, fontSize: '2rem', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>{fmtXOF(d.amountFcfa)}</div>
      </div>
      <div style={{ padding: '14px 18px 6px' }}>
        {row('Objet', d.objet)}
        {row('Élève', `${d.studentName} · ${d.classe}`)}
        <div style={{ borderTop: '1px dashed var(--color-border)', margin: '8px 0' }} />
        {row('Canal', <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><PaymentChannelIcon channel={d.channel} size={16} />{d.channelLabel}</span>)}
        {row('Établissement', d.schoolName || '—')}
        {row('Date', d.dateTime)}
      </div>
      {d.reference ? (
        <div style={{ padding: '4px 18px 14px', textAlign: 'center', color: 'var(--color-text-muted)', letterSpacing: '.1em', fontSize: 10.5 }}>REF {d.reference}</div>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--color-text-muted)', paddingBottom: 14, fontSize: 11 }}>
        <span style={{ color: 'var(--color-text)' }}><Toque size={14} /></span> Payé via SénÉtude
      </div>
    </div>
  );
}

/* ---- 3 · Carte minimale ---- */
function Minimale(d: ReceiptData) {
  const cell = (k: string, v: React.ReactNode) => (
    <div><div style={{ color: 'var(--color-text-faint)', fontSize: 11, letterSpacing: '.04em', textTransform: 'uppercase', marginBottom: 2 }}>{k}</div><div style={{ fontWeight: 600 }}>{v}</div></div>
  );
  return (
    <div style={{ ...card, borderRadius: 20, padding: '26px 26px 22px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <Wordmark />
        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-success)', background: 'var(--color-success-bg)', borderRadius: 999, padding: '4px 11px' }}>● {d.statusLabel}</span>
      </div>
      <div style={{ color: 'var(--color-text-faint)', fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', fontWeight: 600 }}>Reçu de paiement</div>
      <div style={{ fontWeight: 700, fontSize: '2.6rem', letterSpacing: '-.02em', lineHeight: 1.05, fontVariantNumeric: 'tabular-nums', margin: '2px 0' }}>{fmtXOF(d.amountFcfa)}</div>
      <div style={{ color: 'var(--color-text-muted)', marginBottom: 20 }}>{d.objet}{d.echeance ? ` · échéance ${d.echeance}` : ''}</div>
      <div style={{ borderTop: '1px solid var(--color-border)', margin: '0 -26px 18px' }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 18px' }}>
        {cell('Élève', d.studentName)}
        {cell('Classe', d.classe)}
        {cell('Établissement', d.schoolName || '—')}
        {cell('Canal', d.channelLabel)}
        {cell('Date & heure', d.dateTime)}
        {d.reference ? cell('Référence', d.reference) : null}
      </div>
      {d.matricule ? <div style={{ marginTop: 20, color: 'var(--color-text-faint)', fontSize: 11 }}>Mat. {d.matricule}</div> : null}
    </div>
  );
}

/* ---- 4 · Facture détaillée ---- */
function Facture(d: ReceiptData) {
  return (
    <div style={{ ...card, borderRadius: 10, overflow: 'hidden', fontSize: 12.5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, padding: '18px 18px 14px', borderBottom: '1px solid var(--color-border)' }}>
        <div><Wordmark /><div style={{ color: 'var(--color-text-muted)', fontSize: 11, marginTop: 2 }}>{d.schoolName || '—'}</div></div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', fontSize: 11 }}>Reçu</div>
          <div style={{ color: 'var(--color-text-muted)', fontSize: 10.5 }}>{d.reference ? <>N° {d.reference}<br /></> : null}{d.dateTime}{d.anneeScolaire ? <><br />Année {d.anneeScolaire}</> : null}</div>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 18px', color: 'var(--color-text-muted)' }}>
        <span>Facturé à<br /><b style={{ color: 'var(--color-text)' }}>{d.studentName}</b></span>
        <span style={{ textAlign: 'right' }}>{d.classe}{d.matricule ? <><br />Mat. {d.matricule}</> : null}</span>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr>
          <th style={{ fontSize: 10, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--color-text-faint)', textAlign: 'left', fontWeight: 600, padding: '8px 18px', background: 'var(--color-surface-muted)' }}>Désignation</th>
          <th style={{ fontSize: 10, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--color-text-faint)', textAlign: 'right', fontWeight: 600, padding: '8px 18px', background: 'var(--color-surface-muted)' }}>Montant</th>
        </tr></thead>
        <tbody>
          <tr>
            <td style={{ padding: '10px 18px', borderBottom: '1px solid var(--color-border)' }}>{d.objet}{d.echeance ? <div style={{ color: 'var(--color-text-muted)', fontSize: 11 }}>Échéance {d.echeance}</div> : null}</td>
            <td style={{ padding: '10px 18px', borderBottom: '1px solid var(--color-border)', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{fmtXOF(d.amountFcfa)}</td>
          </tr>
        </tbody>
      </table>
      <div style={{ padding: '6px 18px 2px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderTop: '1.5px solid var(--color-text)', marginTop: 4, paddingTop: 9, fontWeight: 700, fontSize: '1.05rem' }}>
          <span>Net payé</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtXOF(d.amountFcfa)}</span>
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '12px 18px', background: 'var(--color-success-bg)', color: 'var(--color-success)', fontWeight: 600 }}>
        <span>{d.channelLabel} · {d.statusLabel}</span>{d.reference ? <span style={{ fontVariantNumeric: 'tabular-nums' }}>Réf {d.reference}</span> : null}
      </div>
    </div>
  );
}

export function PaymentReceipt({ data, variant }: { data: ReceiptData; variant: ReceiptVariant }) {
  if (variant === 'officiel') return <Officiel {...data} />;
  if (variant === 'ticket') return <Ticket {...data} />;
  if (variant === 'facture') return <Facture {...data} />;
  return <Minimale {...data} />;
}
