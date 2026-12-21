import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Field, Input, Sheet, StateView, Textarea, useConfirm, type BadgeTone } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { fmtBytes } from '@/utils/format';
import type { TimetableSlot } from '@/types/domain';
import type { CahierEntry, DevoirType } from '@/types/cahier';

interface SlotDetailSheetProps {
  slot: TimetableSlot | null;
  /** Date réelle de cette occurrence du créneau (résolue par `SchedulePage`). */
  slotDate: Date | null;
  onClose(): void;
}

const VISA_LABEL: Record<CahierEntry['visaStatus'], string> = {
  EN_ATTENTE: 'À viser',
  VISE: 'Visé',
  OBSERVATION: 'Observation',
};
const VISA_TONE: Record<CahierEntry['visaStatus'], BadgeTone> = {
  EN_ATTENTE: 'warning',
  VISE: 'success',
  OBSERVATION: 'danger',
};

interface DraftDevoir {
  enonce: string;
  dateRemise: string;
  type: DevoirType;
}

/** Combine une date calendaire et une heure "HH:mm" en un instant précis. */
function atTime(date: Date, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours ?? 0, minutes ?? 0);
}
function pad(n: number): string {
  return String(n).padStart(2, '0');
}
function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Détail d'un créneau — ouvert en cliquant sur un cours dans `SchedulePage`.
 * Permet de remplir / consulter le CAHIER DE TEXTE de cette séance (même pour
 * un cours déjà passé — le cahier se remplit après coup ; il n'est verrouillé
 * qu'après le visa de la direction), d'ajouter une note de préparation et d'y
 * rattacher des fichiers.
 */
export function SlotDetailSheet({ slot, slotDate, onClose }: SlotDetailSheetProps) {
  const { timetable, courseDocuments, cahier } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [description, setDescription] = useState(slot?.description ?? '');
  const [chapitre, setChapitre] = useState('');
  const [savedSlotId, setSavedSlotId] = useState(slot?.id ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Cahier de texte de la séance (état local, resynchronisé ci-dessous).
  const [cahierLoadedFor, setCahierLoadedFor] = useState<string | null>(null);
  const [cahierId, setCahierId] = useState<string | null>(null);
  const [cahierTitre, setCahierTitre] = useState('');
  const [cahierContenu, setCahierContenu] = useState('');
  const [cahierDevoirs, setCahierDevoirs] = useState<DraftDevoir[]>([]);
  const [cahierLocked, setCahierLocked] = useState(false);
  const [cahierVisa, setCahierVisa] = useState<CahierEntry['visaStatus']>('EN_ATTENTE');
  const [cahierObs, setCahierObs] = useState<string | null>(null);

  const isoDate = slotDate ? toISODate(slotDate) : '';

  if (slot && slot.id !== savedSlotId) {
    setDescription(slot.description ?? '');
    setChapitre('');
    setSavedSlotId(slot.id);
  }

  const isPast = slot && slotDate ? atTime(slotDate, slot.heureFin) < new Date() : false;

  const documentsQuery = useQuery({
    queryKey: ['course-documents', 'slot', slot?.id],
    queryFn: () => courseDocuments.listForSlot(slot!.id),
    enabled: slot !== null,
  });

  const cahierQuery = useQuery({
    queryKey: ['cahier', slot?.classId],
    queryFn: () => cahier.listByClass(slot!.classId, slot!.subjectId ?? undefined),
    enabled: slot !== null && slot.subjectId !== null,
  });
  const matched = (cahierQuery.data ?? []).find(
    (e) => e.date === isoDate && (e.timetableSlotId === slot?.id || (slot?.subjectId != null && e.subjectId === slot.subjectId)),
  );
  // Resynchronise l'éditeur quand le créneau, la date OU l'entrée résolue changent.
  const cahierKey = `${slot?.id ?? ''}|${isoDate}|${matched?.id ?? 'new'}`;
  if (slot && cahierKey !== cahierLoadedFor) {
    setCahierLoadedFor(cahierKey);
    setCahierId(matched?.id ?? null);
    setCahierTitre(matched?.titre ?? '');
    setCahierContenu(matched?.contenu ?? '');
    setCahierDevoirs((matched?.devoirs ?? []).map((d) => ({ enonce: d.enonce, dateRemise: d.dateRemise ?? '', type: (d.type ?? 'EXERCICE') as DevoirType })));
    setCahierLocked(matched?.locked ?? false);
    setCahierVisa(matched?.visaStatus ?? 'EN_ATTENTE');
    setCahierObs(matched?.visaObservation ?? null);
  }

  const saveCahier = useMutation({
    mutationFn: () =>
      cahier.upsert({
        id: cahierId ?? undefined,
        classId: slot!.classId,
        subjectId: slot!.subjectId ?? '',
        date: isoDate,
        period: `${slot!.heureDebut}-${slot!.heureFin}`,
        timetableSlotId: slot!.id,
        titre: cahierTitre.trim(),
        contenu: cahierContenu.trim(),
        devoirs: cahierDevoirs
          .filter((d) => d.enonce.trim())
          .map((d) => ({ enonce: d.enonce.trim(), dateRemise: d.dateRemise || null, type: d.type })),
      }),
    onSuccess: (saved) => {
      setError(null);
      setCahierId(saved.id);
      queryClient.invalidateQueries({ queryKey: ['cahier', slot?.classId] });
    },
    onError: () => setError('Impossible d’enregistrer le cahier de texte.'),
  });

  function patchCahierDevoir(i: number, patch: Partial<DraftDevoir>) {
    setCahierDevoirs((list) => list.map((d, idx) => (idx === i ? { ...d, ...patch } : d)));
  }

  const saveDescription = useMutation({
    mutationFn: (value: string) => timetable.updateDescription(slot!.id, value.trim() || null),
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['timetable', 'mine'] });
    },
    onError: () => setError('Impossible d’enregistrer la description.'),
  });

  const uploadFile = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Aucun fichier sélectionné.');
      if (!chapitre.trim()) throw new Error('Le chapitre est obligatoire.');
      return courseDocuments.upload({
        classId: slot!.classId,
        subjectId: slot!.subjectId ?? undefined,
        timetableSlotId: slot!.id,
        type: 'ressource',
        titre: chapitre.trim(),
        file,
      });
    },
    onSuccess: () => {
      setFile(null);
      setChapitre('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      queryClient.invalidateQueries({ queryKey: ['course-documents', 'slot', slot?.id] });
    },
    onError: () => setError('Échec du dépôt du fichier.'),
  });

  const removeFile = useMutation({
    mutationFn: (documentId: string) => courseDocuments.remove(documentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['course-documents', 'slot', slot?.id] }),
  });

  const cahierReadOnly = cahierLocked;
  const canSaveCahier = Boolean(slot?.subjectId) && cahierTitre.trim() !== '' && cahierContenu.trim() !== '';

  return (
    <Sheet title={slot ? `${slot.matiere ?? 'Créneau'} — ${slot.classe}` : 'Créneau'} open={slot !== null} onClose={onClose}>
      {slot ? (
        <div className="flex-col gap-16">
          <div className="text-body text-muted">
            {slot.jour} · {slot.heureDebut} – {slot.heureFin}
            {slot.salle ? <> · Salle {slot.salle}</> : null}
          </div>

          {/* ── Cahier de texte de la séance ─────────────────────────── */}
          <div style={{ border: '1px solid var(--color-border)', borderRadius: 10, padding: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <h3 style={{ fontSize: 13.5, margin: 0 }}>Cahier de texte de la séance</h3>
              <Badge tone={VISA_TONE[cahierVisa]}>{VISA_LABEL[cahierVisa]}</Badge>
            </div>

            {!slot.subjectId ? (
              <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', margin: 0 }}>
                La matière de ce créneau n’est pas définie — le cahier de texte ne peut pas y être rattaché.
              </p>
            ) : (
              <StateView loading={cahierQuery.isLoading} error={cahierQuery.error} empty={false}>
                {cahierReadOnly ? (
                  <p style={{ fontSize: 12.5, margin: '0 0 8px' }}>
                    <strong>Séance visée — lecture seule.</strong>
                    {cahierObs ? <span style={{ color: 'var(--color-danger)' }}> Observation : {cahierObs}</span> : null}
                  </p>
                ) : cahierVisa === 'OBSERVATION' && cahierObs ? (
                  <p style={{ fontSize: 12.5, margin: '0 0 8px', color: 'var(--color-danger)' }}>
                    Observation de la direction : {cahierObs} — corrigez puis réenregistrez.
                  </p>
                ) : null}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <Field label="Leçon / chapitre">
                    <Input value={cahierTitre} disabled={cahierReadOnly} onChange={(e) => setCahierTitre(e.target.value)} />
                  </Field>
                  <Field label="Contenu réellement fait">
                    <Textarea rows={4} value={cahierContenu} disabled={cahierReadOnly} onChange={(e) => setCahierContenu(e.target.value)} />
                  </Field>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 600 }}>Devoirs</span>
                      {!cahierReadOnly ? (
                        <Button variant="ghost" size="sm" onClick={() => setCahierDevoirs((l) => [...l, { enonce: '', dateRemise: '', type: 'EXERCICE' }])}>
                          + Ajouter
                        </Button>
                      ) : null}
                    </div>
                    {cahierDevoirs.length === 0 ? (
                      <p className="text-muted" style={{ fontSize: 12, margin: 0 }}>Aucun devoir.</p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {cahierDevoirs.map((d, i) => (
                          <div key={i} style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'end' }}>
                            <div style={{ flex: 2, minWidth: 140 }}>
                              <Field label="Énoncé"><Input value={d.enonce} disabled={cahierReadOnly} onChange={(e) => patchCahierDevoir(i, { enonce: e.target.value })} /></Field>
                            </div>
                            <div style={{ width: 130 }}>
                              <Field label="À rendre"><Input type="date" value={d.dateRemise} disabled={cahierReadOnly} onChange={(e) => patchCahierDevoir(i, { dateRemise: e.target.value })} /></Field>
                            </div>
                            {!cahierReadOnly ? (
                              <Button variant="ghost" size="sm" onClick={() => setCahierDevoirs((l) => l.filter((_, idx) => idx !== i))}>Retirer</Button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {!cahierReadOnly ? (
                    <Button variant="primary" size="sm" loading={saveCahier.isPending} disabled={!canSaveCahier} onClick={() => saveCahier.mutate()}>
                      {cahierId ? 'Mettre à jour le cahier' : 'Enregistrer le cahier'}
                    </Button>
                  ) : null}
                </div>
              </StateView>
            )}
          </div>

          {isPast ? (
            <p style={{ fontSize: 12.5, color: 'var(--color-text-muted)', margin: 0 }}>
              Ce créneau est déjà passé — vous pouvez toujours renseigner le cahier, compléter la description et joindre les documents du cours.
            </p>
          ) : null}

          <Field label="Description / note de préparation">
            <Textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <Button type="button" variant="primary" size="sm" loading={saveDescription.isPending} onClick={() => saveDescription.mutate(description)}>
            Enregistrer la description
          </Button>

          <div>
            <h3 style={{ fontSize: 13.5, margin: '0 0 8px' }}>Fichiers joints</h3>
            <StateView loading={documentsQuery.isLoading} error={documentsQuery.error} empty={documentsQuery.data?.length === 0}>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(documentsQuery.data ?? []).map((doc) => (
                  <li key={doc.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid var(--color-border)', borderRadius: 8, padding: '6px 10px' }}>
                    <a href={doc.downloadUrl} target="_blank" rel="noreferrer" className="text-body">{doc.titre}</a>
                    <span className="flex items-center gap-8">
                      <span className="text-xs text-faint">{fmtBytes(doc.fileSizeBytes)}</span>
                      <Button variant="ghost" size="sm" onClick={() => { void confirm({ title: 'Supprimer le document', message: 'Supprimer ce document du créneau ?', danger: true }).then((ok) => { if (ok) removeFile.mutate(doc.id); }); }}>
                        Supprimer
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            </StateView>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
              <Field label="Chapitre" hint="Nom du chapitre associé au fichier déposé.">
                <Input value={chapitre} onChange={(e) => setChapitre(e.target.value)} placeholder="Ex: Chapitre 3 — Les fractions" />
              </Field>
              <div className="flex items-center gap-8">
                <input ref={fileInputRef} type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} style={{ fontSize: 12.5 }} />
                <Button variant="secondary" size="sm" loading={uploadFile.isPending} disabled={!file || !chapitre.trim()} onClick={() => uploadFile.mutate()}>
                  Ajouter
                </Button>
              </div>
            </div>
          </div>

          {error ? <p style={{ color: 'var(--color-danger)', fontSize: 13, margin: 0 }}>{error}</p> : null}
        </div>
      ) : null}
    </Sheet>
  );
}
