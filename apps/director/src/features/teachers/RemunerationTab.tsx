import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Button, Card, Field, Input, Select, Sheet, StateView } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import { buildDownloadFilename, downloadBlob, fmtXOF } from '@/utils/format';
import type { SalaryMode, SignedDocument, Teacher } from '@/types/domain';
import styles from './TeacherDetailPage.module.css';

const SALARY_MODE_LABEL: Record<SalaryMode, string> = {
  fixe: 'Fixe (mensuel)',
  par_jour: 'Par jour travaillé',
  par_heure: 'Par heure',
};

/**
 * Éditeur de salaire + historique des bulletins — un seul des trois montants
 * est pertinent selon `salaryMode` (même règle qu'`UpdateSalaryRequest`
 * côté backend) ; `teachers.updateSalary` revalide côté mock, mais on évite
 * déjà ici de soumettre les deux champs non pertinents.
 */
export function RemunerationTab({ teacherId, teacher }: { teacherId: string; teacher: Teacher }) {
  const { teachers, signatures, school } = useServices();
  // École publique → enseignants payés par l'État (même règle que SalaryRequestsPage).
  const schoolQuery = useQuery({ queryKey: ['school'], queryFn: () => school.getSchool() });
  const isPublicSchool = schoolQuery.data?.type === 'public';
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const payslips = useQuery({ queryKey: ['teacher-payslips', teacherId], queryFn: () => teachers.listPayslips(teacherId) });

  // Signer/cacheter un bulletin de paie (demande explicite) -- même modèle
  // que AcademicResultsPage pour les bulletins scolaires : tampon/signature
  // du signataire requis au préalable (bouton grisé sinon), Signer et
  // Cacheter indépendants l'un de l'autre.
  const assetsQuery = useQuery({ queryKey: ['signer-assets'], queryFn: () => signatures.getMyAssets() });
  const hasSignature = assetsQuery.data?.hasSignature ?? false;
  const hasStamp = assetsQuery.data?.hasStamp ?? false;
  const [assetDialog, setAssetDialog] = useState<'signature' | 'stamp' | null>(null);
  function requireAsset(kind: 'signature' | 'stamp', ok: boolean, run: () => void) {
    if (!ok) {
      setAssetDialog(kind);
      return;
    }
    run();
  }

  // `documentRef` est le `payslipId` (pas le `teacherId`) -- voir le
  // doc-comment de `SignaturesPort.signPayslip` : un même enseignant a
  // plusieurs bulletins de paie, chacun signé indépendamment.
  const signedDocumentsQuery = useQuery({ queryKey: ['signed-documents'], queryFn: () => signatures.listDocuments() });
  const payslipDocuments = (signedDocumentsQuery.data ?? []).filter(
    (d) => d.type === 'Bulletin de paie' && d.documentRef,
  );
  const signedByPayslipId = new Map(
    payslipDocuments.filter((d) => d.action !== 'CACHET').map((d) => [d.documentRef as string, d]),
  );
  const cachetedByPayslipId = new Map(
    payslipDocuments.filter((d) => d.action === 'CACHET').map((d) => [d.documentRef as string, d]),
  );
  function invalidateSignedPayslips() {
    queryClient.invalidateQueries({ queryKey: ['signed-documents'] });
  }
  // CORRECTION (signalé) — « s'il cachète ou signe rien ne se passe » :
  // ces deux mutations pouvaient échouer (le plus souvent parce que
  // `signPayslip` doit d'abord récupérer le PDF non signé pour l'embarquer
  // dans la signature, voir `fetchPayslipPdfBase64`) sans qu'AUCUNE erreur
  // ne soit affichée nulle part dans cet onglet -- le bouton revenait
  // juste à son état normal, d'où l'impression que « rien ne se passe ».
  // `actionError` est maintenant montré dans la popup d'aperçu ci-dessous.
  const [actionError, setActionError] = useState<string | null>(null);
  function describeActionError(e: unknown): string {
    return e instanceof AppError && e.kind === 'validation'
      ? "Le PDF du bulletin de paie n'a pas pu être généré. Réessayez dans un instant."
      : e instanceof Error
        ? e.message
        : 'Une erreur est survenue.';
  }
  const signPayslipMutation = useMutation({
    mutationFn: (payslipId: string) => signatures.signPayslip(payslipId, teacherId, 'SIGNATURE'),
    onSuccess: () => {
      setActionError(null);
      invalidateSignedPayslips();
    },
    onError: (e) => setActionError(describeActionError(e)),
  });
  const cachetPayslipMutation = useMutation({
    mutationFn: (payslipId: string) => signatures.signPayslip(payslipId, teacherId, 'CACHET'),
    onSuccess: () => {
      setActionError(null);
      invalidateSignedPayslips();
    },
    onError: (e) => setActionError(describeActionError(e)),
  });
  const [teacherFirstName, ...teacherLastNameParts] = teacher.nom.trim().split(/\s+/);
  const downloadSignedPayslipMutation = useMutation({
    mutationFn: (doc: SignedDocument) =>
      signatures.downloadDocument(
        doc.signatureHash ?? '',
        buildDownloadFilename('fiche-de-paie', teacherFirstName ?? '', teacherLastNameParts.join(' ')),
      ),
    onError: (e) => setActionError(describeActionError(e)),
  });

  // CORRECTION (signalé) — « il doit pouvoir prévisualiser avec des options
  // cacheter/signer/télécharger (avec ou sans cachet/signer) » : une seule
  // popup d'aperçu par bulletin, au lieu des deux colonnes Signature/Cachet
  // avec leurs boutons séparés -- le PDF non signé s'affiche dedans, et
  // toutes les actions (signer, cacheter, télécharger la version plate OU
  // la version déjà signée/cachetée) sont regroupées là.
  const [previewPayslipId, setPreviewPayslipId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewBlobRef = useRef<Blob | null>(null);

  async function openPayslipPreview(payslipId: string) {
    setActionError(null);
    setPreviewPayslipId(payslipId);
    setPreviewLoading(true);
    setPreviewUrl(null);
    try {
      const blob = await teachers.getPayslipPdfBlob(payslipId);
      previewBlobRef.current = blob;
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (e) {
      setActionError(describeActionError(e));
    } finally {
      setPreviewLoading(false);
    }
  }

  function closePayslipPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewBlobRef.current = null;
    setPreviewPayslipId(null);
    setPreviewUrl(null);
  }

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function downloadPlainFromPreview() {
    if (!previewBlobRef.current) return;
    downloadBlob(previewBlobRef.current, buildDownloadFilename('fiche-de-paie', teacherFirstName ?? '', teacherLastNameParts.join(' ')));
  }

  const [mode, setMode] = useState<SalaryMode>(teacher.salaryMode ?? 'fixe');
  const [montant, setMontant] = useState<string>(
    String(teacher.salaireFixe ?? teacher.tauxJournalier ?? teacher.tauxHoraire ?? ''),
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(teacher.salaryMode ?? 'fixe');
    setMontant(String(teacher.salaireFixe ?? teacher.tauxJournalier ?? teacher.tauxHoraire ?? ''));
  }, [teacher.salaryMode, teacher.salaireFixe, teacher.tauxJournalier, teacher.tauxHoraire]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const value = Number(montant);
      return teachers.updateSalary(teacherId, {
        salaryMode: mode,
        salaireFixe: mode === 'fixe' ? value : null,
        tauxJournalier: mode === 'par_jour' ? value : null,
        tauxHoraire: mode === 'par_heure' ? value : null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teacher', teacherId] });
      setError(null);
    },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : 'Erreur inattendue.'),
  });

  const montantLabel = mode === 'fixe' ? 'Salaire mensuel fixe' : mode === 'par_jour' ? 'Taux journalier' : 'Taux horaire';

  return (
    <>
      <div className={styles.calHead}>
        <h3 className={styles.sectionTitle}>Salaire dans l’établissement</h3>
      </div>
      {isPublicSchool ? (
        <Card padded style={{ marginBottom: 'var(--space-md)', borderColor: 'var(--color-info, var(--color-border))' }}>
          <p style={{ margin: 0, fontSize: 13 }}>
            Cet établissement est <strong>public</strong> : les enseignants sont payés par l’État. Le salaire renseigné
            ici sert de référence, mais aucun versement n’est pris en charge par l’école.
          </p>
        </Card>
      ) : null}
      {!isPublicSchool ? (
        <>
          {!teacher.salaryMode ? (
            <p className={styles.hint}>
              Aucun salaire configuré pour le moment — une demande de paiement ne pourra pas être créée pour cet enseignant
              avant d’en définir un ci-dessous.
            </p>
          ) : null}
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 'var(--space-md)' }}>
            <Field label="Mode de rémunération">
              <Select value={mode} onChange={(e) => setMode(e.target.value as SalaryMode)}>
                <option value="fixe">{SALARY_MODE_LABEL.fixe}</option>
                <option value="par_jour">{SALARY_MODE_LABEL.par_jour}</option>
                <option value="par_heure">{SALARY_MODE_LABEL.par_heure}</option>
              </Select>
            </Field>
            <Field label={`${montantLabel} (FCFA)`}>
              <Input type="number" min={0} value={montant} onChange={(e) => setMontant(e.target.value)} />
            </Field>
            <Button variant="primary" loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              Enregistrer
            </Button>
          </div>
        </>
      ) : null}
      {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: -4 }}>{error}</p> : null}

      <h3 className={`${styles.sectionTitle} mt-lg`}>
        Historique des bulletins de paie
      </h3>
      <StateView
        loading={payslips.isLoading}
        error={payslips.error}
        empty={(payslips.data?.length ?? 0) === 0}
        emptyLabel="Aucun bulletin de paie disponible pour cet enseignant."
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Période</th>
              <th>Mode</th>
              <th>Jours/Heures</th>
              <th>Absences inj.</th>
              <th>Montant brut</th>
              <th>Payeur</th>
              <th>Généré le</th>
              <th>Signature</th>
              <th>Cachet</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {payslips.data?.map((s) => {
              const signedDoc = signedByPayslipId.get(s.id);
              const cachetedDoc = cachetedByPayslipId.get(s.id);
              return (
                <tr key={s.id}>
                  <td>{s.periode}</td>
                  <td>{SALARY_MODE_LABEL[s.salaryMode]}</td>
                  <td className={styles.mono}>{s.joursTravailles ?? s.heuresTravaillees ?? '—'}</td>
                  <td className={styles.mono}>{s.joursAbsenceInjustifiee ?? '—'}</td>
                  <td className={styles.mono}>{fmtXOF(s.montantBrut)}</td>
                  <td>{s.payeurEtat ? 'État' : 'École'}</td>
                  <td className={styles.mono}>{s.dateGeneration}</td>
                  <td>{signedDoc ? '✅' : '—'}</td>
                  <td>{cachetedDoc ? '✅' : '—'}</td>
                  <td>
                    {/*
                      CORRECTION (signalé) — « il doit pouvoir prévisualiser
                      avec des options cacheter/signer/télécharger (avec ou
                      sans cachet/signer) » : un seul bouton « Aperçu » qui
                      ouvre une popup avec le PDF et toutes ces actions,
                      plutôt que deux boutons Signer/Cacheter séparés qui
                      n'offraient ni aperçu ni téléchargement de la version
                      plate.
                    */}
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={previewLoading && previewPayslipId === s.id}
                      onClick={() => openPayslipPreview(s.id)}
                    >
                      Aperçu
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </StateView>

      <Sheet
        title={assetDialog === 'stamp' ? 'Aucun tampon déposé' : 'Aucune signature déposée'}
        open={assetDialog !== null}
        onClose={() => setAssetDialog(null)}
      >
        <p>
          {assetDialog === 'stamp'
            ? "Aucun tampon n'est enregistré pour votre compte — vous ne pouvez pas cacheter de bulletin de paie tant qu'il n'est pas déposé."
            : "Aucune signature n'est enregistrée pour votre compte — vous ne pouvez pas signer de bulletin de paie tant qu'elle n'est pas déposée."}
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <Button
            variant="primary"
            onClick={() => {
              setAssetDialog(null);
              navigate('/parametres');
            }}
          >
            Aller dans Paramètres
          </Button>
          <Button variant="secondary" onClick={() => setAssetDialog(null)}>
            Fermer
          </Button>
        </div>
      </Sheet>

      <Sheet
        title={previewPayslipId ? 'Aperçu du bulletin de paie' : 'Aperçu'}
        open={previewPayslipId !== null}
        onClose={closePayslipPreview}
        width="lg"
        footer={
          previewPayslipId ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={downloadPlainFromPreview} disabled={!previewUrl}>
                Télécharger (sans cachet/signature)
              </Button>
              {signedByPayslipId.has(previewPayslipId) ? (
                (() => {
                  const doc = signedByPayslipId.get(previewPayslipId);
                  return doc?.signatureHash ? (
                    <Button
                      variant="ghost"
                      loading={downloadSignedPayslipMutation.isPending && downloadSignedPayslipMutation.variables === doc}
                      onClick={() => downloadSignedPayslipMutation.mutate(doc)}
                    >
                      ✅ Télécharger la version signée
                    </Button>
                  ) : (
                    <span className="text-sm text-muted">Signé — lien indisponible</span>
                  );
                })()
              ) : (
                <Button
                  variant="secondary"
                  loading={signPayslipMutation.isPending && signPayslipMutation.variables === previewPayslipId}
                  style={!hasSignature ? { opacity: 0.5 } : undefined}
                  aria-disabled={!hasSignature || undefined}
                  onClick={() => requireAsset('signature', hasSignature, () => signPayslipMutation.mutate(previewPayslipId))}
                >
                  Signer
                </Button>
              )}
              {cachetedByPayslipId.has(previewPayslipId) ? (
                (() => {
                  const doc = cachetedByPayslipId.get(previewPayslipId);
                  return doc?.signatureHash ? (
                    <Button
                      variant="ghost"
                      loading={downloadSignedPayslipMutation.isPending && downloadSignedPayslipMutation.variables === doc}
                      onClick={() => downloadSignedPayslipMutation.mutate(doc)}
                    >
                      ✅ Télécharger la version cachetée
                    </Button>
                  ) : (
                    <span className="text-sm text-muted">Cacheté — lien indisponible</span>
                  );
                })()
              ) : (
                <Button
                  variant="secondary"
                  loading={cachetPayslipMutation.isPending && cachetPayslipMutation.variables === previewPayslipId}
                  style={!hasStamp ? { opacity: 0.5 } : undefined}
                  aria-disabled={!hasStamp || undefined}
                  onClick={() => requireAsset('stamp', hasStamp, () => cachetPayslipMutation.mutate(previewPayslipId))}
                >
                  Cacheter
                </Button>
              )}
            </div>
          ) : undefined
        }
      >
        {actionError ? <p style={{ color: 'var(--color-danger)', fontSize: 13, marginTop: 0 }}>{actionError}</p> : null}
        {previewUrl ? (
          <iframe
            src={previewUrl}
            title="Aperçu du bulletin de paie"
            style={{ width: '100%', height: '65vh', border: 'none', display: 'block' }}
          />
        ) : !previewLoading && !actionError ? (
          <p style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>Chargement de l’aperçu…</p>
        ) : null}
      </Sheet>
    </>
  );
}
