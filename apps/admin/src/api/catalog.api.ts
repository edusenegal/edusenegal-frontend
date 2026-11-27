import { request } from '@/api/client';
import type {
  CreateFeatureRequestDto,
  CreatePackRequestDto,
  FeatureDto,
  PackDto,
} from '@/types/api';
import type { CatalogPort } from '@/services/ports';
import type { CreateFeatureInput, CreatePackInput, Feature, OveragePolicy, Pack } from '@/types/domain';

const CATALOG = '/api/v1/admin/catalog';

function toPack(d: PackDto): Pack {
  return {
    id: d.id,
    code: d.code,
    label: d.label,
    priceMonthly: d.priceMonthly ?? null,
    currency: d.currency ?? 'XOF',
    active: d.active,
    featureCodes: d.featureCodes ?? [],
    limits: (d.limits ?? []).map((l) => ({
      limitType: l.limitType,
      maxPerMonth: l.maxPerMonth ?? null,
      overagePolicy: (['BLOCK', 'BILL_EXTRA', 'ALLOW'].includes(l.overagePolicy ?? '')
        ? l.overagePolicy
        : 'BLOCK') as OveragePolicy,
    })),
  };
}

function toFeature(d: FeatureDto): Feature {
  return {
    id: d.id,
    code: d.code,
    label: d.label,
    category: d.category,
    description: d.description ?? null,
    allowedRoles: d.allowedRoles ?? [],
  };
}

export function createCatalogApi(): CatalogPort {
  return {
    async listPacks(): Promise<Pack[]> {
      const dtos = await request<PackDto[]>(`${CATALOG}/packs`);
      return dtos.map(toPack).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    },

    async getPack(code): Promise<Pack> {
      const d = await request<PackDto>(`${CATALOG}/packs/${encodeURIComponent(code)}`);
      return toPack(d);
    },

    async createPack(input: CreatePackInput): Promise<Pack> {
      const body: CreatePackRequestDto = {
        code: input.code.trim(),
        label: input.label.trim(),
        priceMonthly: input.priceMonthly ?? null,
        currency: input.currency ?? 'XOF',
        featureCodes: input.featureCodes,
        limits: input.limits.map((l) => ({
          limitType: l.limitType,
          maxPerMonth: l.maxPerMonth,
          overagePolicy: l.overagePolicy,
        })),
      };
      const d = await request<PackDto>(`${CATALOG}/packs`, { method: 'POST', body });
      return toPack(d);
    },

    async updatePackFeatures(code, featureCodes): Promise<Pack> {
      const d = await request<PackDto>(`${CATALOG}/packs/${encodeURIComponent(code)}/features`, {
        method: 'PUT',
        body: featureCodes,
      });
      return toPack(d);
    },

    async listFeatures(): Promise<Feature[]> {
      const dtos = await request<FeatureDto[]>(`${CATALOG}/features`);
      return dtos.map(toFeature).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    },

    async createFeature(input: CreateFeatureInput): Promise<Feature> {
      const body: CreateFeatureRequestDto = {
        code: input.code.trim(),
        label: input.label.trim(),
        category: input.category,
        description: input.description,
        allowedRoles: input.allowedRoles,
      };
      const d = await request<FeatureDto>(`${CATALOG}/features`, { method: 'POST', body });
      return toFeature(d);
    },
  };
}
