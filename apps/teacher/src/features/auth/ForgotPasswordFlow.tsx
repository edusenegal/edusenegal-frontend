import { useState } from 'react';
import { Button, Field, Input } from '@/components/ui';
import { AppError } from '@/services/errors';
import { confirmReset, requestEmailReset, requestSmsOtp, verifyOtp } from '@/api/password-reset.api';

type Step = 'choose' | 'email' | 'smsId' | 'smsOtp' | 'smsNewPass' | 'emailSent' | 'done';

/**
 * Self-service « Mot de passe oublié » — flux 1 (lien e-mail) et flux 2 (OTP SMS).
 * Le flux 1 se termine sur la page de landing ouverte depuis l'e-mail
 * (`ResetPasswordPage`) ; ici on confirme seulement l'envoi. Le flux 2 va
 * jusqu'au bout : OTP → vérification → nouveau mot de passe.
 */
export function ForgotPasswordFlow({ onClose }: { onClose?: () => void }) {
  const [step, setStep] = useState<Step>('choose');
  const [identifier, setIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fail(e: unknown) {
    setError(e instanceof AppError ? e.message : e instanceof Error ? e.message : 'Une erreur est survenue.');
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  const emailSubmit = () => run(async () => {
    await requestEmailReset(identifier.trim());
    setStep('emailSent');
  });
  const smsRequest = () => run(async () => {
    await requestSmsOtp(identifier.trim());
    setStep('smsOtp');
  });
  const smsVerify = () => run(async () => {
    const t = await verifyOtp(identifier.trim(), otp.trim());
    setResetToken(t);
    setStep('smsNewPass');
  });
  const smsConfirm = () => run(async () => {
    if (pwd.length < 6) throw new AppError('validation', 'Le mot de passe doit contenir au moins 6 caractères.', 400);
    if (pwd !== pwd2) throw new AppError('validation', 'Les deux mots de passe ne correspondent pas.', 400);
    await confirmReset(resetToken, pwd);
    setStep('done');
  });

  const err = error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, margin: '0 0 10px' }}>{error}</p> : null;

  if (step === 'choose') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-muted)' }}>
          Choisissez comment réinitialiser votre mot de passe.
        </p>
        <Button variant="primary" onClick={() => { setError(null); setStep('email'); }}>Recevoir un lien par e-mail</Button>
        <Button variant="ghost" onClick={() => { setError(null); setStep('smsId'); }}>Recevoir un code par SMS</Button>
        <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--color-text-muted)' }}>
          Sinon, rapprochez-vous de l’administration de votre établissement.
        </p>
      </div>
    );
  }

  if (step === 'email') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {err}
        <Field label="E-mail, téléphone ou matricule">
          <Input autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="vous@exemple.com" />
        </Field>
        <Button variant="primary" loading={busy} disabled={!identifier.trim()} onClick={emailSubmit}>Envoyer le lien</Button>
        <Button variant="ghost" onClick={() => setStep('choose')}>Retour</Button>
      </div>
    );
  }

  if (step === 'emailSent') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <p style={{ margin: 0 }}>Si un compte correspond, un e-mail contenant un lien de réinitialisation vient d’être envoyé. Vérifiez votre boîte de réception.</p>
        <Button variant="primary" onClick={() => onClose?.()}>Terminé</Button>
      </div>
    );
  }

  if (step === 'smsId') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {err}
        <Field label="Téléphone ou matricule">
          <Input autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="77 000 00 00" />
        </Field>
        <Button variant="primary" loading={busy} disabled={!identifier.trim()} onClick={smsRequest}>Recevoir le code</Button>
        <Button variant="ghost" onClick={() => setStep('choose')}>Retour</Button>
      </div>
    );
  }

  if (step === 'smsOtp') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {err}
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-muted)' }}>Saisissez le code à 6 chiffres reçu par SMS.</p>
        <Field label="Code reçu par SMS">
          <Input autoFocus inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
        </Field>
        <Button variant="primary" loading={busy} disabled={otp.trim().length < 6} onClick={smsVerify}>Vérifier</Button>
        <Button variant="ghost" onClick={() => setStep('smsId')}>Renvoyer / corriger le numéro</Button>
      </div>
    );
  }

  if (step === 'smsNewPass') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {err}
        <Field label="Nouveau mot de passe">
          <Input autoFocus type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} />
        </Field>
        <Field label="Confirmer le mot de passe">
          <Input type="password" value={pwd2} onChange={(e) => setPwd2(e.target.value)} />
        </Field>
        <Button variant="primary" loading={busy} disabled={!pwd || !pwd2} onClick={smsConfirm}>Définir le mot de passe</Button>
      </div>
    );
  }

  // done
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ margin: 0 }}>✓ Votre mot de passe a été modifié. Vous pouvez maintenant vous connecter.</p>
      <Button variant="primary" onClick={() => onClose?.()}>Se connecter</Button>
    </div>
  );
}
