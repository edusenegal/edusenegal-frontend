import { forwardRef } from 'react';
import { fmtXOF } from '@/utils/format';
import type { PaymentChannel, School, SalarySlip } from '@/types/domain';

const CHANNEL_LABEL: Record<PaymentChannel, string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  especes: 'Espèces',
  cheque: 'Chèque',
  virement_bancaire: 'Virement bancaire',
};

function modeDetail(slip: SalarySlip): string {
  if (slip.salaryMode === 'par_jour') return `${slip.joursTravailles ?? 0} jour(s) travaillé(s)`;
  if (slip.salaryMode === 'par_heure') return `${slip.heuresTravaillees ?? 0} heure(s) travaillée(s)`;
  return 'Salaire fixe mensuel';
}

/* Couleurs en dur (document officiel, imprimable tel quel — pas de variables
   de thème qui n'existeraient pas dans l'iframe d'impression). */
const C = {
  ink: '#1a1a1a',
  muted: '#555',
  line: '#d0d0d0',
  soft: '#f3f4f6',
};

interface Props {
  school: School | null;
  slip: SalarySlip;
}

/**
 * Bulletin de paie — modèle « Officiel administratif » (prototype #1 retenu).
 * Rend le détail IPRES / base imposable / IR / TRIMF / net quand le personnel
 * est soumis aux cotisations ; sinon mention « vacataire payé net ».
 */
export const BulletinPaie = forwardRef<HTMLDivElement, Props>(function BulletinPaie({ school, slip }, ref) {
  const net = slip.netAmountFcfa ?? slip.montantBrut;
  const row = (label: string, value: string, opts?: { strong?: boolean; sign?: '-' }) => (
    <tr>
      <td style={{ padding: '7px 10px', borderBottom: `1px solid ${C.line}`, fontWeight: opts?.strong ? 700 : 400 }}>
        {label}
      </td>
      <td
        style={{
          padding: '7px 10px',
          borderBottom: `1px solid ${C.line}`,
          textAlign: 'right',
          whiteSpace: 'nowrap',
          fontWeight: opts?.strong ? 700 : 400,
        }}
      >
        {opts?.sign === '-' ? '− ' : ''}
        {value}
      </td>
    </tr>
  );

  return (
    <div
      ref={ref}
      style={{
        width: '100%',
        maxWidth: 720,
        margin: '0 auto',
        background: '#fff',
        color: C.ink,
        border: `1px solid ${C.line}`,
        borderRadius: 6,
        padding: '22px 26px',
        fontSize: 13,
        lineHeight: 1.5,
      }}
    >
      {/* En-tête */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 16,
          borderBottom: `2px solid ${school?.brandColor || C.ink}`,
          paddingBottom: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: 0.2 }}>{school?.name ?? 'Établissement'}</div>
          <div style={{ color: C.muted, fontSize: 11.5, marginTop: 3 }}>
            {school?.adresse ?? ''}
            {school?.region ? ` · ${school.region}` : ''}
          </div>
          <div style={{ color: C.muted, fontSize: 11.5 }}>
            {[school?.telephone, school?.email].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 13, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Bulletin de paie
          </div>
          <div style={{ color: C.muted, fontSize: 12, marginTop: 3 }}>Période : {slip.periode}</div>
          <div style={{ color: C.muted, fontSize: 11.5 }}>Édité le {slip.dateGeneration}</div>
        </div>
      </div>

      {/* Identité */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 18px', margin: '14px 0 4px' }}>
        <Info label="Employé(e)" value={slip.teacherNom} />
        <Info label="Prise en charge" value={slip.payeurEtat ? 'État' : 'École'} />
        <Info label="Mode de rémunération" value={modeDetail(slip)} />
        <Info
          label="Statut"
          value={slip.soumisCotisations ? 'Agent déclaré (soumis aux cotisations)' : 'Vacataire (payé net)'}
        />
        {slip.modePaiement ? <Info label="Mode de règlement" value={CHANNEL_LABEL[slip.modePaiement]} /> : null}
        {slip.reference ? <Info label="Référence" value={slip.reference} /> : null}
      </div>

      {/* Décompte */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 14, fontSize: 13 }}>
        <thead>
          <tr>
            <th
              style={{
                textAlign: 'left',
                padding: '7px 10px',
                background: C.soft,
                borderBottom: `1px solid ${C.line}`,
                fontSize: 11.5,
                textTransform: 'uppercase',
                letterSpacing: 0.4,
                color: C.muted,
              }}
            >
              Rubrique
            </th>
            <th
              style={{
                textAlign: 'right',
                padding: '7px 10px',
                background: C.soft,
                borderBottom: `1px solid ${C.line}`,
                fontSize: 11.5,
                textTransform: 'uppercase',
                letterSpacing: 0.4,
                color: C.muted,
              }}
            >
              Montant
            </th>
          </tr>
        </thead>
        <tbody>
          {row('Salaire brut', fmtXOF(slip.montantBrut), { strong: true })}
          {slip.soumisCotisations ? (
            <>
              {row('IPRES (part salariale)', fmtXOF(slip.ipresFcfa ?? 0), { sign: '-' })}
              {row('Base imposable', fmtXOF(slip.baseImposableFcfa ?? 0))}
              {row(
                `Impôt sur le revenu (IR)${slip.nombreParts ? ` — ${slip.nombreParts} part(s)` : ''}`,
                fmtXOF(slip.irFcfa ?? 0),
                { sign: '-' },
              )}
              {row('TRIMF', fmtXOF(slip.trimfFcfa ?? 0), { sign: '-' })}
            </>
          ) : (
            <tr>
              <td colSpan={2} style={{ padding: '7px 10px', borderBottom: `1px solid ${C.line}`, color: C.muted, fontStyle: 'italic' }}>
                Personnel non soumis aux cotisations — payé net, sans retenue IPRES / IR / TRIMF.
              </td>
            </tr>
          )}
        </tbody>
        <tfoot>
          <tr>
            <td style={{ padding: '11px 10px', fontWeight: 800, fontSize: 14 }}>Net à payer</td>
            <td style={{ padding: '11px 10px', fontWeight: 800, fontSize: 15, textAlign: 'right', whiteSpace: 'nowrap' }}>
              {fmtXOF(net)}
            </td>
          </tr>
        </tfoot>
      </table>

      {/* Signatures */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 24, marginTop: 34 }}>
        <Signature label="Le Comptable" />
        <Signature label="L'Employé(e)" />
      </div>

      <div style={{ marginTop: 20, textAlign: 'center', color: C.muted, fontSize: 10.5 }}>
        Document généré via SenÉtude — {school?.name ?? ''}
      </div>
    </div>
  );
});

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ fontSize: 12.5 }}>
      <span style={{ color: C.muted }}>{label} : </span>
      <span style={{ fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function Signature({ label }: { label: string }) {
  return (
    <div style={{ flex: 1, textAlign: 'center' }}>
      <div style={{ color: C.muted, fontSize: 11.5, marginBottom: 30 }}>{label}</div>
      <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 4, fontSize: 10.5, color: C.muted }}>
        Signature &amp; cachet
      </div>
    </div>
  );
}
