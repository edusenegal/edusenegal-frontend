import { request, sessionContext } from '@/api/client';
import type {
  CopyYearConfigRequestDto,
  CreateAcademicYearRequestDto,
  CloseAndRolloverRequestDto,
  OpenYearRequestDto,
  UserResponseDto,
  RolloverPreviewDto,
  RolloverReportDto,
  SchoolResponseDto,
  UpdateSchoolRequestDto,
  YearOpeningYearDto,
} from '@/types/api';
import type { SchoolPort } from '@/services/ports';
import type { AcademicYear, CloseRolloverInput, RolloverPreview, RolloverReport, School } from '@/types/domain';

/**
 * Portage réel — lecture, couleurs (task #231), logo et coordonnées
 * (nouvelle demande direction — logo/téléphone/e-mail modifiables depuis
 * Paramètres). `School.type` (domain) est en réalité l'OWNERSHIP de
 * l'établissement ('public'/'prive', nommage historique trompeur — ne pas
 * confondre avec le type pédagogique LYCEE/COLLEGE/… porté par
 * `SchoolResponseDto.type`/`ApiSchoolType`). Résolu ici depuis
 * `SchoolResponseDto.ownership` pour que l'écran "Demandes de salaire"
 * puisse bloquer la création côté UI pour une école PUBLIQUE (voir
 * `SalaryRequestsPage`), en miroir du garde ajouté côté `payment-service`.
 */
function fromSchoolResponse(dto: SchoolResponseDto): School {
  return {
    id: dto.id,
    name: dto.name,
    type: dto.ownership === 'PUBLIC' ? 'public' : 'prive',
    niveau: 'lycee',
    region: dto.region ?? '—',
    ia: dto.ia ?? null,
    ief: dto.ief ?? null,
    adresse: dto.address ?? '—',
    telephone: dto.phone ?? '—',
    email: dto.email ?? '—',
    logoUrl: dto.logoUrl ?? null,
    // Valeurs de repli alignées sur `tokens.css` (`--brand-sidebar-bg`/`--brand-primary`
    // par défaut) — task #231 : deux couleurs distinctes au lieu de l'unique `brandColor`.
    primaryColor: dto.primaryColor ?? '#0C241C',
    secondaryColor: dto.secondaryColor ?? '#1D9E75',
    devise: 'XOF',
  };
}

const YEAR_OPENING = '/api/v1/year-opening';

/** yyyy-mm-dd → dd/mm/yyyy (domaine `AcademicYear`). Vide → vide. */
function isoToFr(iso: string | null | undefined): string {
  if (!iso) return '';
  const [y, m, d] = (iso.split('T')[0] ?? iso).split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

/** dd/mm/yyyy → yyyy-mm-dd (requête backend `LocalDate`). */
function frToIso(fr: string): string {
  const parts = fr.split('/');
  if (parts.length === 3) {
    const [d, m, y] = parts;
    return `${y}-${(m ?? '').padStart(2, '0')}-${(d ?? '').padStart(2, '0')}`;
  }
  return fr; // déjà ISO
}

function fromYearOpening(dto: YearOpeningYearDto): AcademicYear {
  const statut: AcademicYear['statut'] =
    dto.status === 'OPEN'
      ? 'ouverte'
      : dto.status === 'CLOSING' || dto.status === 'CLOSED'
        ? 'cloturee'
        : 'planifiee';
  return {
    id: dto.id,
    label: dto.label,
    statut,
    dateDebut: isoToFr(dto.startDate),
    dateFin: isoToFr(dto.endDate),
  };
}

export function createSchoolApi(): Pick<
  SchoolPort,
  | 'getSchool'
  | 'updateBranding'
  | 'uploadLogo'
  | 'updateContactInfo'
  | 'listAcademicYears'
  | 'createAcademicYear'
  | 'copyYearConfig'
  | 'openExistingYear'
  | 'initiateClosing'
  | 'finalizeClosing'
  | 'closeAcademicYear'
  | 'previewRollover'
  | 'closeAndRollover'
> {
  async function getSchool(): Promise<School> {
    const { schoolId } = sessionContext();
    const dto = await request<SchoolResponseDto>(`/api/v1/schools/${encodeURIComponent(schoolId)}`);
    return fromSchoolResponse(dto);
  }

  return {
    getSchool,

    /**
     * Portage réel — `school-service` (`PUT /{schoolId}/colors?primary=&secondary=`,
     * task #231). Les deux couleurs sont des `@RequestParam` obligatoires côté backend :
     * quand l'écran n'en modifie qu'une, l'autre est complétée avec la valeur actuelle
     * (un aller-retour de plus, mais jamais de couleur écrasée par erreur). Le logo
     * (`logoUrl`) n'est pas géré ici — voir `uploadLogo`, qui prend un vrai fichier.
     */
    async updateBranding(patch): Promise<School> {
      const { schoolId } = sessionContext();
      const current = await getSchool();
      const primary = patch.primaryColor ?? current.primaryColor;
      const secondary = patch.secondaryColor ?? current.secondaryColor;
      const dto = await request<SchoolResponseDto>(
        `/api/v1/schools/${encodeURIComponent(schoolId)}/colors`,
        { method: 'PUT', query: { primary, secondary } },
      );
      return fromSchoolResponse(dto);
    },

    /**
     * Portage réel — `PUT /{schoolId}/logo` (multipart, même motif que
     * `SignaturesPort.updateMyAssets` pour le cachet/la signature).
     */
    async uploadLogo(file: File): Promise<School> {
      const { schoolId } = sessionContext();
      const formData = new FormData();
      formData.append('logo', file);
      const dto = await request<SchoolResponseDto>(
        `/api/v1/schools/${encodeURIComponent(schoolId)}/logo`,
        { method: 'PUT', formData },
      );
      return fromSchoolResponse(dto);
    },

    /**
     * Portage réel — `PUT /{schoolId}` (`UpdateSchoolRequest`), mise à jour
     * partielle : un champ omis ici reste inchangé côté backend (voir
     * `SchoolServiceImpl#updateSchool`), donc on n'envoie que téléphone/e-mail
     * sans relire/renvoyer adresse/ville/couleurs/ownership.
     */
    async updateContactInfo(patch): Promise<School> {
      const { schoolId } = sessionContext();
      const body: UpdateSchoolRequestDto = {};
      if (patch.telephone !== undefined) body.phone = patch.telephone;
      if (patch.email !== undefined) body.email = patch.email;
      if (patch.ia !== undefined) body.ia = patch.ia;
      if (patch.ief !== undefined) body.ief = patch.ief;
      const dto = await request<SchoolResponseDto>(
        `/api/v1/schools/${encodeURIComponent(schoolId)}`,
        { method: 'PUT', body },
      );
      return fromSchoolResponse(dto);
    },

    // ── Cycle de vie des années (year-opening-service) ──────────────
    async listAcademicYears(): Promise<AcademicYear[]> {
      const { schoolId } = sessionContext();
      const dtos = await request<YearOpeningYearDto[]>(
        `${YEAR_OPENING}/schools/${encodeURIComponent(schoolId)}/years`,
      );
      // Plus récentes d'abord (ouverte en tête, puis historique décroissant).
      return dtos.map(fromYearOpening).sort((a, b) => b.label.localeCompare(a.label, 'fr'));
    },

    async createAcademicYear(input): Promise<AcademicYear> {
      const { schoolId } = sessionContext();
      const body: CreateAcademicYearRequestDto = {
        schoolId,
        label: input.label,
        startDate: frToIso(input.dateDebut),
        endDate: frToIso(input.dateFin),
        ...(input.previousYearId ? { previousYearId: input.previousYearId } : {}),
        semesterCount: input.semesterCount ?? 2,
      };
      const dto = await request<YearOpeningYearDto>(`${YEAR_OPENING}/years`, { method: 'POST', body });
      return fromYearOpening(dto);
    },

    async copyYearConfig(input): Promise<AcademicYear> {
      const { schoolId } = sessionContext();
      const body: CopyYearConfigRequestDto = {
        schoolId,
        sourceYearId: input.sourceYearId,
        targetYearId: input.targetYearId,
        copyPeriodConfig: input.copyPeriodConfig ?? true,
        copySubjects: input.copySubjects ?? true,
        copyPaymentConfig: input.copyPaymentConfig ?? true,
        // Fenêtre d'inscription : dates propres à chaque année, non copiée.
        copyEnrollment: false,
      };
      const dto = await request<YearOpeningYearDto>(`${YEAR_OPENING}/copy-config`, { method: 'POST', body });
      return fromYearOpening(dto);
    },

    async openExistingYear(yearId): Promise<AcademicYear> {
      const { schoolId } = sessionContext();
      const body: OpenYearRequestDto = { schoolId, academicYearId: yearId };
      const dto = await request<YearOpeningYearDto>(`${YEAR_OPENING}/open`, { method: 'POST', body });
      return fromYearOpening(dto);
    },

    async initiateClosing(yearId): Promise<AcademicYear> {
      const dto = await request<YearOpeningYearDto>(
        `${YEAR_OPENING}/years/${encodeURIComponent(yearId)}/close`,
        { method: 'POST' },
      );
      return fromYearOpening(dto);
    },

    async finalizeClosing(yearId): Promise<AcademicYear> {
      const dto = await request<YearOpeningYearDto>(
        `${YEAR_OPENING}/years/${encodeURIComponent(yearId)}/finalize-closing`,
        { method: 'POST' },
      );
      return fromYearOpening(dto);
    },

    // ── Clôture-bascule en une action (year-opening-service) ────────
    async previewRollover(yearId): Promise<RolloverPreview> {
      const { schoolId } = sessionContext();
      const dto = await request<RolloverPreviewDto>(
        `${YEAR_OPENING}/years/${encodeURIComponent(yearId)}/rollover-preview?schoolId=${encodeURIComponent(schoolId)}`,
      );
      return {
        ready: dto.ready,
        readinessMessage: dto.readinessMessage ?? null,
        classesToRecreate: dto.classesToRecreate,
        promotedCount: dto.promotedCount,
        retainedCount: dto.retainedCount,
        graduatedCount: dto.graduatedCount,
        excludedCount: dto.excludedCount,
        atRisk: (dto.atRisk ?? []).map((a) => ({
          studentId: a.studentId,
          classId: a.classId,
          annualAverage: a.annualAverage,
        })),
      };
    },

    async closeAndRollover(yearId, input: CloseRolloverInput): Promise<RolloverReport> {
      const { schoolId, userId } = sessionContext();
      // Signature = nom du directeur authentifié (cf. academic closeResultsYear) ;
      // l'acte de confirmer la clôture tient lieu de signature.
      let directorSignature = input.directorSignature;
      if (!directorSignature) {
        const director = await request<UserResponseDto>(`/api/v1/users/${encodeURIComponent(userId)}`);
        directorSignature = `${director.firstName} ${director.lastName}`;
      }
      const body: CloseAndRolloverRequestDto = {
        schoolId,
        newYearLabel: input.newYearLabel,
        newYearStartDate: frToIso(input.newYearStartDate),
        newYearEndDate: frToIso(input.newYearEndDate),
        semesterCount: input.semesterCount ?? 0,
        copyPeriodConfig: input.copyPeriodConfig ?? true,
        copySubjects: input.copySubjects ?? true,
        directorSignature,
        exceptionalPromotions: input.exceptionalPromotions,
        force: input.force ?? false,
        ...(input.closureReason ? { closureReason: input.closureReason } : {}),
      };
      const dto = await request<RolloverReportDto>(
        `${YEAR_OPENING}/years/${encodeURIComponent(yearId)}/close-and-rollover`,
        { method: 'POST', body },
      );
      return {
        newYearId: dto.newYearId,
        newYearLabel: dto.newYearLabel,
        closedYearId: dto.closedYearId,
        classesCreated: dto.classesCreated,
        promotedCount: dto.promotedCount,
        retainedCount: dto.retainedCount,
        graduatedCount: dto.graduatedCount,
        unplacedCount: dto.unplacedCount,
        unplaced: (dto.unplaced ?? []).map((u) => ({
          studentId: u.studentId,
          fromClassId: u.fromClassId,
          fromClassName: u.fromClassName,
          fromLevel: u.fromLevel,
          fromSeries: u.fromSeries,
          fromTag: u.fromTag,
          nextLevel: u.nextLevel,
          reason: u.reason,
          decision: u.decision,
        })),
      };
    },

    /**
     * Clôture simple (compat) : initiate puis finalize. Le guichet unique
     * (CloseYearWizard) n'utilise pas ceci — il orchestre les étapes avec la
     * bascule entre les deux.
     */
    async closeAcademicYear(yearId): Promise<AcademicYear> {
      const { schoolId } = sessionContext();
      await request<YearOpeningYearDto>(
        `${YEAR_OPENING}/years/${encodeURIComponent(yearId)}/close`,
        { method: 'POST' },
      );
      const dto = await request<YearOpeningYearDto>(
        `${YEAR_OPENING}/years/${encodeURIComponent(yearId)}/finalize-closing`,
        { method: 'POST' },
      );
      void schoolId;
      return fromYearOpening(dto);
    },
  };
}
