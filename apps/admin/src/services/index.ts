/**
 * Assemblage des services — console d'administration.
 * PROTOTYPE : branché sur les services MOCK (toutes les pages peuplées, sans
 * backend). La branche API réelle reste disponible (`createApiServices`) pour
 * les domaines déjà servis (écoles, packs, abonnements) le jour du branchement.
 */
import { createMockServices } from '@/services/mock';
import type { Services } from '@/services/ports';

export const services: Services = createMockServices();

export const SERVICES_MODE: 'mock' | 'api' = 'mock';
