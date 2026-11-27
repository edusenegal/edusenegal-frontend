/**
 * DTO minimaux partagés avec `stores/auth.store`. Sur la branche `mock-api`,
 * l'auth ne produit pas de vrais jetons ; ces types décrivent la forme que la
 * branche `api` renverra (voir `src/api/auth.api.ts` côté branche api).
 */
export type UserRole =
  | 'LIBRARIAN'
  | 'DIRECTOR'
  | 'TEACHER'
  | 'SUPER_ADMIN'
  | string;

export type ApiSchoolType = 'PRIMAIRE' | 'COLLEGE' | 'LYCEE' | 'UNIVERSITE';

export interface LoginResponseDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  userId?: string;
  activeSchoolId?: string;
  schoolUserId?: string;
  schoolIndicatif?: string;
  role?: UserRole;
  schoolType?: ApiSchoolType;
  mustChangePassword: boolean;
}

/** Corps d'erreur renvoyé par la passerelle. */
export interface ApiErrorDto {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  code?: string;
}

/** Sous-ensemble de UserResponse (user-service) utilisé par l'auth. */
export interface UserResponseDto {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  role: UserRole;
  photoUrl?: string | null;
  accountStatus?: string;
}

/** Sous-ensemble de SchoolResponse (school-service) utilisé pour le branding. */
export interface SchoolResponseDto {
  id: string;
  name: string;
  type?: ApiSchoolType;
  region?: string;
  address?: string;
  phone?: string;
  logoUrl?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
}

// ── Console d'administration (SUPER_ADMIN) ──────────────────────
export interface AdminSchoolDto {
  id: string;
  name: string;
  slug?: string;
  sigle?: string | null;
  indicatif?: string;
  region?: string | null;
  type?: string;
  ownership?: string | null;
  logoUrl?: string | null;
  directorId?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  active?: boolean;
}

export interface PackLimitDto {
  limitType: string;
  maxPerMonth?: number | null;
  overagePolicy?: string;
}

export interface PackDto {
  id: string;
  code: string;
  label: string;
  priceMonthly?: number | null;
  currency?: string;
  active: boolean;
  featureCodes?: string[];
  limits?: PackLimitDto[];
}

export interface FeatureDto {
  id: string;
  code: string;
  label: string;
  category: string;
  description?: string | null;
  allowedRoles?: string[];
}

export interface SubscriptionDto {
  schoolId: string;
  packCode: string;
  status: string;
  startedAt?: string | null;
  endedAt?: string | null;
  limitOverrides?: Record<string, number>;
}

export interface CreatePackRequestDto {
  code: string;
  label: string;
  priceMonthly?: number | null;
  currency?: string;
  featureCodes: string[];
  limits?: PackLimitDto[];
}

export interface CreateFeatureRequestDto {
  code: string;
  label: string;
  category: string;
  description?: string;
  allowedRoles: string[];
}

export interface AssignPackRequestDto {
  packCode: string;
}
