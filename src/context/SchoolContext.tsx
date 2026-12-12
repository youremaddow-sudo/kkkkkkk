import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppRoute,
  AttendanceRow,
  AttendanceStatus,
  CalendarSystem,
  CorrectionAuditEntry,
  ExamMarkRow,
  ExamScheduleItem,
  FeeReceipt,
  LanguageCode,
  PendingApproval,
  SchoolAnnouncement,
  StudentRecord,
  UserRole,
} from '../types/school';
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_APPROVALS,
  INITIAL_ATTENDANCE,
  INITIAL_AUDIT_LOG,
  INITIAL_EXAM_MARKS,
  INITIAL_EXAM_SCHEDULE,
  INITIAL_RECEIPTS,
  INITIAL_STUDENTS,
  ROLE_META,
} from '../data/seedData';

interface SchoolState {
  route: AppRoute;
  role: UserRole;
  isAuthenticated: boolean;
  lang: LanguageCode;
  calendar: CalendarSystem;
  darkMode: boolean;
  globalSearch: string;
  students: StudentRecord[];
  approvals: PendingApproval[];
  attendance: AttendanceRow[];
  auditLog: CorrectionAuditEntry[];
  receipts: FeeReceipt[];
  examMarks: ExamMarkRow[];
  examSchedule: ExamScheduleItem[];
  announcements: SchoolAnnouncement[];
  toastMessage: string | null;
}

interface SchoolContextValue extends SchoolState {
  setRoute: (route: AppRoute) => void;
  setLang: (lang: LanguageCode) => void;
  toggleCalendar: () => void;
  toggleDarkMode: () => void;
  setGlobalSearch: (q: string) => void;
  loginAsRole: (role: UserRole) => void;
  switchRoleInWorkspace: (role: UserRole) => void;
  logout: () => void;
  showToast: (msg: string) => void;
  submitOnlineAdmission: (payload: {
    studentName: string;
    dob: string;
    gradeApplying: string;
    shift: 'Morning' | 'Afternoon';
    parentName: string;
    parentPhone: string;
    parentEmail?: string;
  }) => void;
  resolveApproval: (id: string, action: 'approved' | 'rejected') => void;
  addStudent: (student: Omit<StudentRecord, 'academicHistory' | 'transferLog'>) => void;
  updateStudentContacts: (
    studentId: string,
    contacts: {
      studentPhone?: string;
      fatherName: string;
      fatherPhone: string;
      motherName: string;
      motherPhone: string;
      whatsappNumber: string;
    }
  ) => void;
  updateAttendanceRow: (studentId: string, status: AttendanceStatus, note?: string) => void;
  markAllAttendancePresent: () => void;
  recordFeePayment: (payment: Omit<FeeReceipt, 'receiptNo' | 'dateGregorian' | 'dateEthiopian' | 'cashier'>) => FeeReceipt;
  reverseReceipt: (receiptNo: string, reason: string) => void;
  updateExamMark: (studentId: string, field: 'quiz' | 'midterm' | 'finalExam', value: number) => void;
  saveMarksDraft: () => void;
  publishExamMarks: () => void;
  scheduleExam: (item: Omit<ExamScheduleItem, 'id' | 'status'>) => void;
  addAnnouncement: (ann: Omit<SchoolAnnouncement, 'id' | 'dateGregorian' | 'dateEthiopian'>) => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'fatuga_school_state_v1';

const DEFAULT_STATE: SchoolState = {
  route: 'landing',
  role: 'Admin',
  isAuthenticated: false,
  lang: 'EN',
  calendar: 'Gregorian',
  darkMode: false,
  globalSearch: '',
  students: INITIAL_STUDENTS,
  approvals: INITIAL_APPROVALS,
  attendance: INITIAL_ATTENDANCE,
  auditLog: INITIAL_AUDIT_LOG,
  receipts: INITIAL_RECEIPTS,
  examMarks: INITIAL_EXAM_MARKS,
  examSchedule: INITIAL_EXAM_SCHEDULE,
  announcements: INITIAL_ANNOUNCEMENTS,
  toastMessage: null,
};

const SchoolContext = createContext<SchoolContextValue | null>(null);

export function SchoolProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SchoolState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...DEFAULT_STATE, ...parsed, toastMessage: null };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_STATE;
  });

  useEffect(() => {
    try {
      const { toastMessage: _omit, ...persistable } = state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  useEffect(() => {
    document.documentElement.dir = state.lang === 'AR' ? 'rtl' : 'ltr';
    document.documentElement.lang = state.lang.toLowerCase();
  }, [state.lang]);

  const showToast = (msg: string) => {
    setState((prev) => ({ ...prev, toastMessage: msg }));
    window.setTimeout(() => {
      setState((prev) => (prev.toastMessage === msg ? { ...prev, toastMessage: null } : prev));
    }, 3200);
  };

  const setRoute = (route: AppRoute) => setState((prev) => ({ ...prev, route }));
  const setLang = (lang: LanguageCode) => setState((prev) => ({ ...prev, lang }));
  const toggleCalendar = () =>
    setState((prev) => ({
      ...prev,
      calendar: prev.calendar === 'Gregorian' ? 'Ethiopian' : 'Gregorian',
    }));
  const toggleDarkMode = () => setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  const setGlobalSearch = (globalSearch: string) => setState((prev) => ({ ...prev, globalSearch }));

  const loginAsRole = (role: UserRole) => {
    const targetRoute = ROLE_META[role].defaultRoute;
    setState((prev) => ({
      ...prev,
      role,
      isAuthenticated: true,
      route: targetRoute,
    }));
    showToast(`Signed in as ${ROLE_META[role].displayName} (${role})`);
  };

  const switchRoleInWorkspace = (role: UserRole) => {
    const targetRoute = ROLE_META[role].defaultRoute;
    setState((prev) => ({
      ...prev,
      role,
      isAuthenticated: true,
      route: targetRoute,
    }));
    showToast(`Switched workspace view to ${role}`);
  };

  const logout = () => {
    setState((prev) => ({ ...prev, isAuthenticated: false, route: 'login' }));
  };

  const submitOnlineAdmission: SchoolContextValue['submitOnlineAdmission'] = (payload) => {
    const newApproval: PendingApproval = {
      id: `APR-${Date.now().toString().slice(-4)}`,
      title: `${payload.studentName} · ${payload.gradeApplying}`,
      subtitle: `Online Admission · ${payload.shift} Shift · ${payload.parentPhone}`,
      type: 'admission',
      status: 'pending',
      applicantName: payload.studentName,
      gradeApplying: payload.gradeApplying,
      shift: payload.shift,
      parentName: payload.parentName,
      parentPhone: payload.parentPhone,
      parentEmail: payload.parentEmail,
      dob: payload.dob,
    };
    setState((prev) => ({
      ...prev,
      approvals: [newApproval, ...prev.approvals],
    }));
  };

  const resolveApproval = (id: string, action: 'approved' | 'rejected') => {
    setState((prev) => {
      const target = prev.approvals.find((a) => a.id === id);
      const updatedApprovals = prev.approvals.map((a) => (a.id === id ? { ...a, status: action } : a));
      let updatedStudents = prev.students;
      if (action === 'approved' && target?.type === 'admission' && target.applicantName) {
        const nextNum = 220 + prev.students.length;
        const newStudent: StudentRecord = {
          id: `FS-2025-0${nextNum}`,
          name: target.applicantName,
          grade: target.gradeApplying || 'Grade 4',
          section: 'A',
          shift: target.shift || 'Morning',
          status: 'Active',
          attendanceRate: 100,
          feeStatus: 'Unpaid',
          totalBilledEtb: 4200,
          paidEtb: 0,
          lastPaymentDate: '—',
          lastPaymentDateEth: '—',
          fatherName: target.parentName || 'Guardian',
          fatherPhone: target.parentPhone || '+251 91 555 0000',
          motherName: 'Mother / Guardian',
          motherPhone: target.parentPhone || '+251 91 555 0000',
          whatsappNumber: target.parentPhone || '+251 91 555 0000',
          academicHistory: [
            { year: '2024/25', classLabel: `${target.gradeApplying || 'Grade 4'} - A`, avg: 'New' },
          ],
          transferLog: [
            {
              title: `Admitted to ${target.gradeApplying || 'Grade 4'} - A`,
              date: 'May 14, 2025 · Online Admission',
              note: 'Approved by Admin',
              icon: 'check_circle',
            },
          ],
        };
        updatedStudents = [newStudent, ...prev.students];
      }
      return {
        ...prev,
        approvals: updatedApprovals,
        students: updatedStudents,
      };
    });
    showToast(action === 'approved' ? 'Request approved and records updated.' : 'Request declined.');
  };

  const addStudent: SchoolContextValue['addStudent'] = (student) => {
    const fullRecord: StudentRecord = {
      ...student,
      academicHistory: [
        { year: '2024/25', classLabel: `${student.grade} - ${student.section}`, avg: 'New' },
      ],
      transferLog: [
        {
          title: `Enrolled in ${student.grade} - ${student.section}`,
          date: 'May 14, 2025 · Direct Registration',
          note: `${student.shift} Shift`,
          icon: 'check_circle',
        },
      ],
    };
    setState((prev) => ({
      ...prev,
      students: [fullRecord, ...prev.students],
    }));
    showToast(`${student.name} enrolled (${student.id}).`);
  };

  const updateStudentContacts: SchoolContextValue['updateStudentContacts'] = (studentId, contacts) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.map((s) => (s.id === studentId ? { ...s, ...contacts } : s)),
    }));
    showToast('Guardian & WhatsApp numbers updated.');
  };

  const updateAttendanceRow = (studentId: string, status: AttendanceStatus, note?: string) => {
    setState((prev) => {
      const existing = prev.attendance.find((r) => r.studentId === studentId);
      const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const newAudit =
        existing && existing.status !== status
          ? [
              {
                id: `AUD-${Date.now()}`,
                studentName: existing.studentName,
                time: now,
                fromStatus: existing.status,
                toStatus: status,
                note: note
                  ? `${note} · Edited by ${prev.role}`
                  : `Roll status updated · Edited by ${prev.role}`,
                editedBy: prev.role,
              },
              ...prev.auditLog,
            ]
          : prev.auditLog;

      return {
        ...prev,
        attendance: prev.attendance.map((r) =>
          r.studentId === studentId
            ? {
                ...r,
                status,
                note: note !== undefined ? note : r.note,
                alertSent: status === 'Absent' || status === 'Late',
              }
            : r
        ),
        auditLog: newAudit,
      };
    });
  };

  const markAllAttendancePresent = () => {
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((r) => ({
        ...r,
        status: 'Present',
        alertSent: false,
      })),
    }));
    showToast('All students marked Present.');
  };

  const recordFeePayment: SchoolContextValue['recordFeePayment'] = (payment) => {
    const nextSeq = 842 + state.receipts.length - INITIAL_RECEIPTS.length;
    const newReceipt: FeeReceipt = {
      ...payment,
      receiptNo: `FS-REC-2025-0${nextSeq}`,
      dateGregorian: '14 May 2025',
      dateEthiopian: 'Ginbot 6, 2017 E.C.',
      cashier: ROLE_META[state.role].displayName,
    };

    setState((prev) => ({
      ...prev,
      receipts: [newReceipt, ...prev.receipts],
      students: prev.students.map((s) => {
        if (s.id !== payment.studentId) return s;
        const newPaid = s.paidEtb + payment.totalPaidEtb;
        const feeStatus =
          newPaid >= s.totalBilledEtb ? 'Paid' : newPaid > 0 ? 'Partially Paid' : 'Unpaid';
        return {
          ...s,
          paidEtb: newPaid,
          feeStatus,
          lastPaymentDate: 'May 14, 2025',
          lastPaymentDateEth: 'Ginbot 6, 2017',
        };
      }),
    }));
    showToast(`Receipt ${newReceipt.receiptNo} saved (${newReceipt.totalPaidEtb.toLocaleString()} ETB).`);
    return newReceipt;
  };

  const reverseReceipt = (receiptNo: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      receipts: prev.receipts.map((r) =>
        r.receiptNo === receiptNo ? { ...r, status: 'Reversed', reversalReason: reason } : r
      ),
    }));
    showToast(`Receipt ${receiptNo} reversed (${reason}).`);
  };

  const updateExamMark = (studentId: string, field: 'quiz' | 'midterm' | 'finalExam', value: number) => {
    const maxMap = { quiz: 20, midterm: 30, finalExam: 50 };
    const clamped = Math.max(0, Math.min(maxMap[field], Number.isFinite(value) ? value : 0));
    setState((prev) => ({
      ...prev,
      examMarks: prev.examMarks.map((row) =>
        row.studentId === studentId ? { ...row, [field]: clamped, status: 'Draft' } : row
      ),
    }));
  };

  const saveMarksDraft = () => {
    showToast('Exam marks saved as draft.');
  };

  const publishExamMarks = () => {
    setState((prev) => ({
      ...prev,
      examMarks: prev.examMarks.map((row) => ({ ...row, status: 'Published' })),
    }));
    showToast('Term 2 results published to Parent & Student portals.');
  };

  const scheduleExam: SchoolContextValue['scheduleExam'] = (item) => {
    const newItem: ExamScheduleItem = {
      ...item,
      id: `EX-${104 + state.examSchedule.length}`,
      status: 'Scheduled',
    };
    setState((prev) => ({
      ...prev,
      examSchedule: [newItem, ...prev.examSchedule],
    }));
    showToast(`Scheduled ${item.subject} exam for ${item.gradeSection}.`);
  };

  const addAnnouncement: SchoolContextValue['addAnnouncement'] = (ann) => {
    const newAnn: SchoolAnnouncement = {
      ...ann,
      id: `ANN-${Date.now().toString().slice(-3)}`,
      dateGregorian: 'May 14, 2025',
      dateEthiopian: 'Ginbot 6, 2017 E.C.',
    };
    setState((prev) => ({
      ...prev,
      announcements: [newAnn, ...prev.announcements],
    }));
    showToast(`Announcement "${ann.title}" sent via ${ann.channels.join(' & ')}.`);
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState((prev) => ({
      ...DEFAULT_STATE,
      route: prev.route,
      role: prev.role,
      isAuthenticated: prev.isAuthenticated,
    }));
    showToast('Demo campus records reset to defaults.');
  };

  return (
    <SchoolContext.Provider
      value={{
        ...state,
        setRoute,
        setLang,
        toggleCalendar,
        toggleDarkMode,
        setGlobalSearch,
        loginAsRole,
        switchRoleInWorkspace,
        logout,
        showToast,
        submitOnlineAdmission,
        resolveApproval,
        addStudent,
        updateStudentContacts,
        updateAttendanceRow,
        markAllAttendancePresent,
        recordFeePayment,
        reverseReceipt,
        updateExamMark,
        saveMarksDraft,
        publishExamMarks,
        scheduleExam,
        addAnnouncement,
        resetDemoData,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
}

export function useSchool() {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used inside SchoolProvider');
  return ctx;
}
