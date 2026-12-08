import { request } from '@/api/client';

/**
 * Réinitialisation de mot de passe — appels PUBLICS (anonymes), backend
 * user-service exposé en permitAll via la gateway sous
 * `/api/v1/users/password-reset/*`. Les 4 flux :
 *  1. lien e-mail (requestEmailReset → … → confirmReset via la page de landing) ;
 *  2. OTP SMS (requestSmsOtp → verifyOtp → confirmReset) ;
 *  3 & 4. côté admin (voir personnel/fiche utilisateur), endpoints /admin/*.
 */
const BASE = '/api/v1/users/password-reset';

/** Flux 1 — déclenche l'envoi d'un lien par e-mail. Toujours « ok » côté serveur (anti-énumération). */
export async function requestEmailReset(identifier: string): Promise<void> {
  await request<void>(`${BASE}/email`, { method: 'POST', body: { identifier }, anonymous: true });
}

/** Flux 2 (étape 1) — déclenche l'envoi d'un OTP par SMS. */
export async function requestSmsOtp(identifier: string): Promise<void> {
  await request<void>(`${BASE}/otp/request`, { method: 'POST', body: { identifier }, anonymous: true });
}

/** Flux 2 (étape 2) — vérifie l'OTP, renvoie un token de réinitialisation à usage unique. */
export async function verifyOtp(identifier: string, otp: string): Promise<string> {
  const res = await request<{ resetToken: string }>(`${BASE}/otp/verify`, {
    method: 'POST',
    body: { identifier, otp },
    anonymous: true,
  });
  return res.resetToken;
}

/** Flux 1 & 2 (étape finale) — pose le nouveau mot de passe choisi par l'utilisateur. */
export async function confirmReset(token: string, newPassword: string): Promise<void> {
  await request<void>(`${BASE}/confirm`, {
    method: 'POST',
    body: { token, newPassword },
    anonymous: true,
  });
}

// ───────────────── Admin (flux 3 & 4) — appels AUTHENTIFIÉS ─────────────────

/** Flux 3 (étape 1) — génère un OTP envoyé à l'utilisateur par SMS + e-mail ; renvoie l'id de la demande. */
export async function adminStartOtpReset(userId: string): Promise<string> {
  const res = await request<{ resetId: string }>(`${BASE}/admin/${encodeURIComponent(userId)}/otp/start`, {
    method: 'POST',
  });
  return res.resetId;
}

/** Flux 3 (étape 2) — l'admin saisit l'OTP ; renvoie le mot de passe temporaire. */
export async function adminConfirmOtpReset(resetId: string, otp: string): Promise<string> {
  const res = await request<{ tempPassword: string }>(`${BASE}/admin/otp/confirm`, {
    method: 'POST',
    body: { resetId, otp },
  });
  return res.tempPassword;
}

/** Flux 4 — reset direct par l'admin ; renvoie le mot de passe temporaire. */
export async function adminDirectReset(userId: string): Promise<string> {
  const res = await request<{ tempPassword: string }>(`${BASE}/admin/${encodeURIComponent(userId)}/direct`, {
    method: 'POST',
  });
  return res.tempPassword;
}
