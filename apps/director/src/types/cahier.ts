/**
 * Cahier de texte — types partagés (séance, devoir, visa).
 * Calqué sur `CahierEntryResponse` (schedule-service).
 */
export type VisaStatus = 'EN_ATTENTE' | 'VISE' | 'OBSERVATION';
export type DevoirType = 'EXERCICE' | 'DEVOIR_MAISON' | 'LECTURE' | 'PROJET' | 'AUTRE';

export interface CahierDevoir {
  enonce: string;
  dateRemise: string | null;
  type: DevoirType | null;
}

export interface CahierEntry {
  id: string;
  classId: string;
  className: string | null;
  academicYearId: string;
  subjectId: string;
  subjectName: string | null;
  teacherId: string;
  teacherName: string | null;
  timetableSlotId: string | null;
  date: string;
  period: string | null;
  titre: string;
  contenu: string;
  devoirs: CahierDevoir[];
  supportDocumentIds: string[];
  visaStatus: VisaStatus;
  visaObservation: string | null;
  locked: boolean;
  createdAt: string | null;
}

export interface UpsertCahierEntryInput {
  id?: string;
  classId: string;
  academicYearId?: string;
  subjectId: string;
  timetableSlotId?: string | null;
  date: string;
  period?: string | null;
  titre: string;
  contenu: string;
  devoirs: { enonce: string; dateRemise?: string | null; type?: DevoirType | null }[];
  supportDocumentIds?: string[];
}
