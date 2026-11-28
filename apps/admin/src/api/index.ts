import { createAuthApi } from '@/api/auth.api';
import { createSchoolApi } from '@/api/school.api';
import { createLibraryApi } from '@/api/library.api';
import { createSchoolsApi } from '@/api/schools.api';
import { createCatalogApi } from '@/api/catalog.api';
import { createAdminProto } from '@/services/mock/admin-proto';
import type { Services } from '@/services/ports';

/** Assemblage des services HTTP — console d'administration (SUPER_ADMIN). */
export function createApiServices(): Services {
  return {
    auth: createAuthApi(),
    schools: createSchoolsApi(),
    catalog: createCatalogApi(),
    // Conservés de l'infra clonée (non routés dans la console admin).
    school: createSchoolApi(),
    library: createLibraryApi(),
    ...createAdminProto(),
  };
}
