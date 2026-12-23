export type UserRole = 'admin' | 'professor' | 'student';
export type GradeLetter = 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'P' | 'F';
export type AppealStatus = 'Submitted' | 'Under Review' | 'Approved' | 'Rejected';
export type NotificationAudience = 'user' | 'all' | 'student' | 'professor' | 'admin';
export type NotificationCategory = 'Schedule' | 'Grade' | 'Appeal' | 'System';
export type MessageStatus = 'New' | 'Reviewed' | 'Resolved';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'erenyenger11@gmail.com';

export const UNIVERSITY_INFO = {
  name: 'Sri Sai University',
  location: 'Palampur, Himachal Pradesh',
  fullTitle: 'Sri Sai University, Palampur',
  address: 'Pathankot-Manali Highway (NH-154), Baijnath Road, VPO Sungal, Tehsil Palampur, District Kangra, Himachal Pradesh — 176061',
  phone: '+91-97365-01261',
  officePhone: '01894-236301',
  email: 'registrar@srisaiuniversity.org',
  controllerEmail: 'coe@srisaiuniversity.org',
  website: 'https://www.srisaiuniversity.org',
  academicSession: 'End-Term Dec 2026',
  projectAuthor: 'Sujal',
  projectCourse: 'Final Year BCA Project · Department of Computer Applications',
} as const;

export const DEPARTMENTS = [
  'Computer Applications',
  'Engineering & Technology',
  'Pharmacy',
  'Management & Business Administration',
  'Basic & Applied Sciences',
  'Legal Studies',
] as const;

export const PROGRAMS_BY_DEPT: Record<string, string[]> = {
  'Computer Applications': ['BCA', 'MCA'],
  'Engineering & Technology': ['B.Tech CSE', 'B.Tech Civil', 'B.Tech Electrical', 'B.Tech Mechanical'],
  Pharmacy: ['B.Pharm', 'D.Pharm'],
  'Management & Business Administration': ['BBA', 'MBA'],
  'Basic & Applied Sciences': ['B.Sc', 'M.Sc'],
  'Legal Studies': ['LL.B', 'B.A. LL.B'],
};

export const EXAM_SESSIONS = [
  'End-Term Dec 2026',
  'Mid-Term Oct 2026',
  'End-Term May 2026',
  'Supplementary Jan 2027',
] as const;

export const EXAM_ROOMS = [
  'Block A · Hall 101',
  'Block A · Hall 102',
  'Block B · Lab 201',
  'Block B · Lab 204',
  'Block C · Auditorium',
  'Library Reading Hall',
  'Pharmacy Block · Room 302',
  'Management Block · Seminar 1',
] as const;

export const ASSETS = {
  heroCampus: '/assets/aistudio/2_be486f88.jpg',
  campusBuilding: '/assets/aistudio/1_78efd997.jpg',
  naacBanner: '/assets/aistudio/3_682d6516.jpg',
  wordmarkLogo: '/assets/aistudio/ssu_wordmark_trimmed.png',
  libraryHall: '/src/assets/images/campus_library_hall_1798018764333.jpg',
  computerLab: '/src/assets/images/campus_computer_lab_1798018764590.jpg',
  crest: '/assets/aistudio/logo_9bdc1e3a.jpg',
} as const;

// Validation bounds synchronized verbatim with firebase-blueprint.json
export const FIELD_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  identifierPattern: /^[a-zA-Z0-9\-/]+$/,
  subjectCodePattern: /^[A-Z0-9-]+$/,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  timePattern: /^\d{2}:\d{2}$/,
  emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  reasonMin: 10,
  reasonMax: 600,
  remarksMax: 500,
  messageMin: 10,
  messageMax: 1500,
  notifMessageMax: 400,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  program: string;
  identifier: string;
  semester: number;
  onboardingComplete: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface DirectoryEntry {
  uid: string;
  displayName: string;
  role: UserRole;
  department: string;
  program: string;
  identifier: string;
  semester: number;
  updatedAt: unknown;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  department: string;
  program: string;
  semester: number;
  credits: number;
  professorUid: string;
  professorName: string;
  maxInternal: number;
  maxExternal: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ExamSchedule {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  department: string;
  program: string;
  semester: number;
  examDate: string;
  startTime: string;
  endTime: string;
  room: string;
  invigilatorName: string;
  session: string;
  published: boolean;
  createdByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface GradeRecord {
  id: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  department: string;
  program: string;
  semester: number;
  credits: number;
  session: string;
  internalMarks: number;
  externalMarks: number;
  totalMarks: number;
  gradeLetter: GradeLetter;
  gradePoint: number;
  status: 'Pass' | 'Fail';
  published: boolean;
  professorUid: string;
  updatedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ReEvaluation {
  id: string;
  gradeId: string;
  studentUid: string;
  studentName: string;
  rollNumber: string;
  subjectCode: string;
  subjectName: string;
  department: string;
  professorUid: string;
  previousTotal: number;
  previousGrade: GradeLetter;
  reason: string;
  status: AppealStatus;
  revisedInternal?: number;
  revisedExternal?: number;
  reviewerRemarks: string;
  reviewedByUid: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  audience: NotificationAudience;
  title: string;
  message: string;
  category: NotificationCategory;
  read: boolean;
  senderUid: string;
  createdAt: unknown;
}

export interface ContactMessage {
  id: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  status: MessageStatus;
  createdAt: unknown;
  updatedAt: unknown;
}

export type AppRoute =
  | '/'
  | '/about'
  | '/contact'
  | '/terms'
  | '/privacy'
  | '/auth'
  | '/portal'
  | '/portal/schedules'
  | '/portal/subjects'
  | '/portal/grading'
  | '/portal/results'
  | '/portal/admit-card'
  | '/portal/appeals'
  | '/portal/analytics'
  | '/portal/users'
  | '/portal/messages';
