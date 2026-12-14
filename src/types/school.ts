export type LanguageCode = 'EN' | 'SO' | 'AR';
export type CalendarSystem = 'Gregorian' | 'Ethiopian';

export type UserPosition = 'admin' | 'finance' | 'teacher' | 'student' | 'parent' | 'pending';

export const STAFF_UIDS = {
  ADMIN: 'bR0pV4iTNmN8PUvf0RrTmyuDwiA3',
  FINANCE: 'eWUIIvpKwXafozguBqteDu2E0S92',
  TEACHER: 'PASTE_TEACHER_UID_HERE',
  DEFAULT_TEACHER_CLASS: 's3drjzaxtDMPsQswX9G1CondlVW2',
  FIRST_NAMED_TEACHER: 'eZRA3zBE3wVjy7XWAVVk5Il5wgB2',
  FIRST_NAMED_TEACHER_CLASS: 'cls-grade2-a',
} as const;

export type AppRoute =
  | 'landing'
  | 'login'
  | 'dashboard'
  | 'students'
  | 'attendance'
  | 'exams'
  | 'fees'
  | 'reports'
  | 'announcements'
  | 'settings';

export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';
export type FeeCategory = 'Tuition' | 'Registration' | 'Exam' | 'Transport';
export type PaymentMethod = 'Cash' | 'Telebirr' | 'Bank Transfer';
export type AcademicTerm = 'Term 1' | 'Term 2' | 'Term 3';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  position: UserPosition;
  assignedClassId?: string;
  studentId?: string;
  preferredLang: LanguageCode;
  preferredCalendar: CalendarSystem;
}

export interface StaffInvite {
  email: string;
  displayName: string;
  position: 'teacher' | 'finance';
  assignedClassId?: string;
  status?: 'active' | 'disabled';
  teacherId?: string;
  invitedByUid: string;
}

export interface TeacherRecord {
  id: string;
  name: string;
  uid?: string;
  email?: string;
  assignedClassId: string;
  classLabel: string;
  status: 'active' | 'disabled';
  updatedByUid: string;
}

export interface SchoolClass {
  id: string;
  name: string;
  grade: string;
  section: string;
  shift: 'Morning' | 'Afternoon';
  teacherUid?: string;
  teacherName?: string;
  capacity: number;
}

export interface StudentRecord {
  id: string;
  name: string;
  classId: string;
  grade: string;
  section: string;
  shift: 'Morning' | 'Afternoon';
  status: 'Active' | 'Transferred';
  attendanceRate: number;
  studentPhone?: string;
  contactEmail?: string;
  loginUsername?: string;
  authUid?: string;
  archived?: boolean;
  archivedAt?: string;
  archivedByUid?: string;
  fatherName: string;
  fatherPhone: string;
  motherName: string;
  motherPhone: string;
  whatsappNumber: string;
  parentGmail: string;
  academicHistory: { year: string; classLabel: string; avg: string }[];
  transferLog: { title: string; date: string; note: string; icon: 'check_circle' | 'swap_horiz' }[];
  createdByUid?: string;
}

export interface StudentAccountLink {
  authUid: string;
  studentId: string;
  classId: string;
  username: string;
  status: 'active' | 'revoked' | 'archived';
  updatedByUid: string;
}

export interface ProvisionedCredentials {
  studentId: string;
  studentName: string;
  classLabel: string;
  username: string;
  password: string;
  isReset?: boolean;
}

export interface GradeSubject {
  id: string;
  grade: string;
  term: AcademicTerm;
  name: string;
  code: string;
  maxScore: number;
  order: number;
  updatedByUid?: string;
}

export interface SubjectMarkRow {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  grade: string;
  gradeSection: string;
  term: AcademicTerm;
  year: string;
  subject: string;
  quiz: number; // max 20
  midterm: number; // max 30
  finalExam: number; // max 50
  total: number; // 0-100
  status: 'Draft' | 'Verified' | 'Published';
  remarks: string;
  updatedByUid?: string;
}

export interface MonthlyAttendanceDoc {
  id: string; // `${studentId}__${monthKey}`
  studentId: string;
  studentName: string;
  classId: string;
  monthKey: string; // YYYY-MM
  days: Record<string, AttendanceStatus>; // 'YYYY-MM-DD': status
  reasons: Record<string, string>; // 'YYYY-MM-DD': reason
  updatedByUid?: string;
}

export interface FeeAccountRecord {
  studentId: string;
  studentName: string;
  classId: string;
  gradeSection: string;
  parentName: string;
  parentPhone: string;
  whatsappNumber: string;
  parentGmail: string;
  totalBilledEtb: number;
  paidEtb: number;
  feeStatus: PaymentStatus;
  lastPaymentDate: string;
  lastPaymentDateEth: string;
  updatedByUid: string;
}

export interface DailyClosingRecord {
  id: string;
  dateGregorian: string;
  dateEthiopian: string;
  cashTotalEtb: number;
  telebirrTotalEtb: number;
  bankTotalEtb: number;
  grandTotalEtb: number;
  cashierUid: string;
  cashierName: string;
  locked: boolean;
}

export interface PendingApproval {
  id: string;
  ownerId?: string;
  title: string;
  subtitle: string;
  type: 'admission' | 'expense';
  status: 'pending' | 'approved' | 'rejected';
  applicantName?: string;
  gradeApplying?: string;
  shift?: 'Morning' | 'Afternoon';
  parentName?: string;
  parentPhone?: string;
  parentEmail?: string;
  dob?: string;
  amountEtb?: number;
}

export interface AttendanceRow {
  studentId: string;
  studentName: string;
  classId: string;
  grade: string;
  section: string;
  shift: 'Morning' | 'Afternoon';
  status: AttendanceStatus;
  note: string;
  parentPhone: string;
  parentGmail: string;
  termAbsences: number;
  alertSent: boolean;
  updatedByUid?: string;
}

export interface CorrectionAuditEntry {
  id: string;
  studentId: string;
  studentName: string;
  classId: string;
  time: string;
  fromStatus: AttendanceStatus;
  toStatus: AttendanceStatus;
  note: string;
  editedBy: string;
  editedByUid?: string;
}

export interface FeeReceipt {
  receiptNo: string;
  studentId: string;
  studentName: string;
  classId: string;
  gradeSection: string;
  parentGmail: string;
  parentPhone: string;
  category: FeeCategory;
  amountEtb: number;
  discountEtb: number;
  fineEtb: number;
  totalPaidEtb: number;
  method: PaymentMethod;
  reference: string;
  status: 'Paid' | 'Partial' | 'Reversed';
  reversalReason?: string;
  reversedByUid?: string;
  dateGregorian: string;
  dateEthiopian: string;
  cashier: string;
  cashierUid: string;
}

export interface ExamMarkRow {
  studentId: string;
  studentName: string;
  classId: string;
  gradeSection: string;
  parentGmail: string;
  subject: string;
  quiz: number; // max 20
  midterm: number; // max 30
  finalExam: number; // max 50
  status: 'Verified' | 'Draft' | 'Published';
  otherSubjects: {
    Mathematics?: number;
    English: number;
    Somali: number;
    Arabic: number;
    Physics: number;
  };
  overallAvg: string;
  classRank: string;
  remarks: string;
  updatedByUid?: string;
}

export interface ExamScheduleItem {
  id: string;
  classId: string;
  subject: string;
  gradeSection: string;
  dateGregorian: string;
  dateEthiopian: string;
  timeSlot: string;
  room: string;
  invigilator: string;
  status: 'Scheduled' | 'Completed';
  createdByUid?: string;
}

export interface SchoolAnnouncement {
  id: string;
  title: string;
  body: string;
  category: 'Academic' | 'Finance' | 'Campus';
  dateGregorian: string;
  dateEthiopian: string;
  audience: string;
  channels: ('Portal' | 'SMS')[];
  authorUid?: string;
}
