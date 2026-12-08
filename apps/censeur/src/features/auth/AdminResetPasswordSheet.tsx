import { useState } from 'react';
import { Button, Sheet } from '@/components/ui';
import { AppError } from '@/services/errors';
import { adminDirectReset } from '@/api/password-reset.api';
// [Flux OTP désactivé] adminStartOtpReset / adminConfirmOtpReset — voir bloc commenté en bas de fichier.

type Step = 'confirm' | 'result';

/**
 * Réinitialisation DIRECTE du mot de passe d'un utilisateur par un
 * administrateur (directeur / censeur). Un mot de passe temporaire est généré
 * et affiché dans une popup ; l'utilisateur devra le redéfinir à la première
 * connexion (mustChangePassword côté backend).
 *
 * NB : seul le reset DIRECT (flux 4) est actif. Le flux « avec code OTP »
 * (flux 3) est volontairement désactivé — son code est conservé commenté en
 * fin de fichier pour réactivation future.
 */
export function AdminResetPasswordSheet({
  userId,
  userName,
  open,
  onClose,
}: {
  userId: string;
  userName?: string;
  open: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>('confirm');
  const [tempPassword, setTempPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function reset() {
    setStep('confirm'); setTempPassword(''); setError(null); setBusy(false); setCopied(false);
  }
  function close() { reset(); onClose(); }

  const direct = async () => {
    setBusy(true); setError(null);
    try {
      const tp = await adminDirectReset(userId);
      setTempPassword(tp);
      setStep('result');
    } catch (e) {
      setError(e instanceof AppError ? e.message : e instanceof Error ? e.message : 'Une erreur est survenue.');
    } finally {
      setBusy(false);
    }
  };

  async function copy() {
    try {
      await navigator.clipboard?.writeText(tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* presse-papiers indisponible : le champ reste sélectionnable */
    }
  }

  const err = error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, margin: '0 0 10px' }}>{error}</p> : null;

  return (
    <Sheet title="Réinitialiser le mot de passe" open={open} onClose={close}>
      {userName ? <p style={{ marginTop: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>{userName}</p> : null}

      {step === 'confirm' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {err}
          <p style={{ margin: 0 }}>
            Un nouveau mot de passe temporaire va être généré immédiatement et affiché ici.
            Communiquez-le à l’utilisateur : il devra le redéfinir à sa prochaine connexion.
          </p>
          <Button variant="primary" loading={busy} onClick={direct}>Réinitialiser le mot de passe</Button>
          <Button variant="ghost" onClick={close}>Annuler</Button>
        </div>
      )}

      {step === 'result' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0 }}>Mot de passe temporaire généré. Communiquez-le à l’utilisateur :</p>
          <div style={{
            fontFamily: 'monospace', fontSize: 26, fontWeight: 700, letterSpacing: 4,
            textAlign: 'center', padding: '14px 10px', borderRadius: 12,
            background: 'var(--color-surface-2, #f1f3f6)', userSelect: 'all',
          }}>
            {tempPassword}
          </div>
          <Button variant="ghost" onClick={copy}>{copied ? 'Copié ✓' : 'Copier'}</Button>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--color-text-muted)' }}>
            L’utilisateur devra définir un nouveau mot de passe dès sa prochaine connexion.
          </p>
          <Button variant="primary" onClick={close}>Terminé</Button>
        </div>
      )}
    </Sheet>
  );
}

/* ───────────────────────────────────────────────────────────────────────────
 * [DÉSACTIVÉ] Flux 3 — réinitialisation AVEC code de vérification (OTP).
 * Volontairement commenté : seul le reset direct est actif pour l'instant.
 * Pour le réactiver :
 *   1) importer à nouveau { adminStartOtpReset, adminConfirmOtpReset } ;
 *   2) états : const [resetId, setResetId] = useState(''); const [otp, setOtp] = useState('');
 *   3) étapes 'choose' (2 boutons OTP/direct) et 'otpStarted' (saisie du code) ;
 *   4) actions :
 *        const startOtp = () => run(async () => { const id = await adminStartOtpReset(userId); setResetId(id); setStep('otpStarted'); });
 *        const confirmOtp = () => run(async () => { const tp = await adminConfirmOtpReset(resetId, otp.trim()); setTempPassword(tp); setStep('result'); });
 * La version complète est dans l'historique git (branche develop).
 * ─────────────────────────────────────────────────────────────────────────── */
