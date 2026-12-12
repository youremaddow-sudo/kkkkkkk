export type LanguageCode = 'EN' | 'SO' | 'AR';
export type CalendarSystem = 'Gregorian' | 'Ethiopian';
export type UserRole = 'Admin' | 'Cashier' | 'Teacher' | 'Parent' | 'Student';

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

export interface StudentRecord {
  id: string;
  name: string;
  grade: string;
  section: string;
  shift: 'Morning' | 'Afternoon';
  status: 'Active' | 'Transferred';
  attendanceRate: number;
  feeStatus: PaymentStatus;
  totalBilledEtb: number;
  paidEtb: number;
  lastPaymentDate: string;
  lastPaymentDateEth: string;
  studentPhone?: string;
  fatherName: string;
  fatherPhone: string;
  motherName: string;
  motherPhone: string;
  whatsappNumber: string;
  academicHistory: { year: string; classLabel: string; avg: string }[];
  transferLog: { title: string; date: string; note: string; icon: 'check_circle' | 'swap_horiz' }[];
}

export interface PendingApproval {
  id: string;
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
  grade: string;
  section: string;
  shift: 'Morning' | 'Afternoon';
  status: AttendanceStatus;
  note: string;
  parentPhone: string;
  termAbsences: number;
  alertSent: boolean;
}

export interface CorrectionAuditEntry {
  id: string;
  studentName: string;
  time: string;
  fromStatus: AttendanceStatus;
  toStatus: AttendanceStatus;
  note: string;
  editedBy: string;
}

export interface FeeReceipt {
  receiptNo: string;
  studentId: string;
  studentName: string;
  gradeSection: string;
  category: FeeCategory;
  amountEtb: number;
  discountEtb: number;
  fineEtb: number;
  totalPaidEtb: number;
  method: PaymentMethod;
  reference: string;
  status: 'Paid' | 'Partial' | 'Reversed';
  reversalReason?: string;
  dateGregorian: string;
  dateEthiopian: string;
  cashier: string;
  parentPhone: string;
}

export interface ExamMarkRow {
  studentId: string;
  studentName: string;
  gradeSection: string;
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
}

export interface ExamScheduleItem {
  id: string;
  subject: string;
  gradeSection: string;
  dateGregorian: string;
  dateEthiopian: string;
  timeSlot: string;
  room: string;
  invigilator: string;
  status: 'Scheduled' | 'Completed';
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
}
