import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardHeader, Field, Input, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { toast } from '@/services/toast';
import type { PlatformSettings } from '@/types/domain';

export default function SettingsPage() {
  const { platformSettings } = useServices();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['platform-settings'], queryFn: () => platformSettings.get() });

  const [draft, setDraft] = useState<PlatformSettings | null>(null);
  useEffect(() => { if (query.data) setDraft(query.data); }, [query.data]);

  const save = useMutation({
    mutationFn: (patch: Partial<PlatformSettings>) => platformSettings.update(patch),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['platform-settings'] }); toast.success('Paramètres enregistrés.'); },
    onError: () => toast.error('Enregistrement impossible.'),
  });

  function set<K extends keyof PlatformSettings>(key: K, value: PlatformSettings[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  return (
    <div>
      <PageHeader
        title="Paramètres de la plateforme"
        subtitle="Configuration globale de SenÉtude."
        action={<Button variant="primary" disabled={!draft} loading={save.isPending} onClick={() => draft && save.mutate(draft)}>Enregistrer</Button>}
      />

      <StateView loading={query.isLoading} error={query.error}>
        {draft ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <Card>
              <CardHeader title="Organisation" />
              <div className="flex-col gap-12" style={{ padding: '12px 24px 20px' }}>
                <Field label="Nom"><Input value={draft.orgName} onChange={(e) => set('orgName', e.target.value)} /></Field>
                <Field label="E-mail de support"><Input type="email" value={draft.supportEmail} onChange={(e) => set('supportEmail', e.target.value)} /></Field>
                <Field label="Devise"><Input value={draft.currency} onChange={(e) => set('currency', e.target.value)} /></Field>
                <Field label="Langue"><Input value={draft.locale} onChange={(e) => set('locale', e.target.value)} /></Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Tarification & commission" />
              <div className="flex-col gap-12" style={{ padding: '12px 24px 20px' }}>
                <Field label="Commission sur transactions (%)">
                  <Input type="number" min={0} max={100} value={draft.commissionRate} onChange={(e) => set('commissionRate', Number(e.target.value))} />
                </Field>
                <Field label="Abonnement lycée (FCFA/élève/an)">
                  <Input type="number" min={0} value={draft.pricePerStudent.lycee} onChange={(e) => set('pricePerStudent', { ...draft.pricePerStudent, lycee: Number(e.target.value) })} />
                </Field>
                <Field label="Abonnement collège (FCFA/élève/an)">
                  <Input type="number" min={0} value={draft.pricePerStudent.college} onChange={(e) => set('pricePerStudent', { ...draft.pricePerStudent, college: Number(e.target.value) })} />
                </Field>
                <Field label="Abonnement primaire (FCFA/élève/an)">
                  <Input type="number" min={0} value={draft.pricePerStudent.primaire} onChange={(e) => set('pricePerStudent', { ...draft.pricePerStudent, primaire: Number(e.target.value) })} />
                </Field>
                <Field label="Gel de l’élève après X mois d’impayé" hint="L’élève passe en lecture seule (plus d’appel, de notes…) au-delà.">
                  <Input type="number" min={1} value={draft.gatingMonths} onChange={(e) => set('gatingMonths', Number(e.target.value))} />
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Sécurité" />
              <div className="flex-col gap-12" style={{ padding: '12px 24px 20px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                  <input type="checkbox" checked={draft.security.twoFactor} onChange={(e) => set('security', { ...draft.security, twoFactor: e.target.checked })} />
                  Double authentification obligatoire
                </label>
                <Field label="Expiration de session (minutes)">
                  <Input type="number" min={5} value={draft.security.sessionTimeoutMin} onChange={(e) => set('security', { ...draft.security, sessionTimeoutMin: Number(e.target.value) })} />
                </Field>
                <Field label="Longueur minimale du mot de passe">
                  <Input type="number" min={6} value={draft.security.passwordMinLength} onChange={(e) => set('security', { ...draft.security, passwordMinLength: Number(e.target.value) })} />
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader title="Intégrations & services externes" />
              <div style={{ padding: '4px 0' }}>
                {draft.integrations.map((it, idx) => (
                  <div key={it.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 24px', borderBottom: '1px solid var(--color-border)' }}>
                    <div>
                      <strong>{it.label}</strong>
                      <div className="text-sm text-muted">{it.detail}</div>
                    </div>
                    <div className="flex items-center gap-10">
                      <Badge tone={it.enabled ? 'success' : 'neutral'}>{it.enabled ? 'Actif' : 'Inactif'}</Badge>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                        <input
                          type="checkbox"
                          checked={it.enabled}
                          onChange={(e) => {
                            const next = draft.integrations.slice();
                            next[idx] = { ...it, enabled: e.target.checked };
                            set('integrations', next);
                          }}
                        />
                        Activer
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ) : null}
      </StateView>
    </div>
  );
}
