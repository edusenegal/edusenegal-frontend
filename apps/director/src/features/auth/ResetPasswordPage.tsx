import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Field, Input } from '@/components/ui';
import { AppError } from '@/services/errors';
import { confirmReset } from '@/api/password-reset.api';

/**
 * Page de landing du lien de réinitialisation reçu par e-mail (flux 1).
 * Publique (hors ProtectedRoute) : l'URL porte `?token=...`. L'utilisateur
 * y choisit son nouveau mot de passe → POST /password-reset/confirm.
 */
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';

  const [pwd, setPwd] = useState('');
  const [pwd2, setPwd2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    setError(null);
    if (pwd.length < 6) { setError('Le mot de passe doit contenir au moins 6 caractères.'); return; }
    if (pwd !== pwd2) { setError('Les deux mots de passe ne correspondent pas.'); return; }
    setBusy(true);
    try {
      await confirmReset(token, pwd);
      setDone(true);
    } catch (e) {
      setError(e instanceof AppError ? e.message : 'Lien invalide ou expiré. Recommencez la procédure.');
    } finally {
      setBusy(false);
    }
  }

  const wrap = {
    minHeight: '100vh', display: 'grid', placeItems: 'center',
    background: 'var(--color-bg, #0f172a)', padding: 16,
  } as const;
  const card = {
    width: '100%', maxWidth: 400, background: 'var(--color-surface, #fff)',
    borderRadius: 16, padding: 24, boxShadow: '0 20px 50px -20px rgba(0,0,0,.4)',
    display: 'flex', flexDirection: 'column', gap: 14,
  } as const;

  return (
    <div style={wrap}>
      <div style={card}>
        <h2 style={{ margin: 0, fontSize: 20 }}>Nouveau mot de passe</h2>
        {!token ? (
          <p style={{ color: 'var(--color-danger)', fontSize: 13 }}>Lien invalide : jeton manquant.</p>
        ) : done ? (
          <>
            <p style={{ margin: 0 }}>✓ Votre mot de passe a été modifié.</p>
            <Button variant="primary" onClick={() => navigate('/connexion', { replace: true })}>Se connecter</Button>
          </>
        ) : (
          <>
            {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, margin: 0 }}>{error}</p> : null}
            <Field label="Nouveau mot de passe">
              <Input autoFocus type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} />
            </Field>
            <Field label="Confirmer le mot de passe">
              <Input type="password" value={pwd2} onChange={(e) => setPwd2(e.target.value)} />
            </Field>
            <Button variant="primary" loading={busy} disabled={!pwd || !pwd2} onClick={submit}>Définir le mot de passe</Button>
          </>
        )}
      </div>
    </div>
  );
}
