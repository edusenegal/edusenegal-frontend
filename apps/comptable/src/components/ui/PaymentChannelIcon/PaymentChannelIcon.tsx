import type { ReactNode } from 'react';
import type { PaymentChannel } from '@/types/domain';
import styles from './PaymentChannelIcon.module.css';

/**
 * Logo officiel de l'opérateur pour Wave / Orange Money (servi depuis
 * `/public/payment/`), pictogramme dédié pour les espèces (billet, vert),
 * et pictogramme neutre pour les autres canaux.
 * Les PNG sont remplaçables à l'identique par ceux des kits presse.
 */
const LOGOS: Partial<Record<PaymentChannel, { src: string; alt: string }>> = {
  wave: { src: '/payment/wave.png', alt: 'Wave' },
  orange_money: { src: '/payment/orange_money.png', alt: 'Orange Money' },
};

/** Billet de banque — canal « espèces ». */
const CashIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M5.5 9.2v5.6M18.5 9.2v5.6" />
  </svg>
);

const SVG_ICONS: Partial<Record<PaymentChannel, ReactNode>> = {
  especes: CashIcon,
};

const FALLBACK: Record<PaymentChannel, string> = {
  wave: 'W',
  orange_money: 'OM',
  especes: '₣',
  cheque: '✓',
  virement_bancaire: '⇄',
};

export function PaymentChannelIcon({ channel, size = 28 }: { channel: PaymentChannel | null; size?: number }) {
  if (!channel) {
    return <span className={styles.fallback} style={{ width: size, height: size }} aria-hidden>—</span>;
  }
  const logo = LOGOS[channel];
  if (logo) {
    return <img className={styles.logo} src={logo.src} alt={logo.alt} width={size} height={size} />;
  }
  const svg = SVG_ICONS[channel];
  if (svg) {
    return (
      <span className={[styles.fallback, styles.cash].join(' ')} style={{ width: size, height: size }} aria-hidden>
        {svg}
      </span>
    );
  }
  return (
    <span className={styles.fallback} style={{ width: size, height: size }} aria-hidden>
      {FALLBACK[channel]}
    </span>
  );
}
