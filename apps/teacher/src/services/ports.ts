/**
 * Frontières entre l'interface et les données — espace enseignant.
 *
 * Les écrans ne connaissent que ces interfaces ; `src/api/*.api.ts` les
 * implémente contre le backend réel (voir le README, section "Architecture").
 */

import type { CahierEntry, UpsertCahierEntryInput } from '@/types/cahier';
import type {
  AppNotification,
  AssessmentType,
  AttendanceSession,
  AttendanceStudentEntry,
  CashPaymentNotice,
  ClassRoom,
  Complaint,
  ComplaintType,
  CourseDocument,
  CourseDocumentType,
  DiscussionGroup,
  ExamEvent,
  ExamType,
  GenerateQuizInput,
  Grade,
  GradeDispute,
  GradeDisputeDecisionInput,
  GradeHistoryEntry,
  GroupMember,
  GroupMessage,
  LeaveRequest,
  MessageKind,
  MyClass,
  PersonalDocument,
  PersonalDocumentOwnerType,
  PersonalDocumentType,
  Quiz,
  RequestLeaveInput,
  RoomAvailability,
  SalarySlip,
  School,
  SemesterResult,
  StudentRosterEntry,
  Subject,
  TeacherProfile,
  TimetableSlot,
} from '@/types/domain';

export interface AuthPort {
  /**
   * `loginByPhone` dit à la passerelle si `identifier` est un numéro de
   * téléphone ou un matricule école — l'écran de connexion expose ce choix
   * explicitement, voir `LoginPage`.
   */
  login(identifier: string, password: string, loginByPhone: boolean): Promise<TeacherProfile>;
  logout(): Promise<void>;
  currentTeacher(): Promise<TeacherProfile>;
  changePassword(newPassword: string): Promise<void>;
  /** Bascule l'école active — enseignant multi-écoles, voir `SchoolSelectionPage`. */
  switchSchool(schoolId: string): Promise<TeacherProfile>;
  /** Photo de profil de l'enseignant connecté — voir `UserServiceImpl#updateProfilePhoto`. */
  updateMyPhoto(file: File): Promise<TeacherProfile>;
  /** `PUT /users/{userId}` (mise à jour partielle, voir `UserServiceImpl#updateUser`). */
  updateMyEmail(email: string): Promise<TeacherProfile>;
}

/** Lecture seule — l'enseignant ne modifie ni le branding ni l'année scolaire. */
export interface SchoolPort {
  getSchool(): Promise<School>;
  /** Fiche d'une école précise, par id — choix d'école au multi-établissement. */
  getSchoolById(schoolId: string): Promise<School>;
}

/** Matières enseignées par le professeur connecté — résolu depuis son profil. */
export interface SubjectsPort {
  listMine(): Promise<Subject[]>;
}

export interface MyClassesPort {
  /** Classes où le professeur connecté enseigne (principal, itinérant, ou simplement un créneau à l'emploi du temps). */
  list(): Promise<MyClass[]>;
  /** Roster d'une classe — ids résolus en noms via `GET /users/{id}` (voir `myClasses.api.ts`). */
  roster(classId: string): Promise<StudentRosterEntry[]>;
}

export interface TimetablePort {
  /** Emploi du temps hebdomadaire du professeur connecté, toutes classes confondues. */
  mine(): Promise<TimetableSlot[]>;
  /** Note de préparation libre sur un créneau — vide/null pour l'effacer. */
  updateDescription(slotId: string, description: string | null): Promise<TimetableSlot>;
}

export interface GradesPort {
  /** Notes d'une classe pour une matière/semestre. */
  listForClass(classId: string, subjectId: string, semesterNumber: number): Promise<Grade[]>;
  enter(input: {
    classId: string;
    studentId: string;
    subjectId: string;
    semestre: number;
    type: AssessmentType;
    session: 1 | 2;
    valeur: number;
    coefficient: number;
    commentaire?: string;
  }): Promise<Grade>;
  /** Saisie en masse pour toute une classe — une valeur par élève, même type/coefficient. */
  enterBulk(input: {
    classId: string;
    subjectId: string;
    semestre: number;
    type: AssessmentType;
    session: 1 | 2;
    coefficient: number;
    entries: { studentId: string; valeur: number; commentaire?: string; absent: boolean }[];
  }): Promise<{ requested: number; saved: number; updated: number; failed: number }>;
  update(gradeId: string, valeur: number, commentaire?: string): Promise<Grade>;
  /** Historique des modifications d'une note — traçabilité, visible tant qu'on a le droit de voir la note. */
  history(gradeId: string): Promise<GradeHistoryEntry[]>;
}

export interface GradeDisputesPort {
  /** Réclamations en attente d'une décision du professeur connecté (niveau 1). */
  listPending(): Promise<GradeDispute[]>;
  decide(disputeId: string, decision: GradeDisputeDecisionInput): Promise<GradeDispute>;
}

export interface ResultsPort {
  /** `null` si les moyennes de ce semestre ne sont pas encore disponibles. */
  getStudentSemesterResult(studentId: string, semesterNumber: number): Promise<SemesterResult | null>;
  /** Télécharge le PDF du bulletin (déclenche l'enregistrement local). */
  downloadBulletinPdf(studentId: string, semesterNumber: number): Promise<void>;
  /**
   * Même PDF que `downloadBulletinPdf`, mais renvoyé en mémoire (pas
   * d'enregistrement local déclenché) — pour l'aperçu en popup avant
   * téléchargement. `filename` est celui que `downloadBulletinPdf`
   * utiliserait, réutilisable tel quel si l'utilisateur télécharge depuis
   * l'aperçu.
   */
  getBulletinPdfBlob(studentId: string, semesterNumber: number): Promise<{ blob: Blob; filename: string }>;
}

export interface AttendancePort {
  mark(input: {
    classId: string;
    subjectId: string;
    date: string; // yyyy-mm-dd
    period: string;
    eleves: AttendanceStudentEntry[];
  }): Promise<void>;
  /** Feuille d'appel déjà saisie pour une classe à une date donnée — `null` si rien n'a encore été saisi. */
  getSheet(classId: string, subjectId: string, date: string): Promise<{
    totalStudents: number;
    present: number;
    absent: number;
    attendanceRate: number;
    students: AttendanceStudentEntry[];
  } | null>;
  /** Historique de l'appel déjà saisi par ce professeur, sur une période (item #401). */
  getHistory(from: string, to: string): Promise<AttendanceSession[]>;
}

/**
 * Documents pédagogiques d'une matière (cours, exercices, corrigés, sujets
 * d'examen, ressources). Backend : `document-service`, `/api/v1/documents`.
 */
export interface CourseDocumentsPort {
  list(subjectId: string): Promise<CourseDocument[]>;
  /** Documents rattachés à un créneau précis de l'emploi du temps. */
  listForSlot(timetableSlotId: string): Promise<CourseDocument[]>;
  upload(input: {
    subjectId?: string;
    classId?: string;
    timetableSlotId?: string;
    type: CourseDocumentType;
    titre: string;
    description?: string;
    file: File;
  }): Promise<CourseDocument>;
  remove(documentId: string): Promise<void>;
}

/**
 * Pièces personnelles de l'enseignant connecté (CNI, diplôme,
 * certification). Backend : `document-service`, `/api/v1/personal-documents`.
 */
export interface PersonalDocumentsPort {
  list(ownerId: string, ownerType: PersonalDocumentOwnerType): Promise<PersonalDocument[]>;
  upload(input: {
    ownerId: string;
    ownerType: PersonalDocumentOwnerType;
    type: PersonalDocumentType;
    titre: string;
    description?: string;
    file: File;
  }): Promise<PersonalDocument>;
  remove(documentId: string): Promise<void>;
}

export interface ExamsPort {
  listForClass(classId: string): Promise<ExamEvent[]>;
  schedule(input: {
    classId: string;
    subjectId: string;
    titre: string;
    type: ExamType;
    semestre: number;
    date: string; // yyyy-mm-dd
    heureDebut: string;
    heureFin: string;
    salle?: string;
  }): Promise<ExamEvent>;
  remove(examId: string): Promise<void>;
}

export interface RoomsPort {
  /** Catalogue des salles de l'école — consultation seule (gestion = direction). */
  list(): Promise<ClassRoom[]>;
  /** Disponibilité de toutes les salles pour un examen ponctuel (date, pas jour récurrent). */
  checkAvailability(input: {
    date?: string;
    heureDebut: string;
    heureFin: string;
    excludeExamId?: string;
  }): Promise<RoomAvailability[]>;
}

export interface LeavesPort {
  /** Congés du professeur connecté. */
  mine(): Promise<LeaveRequest[]>;
  request(input: RequestLeaveInput): Promise<LeaveRequest>;
}

/** Bulletins de salaire — lecture seule, voir `apps/director`. */
export interface PayslipsPort {
  mine(): Promise<SalarySlip[]>;
  /** Télécharge le PDF de la fiche de paie (déclenche l'enregistrement local). */
  downloadPdf(payslipId: string): Promise<void>;
  /** Mes avis de paiement en espèces en attente de confirmation. */
  pendingCashNotices(): Promise<CashPaymentNotice[]>;
  /** Confirme la réception — génère le bulletin, voir `CashPaymentNotice`. */
  confirmCashReceipt(requestId: string): Promise<void>;
  /** Conteste la réception (argent non reçu) — aucun bulletin généré. */
  rejectCashReceipt(requestId: string, reason?: string): Promise<void>;
}

export interface QuizPort {
  mine(): Promise<Quiz[]>;
  generate(input: GenerateQuizInput): Promise<Quiz>;
  publish(quizId: string): Promise<Quiz>;
  unpublish(quizId: string): Promise<Quiz>;
  remove(quizId: string): Promise<void>;
}

export interface MessagingPort {
  myGroups(): Promise<DiscussionGroup[]>;
  messages(groupId: string, page?: number, size?: number): Promise<GroupMessage[]>;
  send(groupId: string, input: { contenu?: string; type: MessageKind; fichier?: File }): Promise<GroupMessage>;
  markRead(groupId: string): Promise<void>;
  /** Membres du groupe avec leurs noms — panneau d'administration (admin du groupe). */
  members(groupId: string): Promise<GroupMember[]>;
  /** Met un membre en lecture seule. */
  blockMember(groupId: string, userId: string): Promise<void>;
  /** Rend la parole à un membre bloqué. */
  unblockMember(groupId: string, userId: string): Promise<void>;
  /** Retire un membre du groupe. */
  removeMember(groupId: string, userId: string): Promise<void>;
}

export interface NotificationsPort {
  mine(page?: number, size?: number): Promise<AppNotification[]>;
  unreadCount(): Promise<number>;
  markRead(notificationId: string): Promise<void>;
  markAllRead(): Promise<void>;
  remove(notificationId: string): Promise<void>;
  clearAll(): Promise<void>;
}

export interface ComplaintsPort {
  mine(): Promise<Complaint[]>;
  create(input: { type: ComplaintType; sujet: string; description: string; anonyme?: boolean }): Promise<Complaint>;
}

export interface AcademicConfigInfo {
  /** Nombre de périodes (semestres/trimestres) configurées par l'école. */
  periodCount: number;
  /** Libellé de période à afficher (« Semestre » ou « Trimestre »). */
  periodLabel: 'Semestre' | 'Trimestre';
}

export interface AcademicConfigPort {
  /** Config effective (école → niveau → classe). `null` si rien n'est posé. */
  getEffective(classId?: string): Promise<AcademicConfigInfo | null>;
}

export interface CahierPort {
  /** Séances du cahier de texte d'une classe (filtre matière optionnel). */
  listByClass(classId: string, subjectId?: string): Promise<CahierEntry[]>;
  /** Création (sans id) ou mise à jour (avec id) — rejetée si séance verrouillée. */
  upsert(input: UpsertCahierEntryInput): Promise<CahierEntry>;
  remove(id: string): Promise<void>;
}

export interface Services {
  cahier: CahierPort;
  auth: AuthPort;
  school: SchoolPort;
  subjects: SubjectsPort;
  myClasses: MyClassesPort;
  academicConfig: AcademicConfigPort;
  timetable: TimetablePort;
  grades: GradesPort;
  gradeDisputes: GradeDisputesPort;
  results: ResultsPort;
  attendance: AttendancePort;
  courseDocuments: CourseDocumentsPort;
  personalDocuments: PersonalDocumentsPort;
  exams: ExamsPort;
  rooms: RoomsPort;
  leaves: LeavesPort;
  payslips: PayslipsPort;
  quiz: QuizPort;
  messaging: MessagingPort;
  notifications: NotificationsPort;
  complaints: ComplaintsPort;
}
