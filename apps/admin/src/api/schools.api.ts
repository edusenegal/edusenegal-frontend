import { request } from '@/api/client';
import { AppError } from '@/services/errors';
import type { AdminSchoolDto, AssignPackRequestDto, SubscriptionDto } from '@/types/api';
import type { AdminSchoolsPort } from '@/services/ports';
import type { SchoolTenant, Subscription, SubscriptionStatus } from '@/types/domain';

function toTenant(d: AdminSchoolDto): SchoolTenant {
  return {
    id: d.id,
    name: d.name,
    indicatif: d.indicatif ?? '—',
    sigle: d.sigle ?? null,
    region: d.region ?? null,
    type: d.type ?? null,
    ownership: d.ownership ?? null,
    city: d.city ?? null,
    phone: d.phone ?? null,
    email: d.email ?? null,
    directorId: d.directorId ?? null,
    logoUrl: d.logoUrl ?? null,
    active: d.active ?? true,
  };
}

function toSubscription(d: SubscriptionDto): Subscription {
  const status = (['ACTIVE', 'SUSPENDED', 'CANCELLED'].includes(d.status) ? d.status : 'ACTIVE') as SubscriptionStatus;
  return {
    schoolId: d.schoolId,
    packCode: d.packCode,
    status,
    startedAt: d.startedAt ?? null,
    endedAt: d.endedAt ?? null,
    limitOverrides: d.limitOverrides ?? {},
  };
}

export function createSchoolsApi(): AdminSchoolsPort {
  return {
    async list(): Promise<SchoolTenant[]> {
      const dtos = await request<AdminSchoolDto[]>('/api/v1/schools');
      return dtos.map(toTenant).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    },

    async getSubscription(schoolId): Promise<Subscription | null> {
      try {
        const d = await request<SubscriptionDto>(
          `/api/v1/admin/schools/${encodeURIComponent(schoolId)}/subscription`,
        );
        return toSubscription(d);
      } catch (e) {
        // Pas d'abonnement encore assigné : le backend répond 404 → null.
        if (e instanceof AppError && (e.status === 404 || e.kind === 'notFound')) return null;
        throw e;
      }
    },

    async assignPack(schoolId, packCode): Promise<Subscription> {
      const body: AssignPackRequestDto = { packCode };
      const d = await request<SubscriptionDto>(
        `/api/v1/admin/schools/${encodeURIComponent(schoolId)}/subscription`,
        { method: 'PUT', body },
      );
      return toSubscription(d);
    },
  };
}
