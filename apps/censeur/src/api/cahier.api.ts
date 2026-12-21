import { request, sessionContext } from '@/api/client';
import { resolveYearId } from '@/api/context';
import type { CahierPort } from '@/services/ports';
import type { CahierEntry } from '@/types/cahier';

/** Cahier de texte — consultation et visa (schedule-service). */
export function createCahierApi(): CahierPort {
  return {
    async listByClass(classId: string): Promise<CahierEntry[]> {
      const { schoolId } = sessionContext();
      const academicYearId = await resolveYearId();
      return request<CahierEntry[]>(`/api/v1/cahier-de-texte/class/${encodeURIComponent(classId)}`, {
        query: { schoolId, academicYearId },
      });
    },

    async visa(id: string, status: 'VISE' | 'OBSERVATION', observation?: string): Promise<CahierEntry> {
      const { schoolId } = sessionContext();
      return request<CahierEntry>(`/api/v1/cahier-de-texte/${encodeURIComponent(id)}/visa`, {
        method: 'PUT',
        query: { schoolId },
        body: { status, observation: observation || null },
      });
    },

    async listRegister(from: string, to: string, classId?: string): Promise<CahierEntry[]> {
      const { schoolId } = sessionContext();
      return request<CahierEntry[]>('/api/v1/cahier-de-texte/school', {
        query: { schoolId, from, to, classId: classId || undefined },
      });
    },
  };
}
