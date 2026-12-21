import { request, sessionContext } from '@/api/client';
import { resolveYearId } from '@/api/context';
import type { CahierPort } from '@/services/ports';
import type { CahierEntry, UpsertCahierEntryInput } from '@/types/cahier';

/**
 * Cahier de texte — schedule-service (`/api/v1/cahier-de-texte`).
 * Création et mise à jour passent par le même POST (id dans le corps),
 * comme l'upsert côté backend.
 */
export function createCahierApi(): CahierPort {
  return {
    async listByClass(classId: string, subjectId?: string): Promise<CahierEntry[]> {
      const { schoolId } = sessionContext();
      const academicYearId = await resolveYearId();
      return request<CahierEntry[]>(`/api/v1/cahier-de-texte/class/${encodeURIComponent(classId)}`, {
        query: { schoolId, academicYearId, subjectId: subjectId || undefined },
      });
    },

    async upsert(input: UpsertCahierEntryInput): Promise<CahierEntry> {
      const { schoolId } = sessionContext();
      const academicYearId = input.academicYearId || (await resolveYearId());
      return request<CahierEntry>('/api/v1/cahier-de-texte', {
        method: 'POST',
        body: { ...input, schoolId, academicYearId },
      });
    },

    async remove(id: string): Promise<void> {
      const { schoolId } = sessionContext();
      await request<void>(`/api/v1/cahier-de-texte/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        query: { schoolId },
      });
    },
  };
}
