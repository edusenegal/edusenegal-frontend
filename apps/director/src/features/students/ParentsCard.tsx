import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Field, Input, Sheet, StateView, useConfirm } from '@/components/ui';
import { useServices } from '@/hooks/useServices';
import { AppError } from '@/services/errors';
import { toast } from '@/services/toast';
import type { StudentParent } from '@/types/domain';

interface FormState {
  firstName: string;
  lastName: string;
  phone: string;
  profession: string;
}
const EMPTY: FormState = { firstName: '', lastName: '', phone: '', profession: '' };
const MAX_PARENTS = 3;

/**
 * Gestion des parents/tuteurs d'un élève par la direction (directeur/censeur) :
 * liste, ajout (résolu/créé par téléphone côté backend), édition
 * (nom, téléphone de contact, profession) et retrait. Plafond 3 parents.
 */
export function ParentsCard({ studentId }: { studentId: string }) {
  const { students } = useServices();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const parentsQuery = useQuery({
    queryKey: ['student-parents', studentId],
    queryFn: () => students.getParents(studentId),
  });
  const parents = parentsQuery.data ?? [];

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StudentParent | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);

  function openAdd() {
    setEditing(null);
    setForm(EMPTY);
    setError(null);
    setOpen(true);
  }
  function openEdit(p: StudentParent) {
    setEditing(p);
    setForm({
      firstName: p.prenom ?? '',
      lastName: p.nom ?? '',
      phone: p.tel && p.tel !== '—' ? p.tel : '',
      profession: p.profession ?? '',
    });
    setError(null);
    setOpen(true);
  }
  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['student-parents', studentId] });
    queryClient.invalidateQueries({ queryKey: ['student', studentId] });
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        await students.updateParent(editing.id, {
          firstName: form.firstName.trim() || undefined,
          lastName: form.lastName.trim() || undefined,
          phone: form.phone.trim() || undefined,
          profession: form.profession.trim(),
        });
      } else {
        if (!form.phone.trim()) throw new AppError('validation', 'Le téléphone du parent est requis.', 400);
        await students.addParent(studentId, {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phone: form.phone.trim(),
          profession: form.profession.trim() || undefined,
        });
      }
    },
    onSuccess: () => {
      setOpen(false);
      refresh();
      toast.success(editing ? 'Parent mis à jour.' : 'Parent ajouté.');
    },
    onError: (e: unknown) => setError(e instanceof AppError ? e.message : 'Enregistrement impossible.'),
  });

  const removeMutation = useMutation({
    mutationFn: (parentId: string) => students.removeParent(studentId, parentId),
    onSuccess: () => {
      refresh();
      toast.success('Parent retiré.');
    },
    onError: (e: unknown) => toast.error(e instanceof AppError ? e.message : 'Suppression impossible.'),
  });

  async function onRemove(p: StudentParent) {
    if (
      await confirm({
        title: 'Retirer ce parent ?',
        message: `${p.prenom} ${p.nom} ne sera plus lié à cet élève.`,
        danger: true,
      })
    ) {
      removeMutation.mutate(p.id);
    }
  }

  return (
    <Card style={{ marginTop: 'var(--space-md)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Parents / tuteurs</h3>
        <Button variant="secondary" size="sm" onClick={openAdd} disabled={parents.length >= MAX_PARENTS}>
          + Ajouter
        </Button>
      </div>
      <StateView
        loading={parentsQuery.isLoading}
        error={parentsQuery.error ? 'Parents indisponibles.' : null}
        empty={parents.length === 0}
        emptyLabel="Aucun parent lié. Ajoutez le père, la mère ou le tuteur."
      >
        <div>
          {parents.map((p, i) => (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 0',
                borderTop: i === 0 ? 'none' : '1px solid var(--color-border)',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>
                  {p.prenom} {p.nom}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)' }}>
                  {p.tel}
                  {p.profession ? ` · ${p.profession}` : ''}
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                Modifier
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onRemove(p)}>
                Retirer
              </Button>
            </div>
          ))}
        </div>
      </StateView>
      {parents.length >= MAX_PARENTS ? (
        <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '8px 0 0' }}>
          Maximum {MAX_PARENTS} parents par élève.
        </p>
      ) : null}

      <Sheet
        title={editing ? 'Modifier le parent' : 'Ajouter un parent'}
        open={open}
        onClose={() => setOpen(false)}
        footer={
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button variant="primary" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </div>
        }
      >
        <Field label="Prénom">
          <Input value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} placeholder="Ex. Fatou" />
        </Field>
        <Field label="Nom">
          <Input value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} placeholder="Ex. Ndiaye" />
        </Field>
        <Field label="Téléphone" required={!editing}>
          <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="Ex. 77 123 45 67" />
        </Field>
        <Field label="Profession">
          <Input value={form.profession} onChange={(e) => setForm((f) => ({ ...f, profession: e.target.value }))} placeholder="Ex. Commerçante" />
        </Field>
        {editing ? (
          <p style={{ fontSize: 12, color: 'var(--color-text-muted)', margin: '4px 0 0' }}>
            Modifier le téléphone change le contact (SMS). La connexion du parent reste liée à son numéro initial.
          </p>
        ) : null}
        {error ? <p style={{ color: 'var(--color-danger, #b23b3b)', fontSize: 13, margin: '8px 0 0' }}>{error}</p> : null}
      </Sheet>
    </Card>
  );
}
