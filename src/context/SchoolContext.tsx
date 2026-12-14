import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  auth,
  generateStudentCredentials,
  googleProvider,
  normalizeStudentUsername,
  provisionStudentAuthAccount,
  studentUsernameToEmail,
} from '../firebase';
import {
  bootstrapAndLoadCampusData,
  deleteGradeSubjectDoc,
  isValidGmailOrEmail,
  normalizeEmail,
  persistAnnouncement,
  persistApproval,
  persistApprovalResolution,
  persistAttendanceUpdate,
  persistClass,
  persistDailyClosing,
  persistExamMarksBatch,
  persistExamSchedule,
  persistFeeAccount,
  persistFeePayment,
  persistGradeSubject,
  persistMarkAllPresent,
  persistMonthlyAttendanceDoc,
  persistNewStudentWithAccount,
  persistReceiptReversal,
  persistStaffInvite,
  persistStudentArchiveState,
  persistStudentContacts,
  persistStudentLoginReset,
  persistSubjectMarksBatch,
  persistTeacherAssignment,
  persistUserPositionUpdate,
  removeStaffInvite,
  sanitizeId,
  saveUserPreferences,
  subscribeWorkspaceCollections,
} from '../services/firestoreSchoolService';
import {
  AcademicTerm,
  AppRoute,
  AttendanceRow,
  AttendanceStatus,
  CalendarSystem,
  CorrectionAuditEntry,
  DailyClosingRecord,
  ExamMarkRow,
  ExamScheduleItem,
  FeeAccountRecord,
  FeeReceipt,
  GradeSubject,
  LanguageCode,
  MonthlyAttendanceDoc,
  PaymentStatus,
  PendingApproval,
  ProvisionedCredentials,
  SchoolAnnouncement,
  SchoolClass,
  STAFF_UIDS,
  StaffInvite,
  StudentAccountLink,
  StudentRecord,
  SubjectMarkRow,
  TeacherRecord,
  UserAccount,
  UserPosition,
} from '../types/school';
import { POSITION_META } from '../data/seedData';
import { makeSubjectDocId } from '../data/ethiopianCurriculum';

export const ALLOWED_ROUTES: Record<UserPosition, AppRoute[]> = {
  admin: ['dashboard', 'students', 'attendance', 'exams', 'fees', 'reports', 'announcements', 'settings'],
  finance: ['dashboard', 'fees', 'reports', 'announcements', 'settings'],
  teacher: ['dashboard', 'students', 'attendance', 'exams', 'announcements', 'settings'],
  student: ['dashboard', 'announcements', 'settings'],
  parent: ['dashboard', 'attendance', 'exams', 'fees', 'announcements', 'settings'],
  pending: [],
};

interface SchoolState {
  route: AppRoute;
  position: UserPosition;
  assignedClassId?: string;
  studentId?: string;
  userAccount: UserAccount | null;
  isAuthenticated: boolean;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  firebaseUser: User | null;
  lang: LanguageCode;
  calendar: CalendarSystem;
  darkMode: boolean;
  globalSearch: string;
  campusUsers: UserAccount[];
  staffInvites: StaffInvite[];
  teachers: TeacherRecord[];
  classes: SchoolClass[];
  students: StudentRecord[];
  feeAccounts: FeeAccountRecord[];
  receipts: FeeReceipt[];
  closings: DailyClosingRecord[];
  approvals: PendingApproval[];
  attendance: AttendanceRow[];
  monthlyAttendance: MonthlyAttendanceDoc[];
  auditLog: CorrectionAuditEntry[];
  gradeSubjects: GradeSubject[];
  subjectMarks: SubjectMarkRow[];
  examMarks: ExamMarkRow[];
  examSchedule: ExamScheduleItem[];
  announcements: SchoolAnnouncement[];
  toastMessage: string | null;
  toastType: 'success' | 'error';
  credentialModalData: ProvisionedCredentials | null;
}

interface SchoolContextValue extends SchoolState {
  setRoute: (route: AppRoute) => void;
  setLang: (lang: LanguageCode) => void;
  toggleCalendar: () => void;
  toggleDarkMode: () => void;
  setGlobalSearch: (q: string) => void;
  signInWithGoogle: () => Promise<void>;
  signInStudent: (username: string, password: string) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  dismissCredentialModal: () => void;
  submitOnlineAdmission: (payload: {
    studentName: string;
    dob: string;
    gradeApplying: string;
    shift: 'Morning' | 'Afternoon';
    parentName: string;
    parentPhone: string;
    parentEmail?: string;
  }) => Promise<void>;
  resolveApproval: (id: string, action: 'approved' | 'rejected') => Promise<void>;
  addStudent: (
    student: Omit<StudentRecord, 'academicHistory' | 'transferLog'>
  ) => Promise<ProvisionedCredentials | null>;
  resetStudentCredentials: (studentId: string) => Promise<ProvisionedCredentials | null>;
  archiveStudent: (studentId: string) => Promise<void>;
  restoreStudent: (studentId: string) => Promise<void>;
  updateStudentContacts: (
    studentId: string,
    contacts: {
      studentPhone?: string;
      contactEmail?: string;
      fatherName: string;
      fatherPhone: string;
      motherName: string;
      motherPhone: string;
      whatsappNumber: string;
      parentGmail: string;
    }
  ) => Promise<void>;
  createOrUpdateClass: (schoolClass: SchoolClass) => Promise<void>;
  inviteStaffMember: (invite: Omit<StaffInvite, 'invitedByUid'>) => Promise<void>;
  deleteStaffInvite: (email: string) => Promise<void>;
  saveTeacher: (input: {
    id?: string;
    name: string;
    uid?: string;
    email?: string;
    assignedClassId?: string;
    customGrade?: string;
    customSection?: string;
    customShift?: 'Morning' | 'Afternoon';
    status?: 'active' | 'disabled';
  }) => Promise<void>;
  toggleTeacherStatus: (teacherId: string) => Promise<void>;
  assignUserPosition: (
    targetUid: string,
    updates: { position: 'teacher' | 'finance' | 'parent' | 'pending'; assignedClassId?: string }
  ) => Promise<void>;
  saveGradeSubject: (input: {
    id?: string;
    grade: string;
    term: AcademicTerm;
    name: string;
    code: string;
    order?: number;
  }) => Promise<void>;
  removeGradeSubject: (subjectId: string) => Promise<void>;
  updateAttendanceRow: (studentId: string, status: AttendanceStatus, note?: string) => Promise<void>;
  markAllAttendancePresent: () => Promise<void>;
  saveMonthlyAttendanceCell: (
    studentId: string,
    classId: string,
    monthKey: string,
    dateKey: string,
    status: AttendanceStatus,
    reason?: string
  ) => Promise<void>;
  saveFeeAccount: (account: Omit<FeeAccountRecord, 'updatedByUid'>) => Promise<void>;
  recordFeePayment: (
    payment: Omit<FeeReceipt, 'receiptNo' | 'dateGregorian' | 'dateEthiopian' | 'cashier' | 'cashierUid'>
  ) => Promise<FeeReceipt | null>;
  reverseReceipt: (receiptNo: string, reason: string) => Promise<void>;
  submitDailyClosing: (closing: Omit<DailyClosingRecord, 'cashierUid' | 'cashierName'>) => Promise<void>;
  updateExamMark: (studentId: string, field: 'quiz' | 'midterm' | 'finalExam', value: number) => void;
  saveMarksDraft: () => Promise<void>;
  publishExamMarks: () => Promise<void>;
  saveSubjectMarks: (
    rows: SubjectMarkRow[],
    statusOverride?: SubjectMarkRow['status']
  ) => Promise<void>;
  scheduleExam: (item: Omit<ExamScheduleItem, 'id' | 'status' | 'createdByUid'>) => Promise<void>;
  addAnnouncement: (
    ann: Omit<SchoolAnnouncement, 'id' | 'dateGregorian' | 'dateEthiopian' | 'authorUid'>
  ) => Promise<void>;
}

const PREFS_STORAGE_KEY = 'fatuga_ui_prefs_v2';

function loadUiPrefs(): { lang: LanguageCode; calendar: CalendarSystem; darkMode: boolean } {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        lang: parsed.lang === 'SO' || parsed.lang === 'AR' ? parsed.lang : 'EN',
        calendar: parsed.calendar === 'Ethiopian' ? 'Ethiopian' : 'Gregorian',
        darkMode: Boolean(parsed.darkMode),
      };
    }
  } catch {
    // ignore storage errors
  }
  return { lang: 'EN', calendar: 'Gregorian', darkMode: false };
}

const INITIAL_PREFS = loadUiPrefs();

const DEFAULT_STATE: SchoolState = {
  route: 'landing',
  position: 'pending',
  assignedClassId: undefined,
  studentId: undefined,
  userAccount: null,
  isAuthenticated: false,
  authReady: false,
  authLoading: false,
  authError: null,
  firebaseUser: null,
  lang: INITIAL_PREFS.lang,
  calendar: INITIAL_PREFS.calendar,
  darkMode: INITIAL_PREFS.darkMode,
  globalSearch: '',
  campusUsers: [],
  staffInvites: [],
  teachers: [],
  classes: [],
  students: [],
  feeAccounts: [],
  receipts: [],
  closings: [],
  approvals: [],
  attendance: [],
  monthlyAttendance: [],
  auditLog: [],
  gradeSubjects: [],
  subjectMarks: [],
  examMarks: [],
  examSchedule: [],
  announcements: [],
  toastMessage: null,
  toastType: 'success',
  credentialModalData: null,
};

const SchoolContext = createContext<SchoolContextValue | null>(null);

export function SchoolProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SchoolState>(DEFAULT_STATE);
  const liveUnsubRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({
          lang: state.lang,
          calendar: state.calendar,
          darkMode: state.darkMode,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [state.lang, state.calendar, state.darkMode]);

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

  const stopLiveListeners = () => {
    if (liveUnsubRef.current) {
      liveUnsubRef.current();
      liveUnsubRef.current = null;
    }
  };

  const startLiveListeners = (
    position: UserPosition,
    scope: { assignedClassId?: string; studentId?: string; email?: string }
  ) => {
    stopLiveListeners();
    if (position === 'pending') return;
    liveUnsubRef.current = subscribeWorkspaceCollections(position, scope, {
      onStudents: (students) => setState((prev) => ({ ...prev, students })),
      onClasses: (classes) => setState((prev) => ({ ...prev, classes })),
      onAttendance: (attendance) => setState((prev) => ({ ...prev, attendance })),
      onMonthlyAttendance: (monthlyAttendance) =>
        setState((prev) => ({ ...prev, monthlyAttendance })),
      onGradeSubjects: (gradeSubjects) => setState((prev) => ({ ...prev, gradeSubjects })),
      onSubjectMarks: (subjectMarks) => setState((prev) => ({ ...prev, subjectMarks })),
      onExamMarks: (examMarks) => setState((prev) => ({ ...prev, examMarks })),
      onExamSchedule: (examSchedule) => setState((prev) => ({ ...prev, examSchedule })),
      onFeeAccounts: (feeAccounts) => setState((prev) => ({ ...prev, feeAccounts })),
      onReceipts: (receipts) => setState((prev) => ({ ...prev, receipts })),
      onClosings: (closings) => setState((prev) => ({ ...prev, closings })),
      onAnnouncements: (announcements) => setState((prev) => ({ ...prev, announcements })),
      onTeachers: (teachers) => setState((prev) => ({ ...prev, teachers })),
    });
  };

  const hydrateFromFirebaseUser = async (user: User, forceDashboardRoute = false) => {
    setState((prev) => ({
      ...prev,
      authReady: true,
      authLoading: true,
      authError: null,
      firebaseUser: user,
      isAuthenticated: true,
    }));

    try {
      const loaded = await bootstrapAndLoadCampusData(user, {
        lang: state.lang,
        calendar: state.calendar,
      });

      setState((prev) => {
        const allowed = ALLOWED_ROUTES[loaded.position];
        const nextRoute: AppRoute =
          loaded.position === 'pending'
            ? 'dashboard'
            : forceDashboardRoute || !allowed.includes(prev.route)
              ? POSITION_META[loaded.position].defaultRoute
              : prev.route;

        return {
          ...prev,
          authReady: true,
          authLoading: false,
          authError: null,
          firebaseUser: user,
          isAuthenticated: true,
          position: loaded.position,
          assignedClassId: loaded.assignedClassId,
          studentId: loaded.studentId,
          userAccount: loaded.userAccount,
          lang: loaded.userAccount.preferredLang || prev.lang,
          calendar: loaded.userAccount.preferredCalendar || prev.calendar,
          route: nextRoute,
          campusUsers: loaded.campusUsers,
          staffInvites: loaded.staffInvites,
          teachers: loaded.teachers,
          classes: loaded.classes,
          students: loaded.students,
          feeAccounts: loaded.feeAccounts,
          receipts: loaded.receipts,
          closings: loaded.closings,
          approvals: loaded.approvals,
          attendance: loaded.attendance,
          monthlyAttendance: loaded.monthlyAttendance,
          auditLog: loaded.auditLog,
          gradeSubjects: loaded.gradeSubjects,
          subjectMarks: loaded.subjectMarks,
          examMarks: loaded.examMarks,
          examSchedule: loaded.examSchedule,
          announcements: loaded.announcements,
        };
      });

      startLiveListeners(loaded.position, {
        assignedClassId: loaded.assignedClassId,
        studentId: loaded.studentId,
        email: loaded.userAccount.email,
      });
    } catch (err) {
      stopLiveListeners();
      const msg = err instanceof Error ? err.message : 'Failed to verify school access.';
      // If a revoked/archived student attempted login, sign them out immediately
      if (user.email && user.email.toLowerCase().endsWith('@student.fatuga.local')) {
        await signOut(auth).catch(() => undefined);
        setState((prev) => ({
          ...DEFAULT_STATE,
          lang: prev.lang,
          calendar: prev.calendar,
          darkMode: prev.darkMode,
          route: 'login',
          authReady: true,
          authLoading: false,
          authError: msg,
        }));
        return;
      }
      setState((prev) => ({
        ...prev,
        authReady: true,
        authLoading: false,
        authError: msg,
      }));
    }
  };

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;

      if (!user) {
        stopLiveListeners();
        setState((prev) => ({
          ...DEFAULT_STATE,
          lang: prev.lang,
          calendar: prev.calendar,
          darkMode: prev.darkMode,
          route: prev.route === 'login' ? 'login' : 'landing',
          authReady: true,
          authLoading: false,
        }));
        return;
      }

      await hydrateFromFirebaseUser(user, false);
    });

    return () => {
      active = false;
      stopLiveListeners();
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setState((prev) => ({ ...prev, toastMessage: msg, toastType: type }));
    window.setTimeout(() => {
      setState((prev) => (prev.toastMessage === msg ? { ...prev, toastMessage: null } : prev));
    }, 4200);
  };

  const dismissCredentialModal = () =>
    setState((prev) => ({ ...prev, credentialModalData: null }));

  const setRoute = (route: AppRoute) => {
    setState((prev) => {
      if (route === 'landing' || route === 'login') {
        return { ...prev, route };
      }
      if (!prev.isAuthenticated) {
        return { ...prev, route: 'login' };
      }
      const allowed = ALLOWED_ROUTES[prev.position];
      if (!allowed.includes(route)) {
        return { ...prev, route: allowed[0] ?? 'dashboard' };
      }
      return { ...prev, route };
    });
  };

  const setLang = (lang: LanguageCode) => {
    setState((prev) => ({ ...prev, lang }));
    if (state.firebaseUser && state.position !== 'student') {
      saveUserPreferences(state.firebaseUser.uid, { preferredLang: lang }).catch((e) =>
        console.error('Failed saving language preference:', e)
      );
    }
  };

  const toggleCalendar = () => {
    const nextCal: CalendarSystem = state.calendar === 'Gregorian' ? 'Ethiopian' : 'Gregorian';
    setState((prev) => ({ ...prev, calendar: nextCal }));
    if (state.firebaseUser && state.position !== 'student') {
      saveUserPreferences(state.firebaseUser.uid, { preferredCalendar: nextCal }).catch((e) =>
        console.error('Failed saving calendar preference:', e)
      );
    }
  };

  const toggleDarkMode = () => setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  const setGlobalSearch = (globalSearch: string) => setState((prev) => ({ ...prev, globalSearch }));
  const clearAuthError = () => setState((prev) => ({ ...prev, authError: null }));

  const signInWithGoogle = async () => {
    setState((prev) => ({ ...prev, authLoading: true, authError: null }));
    try {
      const result = await signInWithPopup(auth, googleProvider);
      await hydrateFromFirebaseUser(result.user, true);
      showToast(`Signed in as ${result.user.displayName || result.user.email}`);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      let friendly = 'Google sign-in failed. Please try again.';
      if (code === 'auth/popup-closed-by-user') {
        friendly = 'Sign-in popup was closed before completing authentication.';
      } else if (code === 'auth/popup-blocked') {
        friendly = 'Popup was blocked by your browser. Please allow popups for this site.';
      } else if (code === 'auth/unauthorized-domain') {
        friendly = 'This domain is not authorized in Firebase Authentication settings.';
      } else if (error instanceof Error) {
        friendly = error.message;
      }
      setState((prev) => ({
        ...prev,
        authLoading: false,
        authError: friendly,
      }));
    }
  };

  const signInStudent = async (username: string, password: string) => {
    const cleanUser = normalizeStudentUsername(username);
    const cleanPass = password.trim();
    if (!cleanUser || !cleanPass) {
      setState((prev) => ({
        ...prev,
        authError: 'Enter both your student username and 6-digit password.',
      }));
      return;
    }

    setState((prev) => ({ ...prev, authLoading: true, authError: null }));
    try {
      const hiddenEmail = studentUsernameToEmail(cleanUser);
      const result = await signInWithEmailAndPassword(auth, hiddenEmail, cleanPass);
      await hydrateFromFirebaseUser(result.user, true);
      showToast(`Welcome, ${cleanUser}`);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      let friendly = 'Invalid student username or password.';
      if (code === 'auth/operation-not-allowed') {
        friendly =
          'Email/Password sign-in is not enabled yet in Firebase Authentication Console.';
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        friendly = 'Incorrect username or password. Ask your teacher or Admin if you need a reset.';
      } else if (code === 'auth/too-many-requests') {
        friendly = 'Too many failed attempts. Please wait a moment before trying again.';
      } else if (error instanceof Error) {
        friendly = error.message;
      }
      setState((prev) => ({
        ...prev,
        authLoading: false,
        authError: friendly,
      }));
    }
  };

  const refreshWorkspace = async () => {
    if (!auth.currentUser) return;
    await hydrateFromFirebaseUser(auth.currentUser, false);
    showToast('Workspace access synced with Firestore.');
  };

  const logout = async () => {
    stopLiveListeners();
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch (error) {
      console.error('Sign out error:', error);
    }
    setState((prev) => ({
      ...DEFAULT_STATE,
      lang: prev.lang,
      calendar: prev.calendar,
      darkMode: prev.darkMode,
      authReady: true,
      route: 'login',
    }));
    showToast('Signed out of campus workspace.');
  };

  const submitOnlineAdmission: SchoolContextValue['submitOnlineAdmission'] = async (payload) => {
    const newApproval: PendingApproval = {
      id: `APR-${Date.now().toString().slice(-6)}`,
      ownerId: state.firebaseUser?.uid || STAFF_UIDS.ADMIN,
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
    if (state.firebaseUser && state.position === 'admin') {
      await persistApproval(state.firebaseUser.uid, newApproval);
    }
    setState((prev) => ({
      ...prev,
      approvals: [newApproval, ...prev.approvals],
    }));
  };

  const resolveApproval: SchoolContextValue['resolveApproval'] = async (id, action) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can approve admissions.', 'error');
      return;
    }

    const target = state.approvals.find((a) => a.id === id);
    let createdStudent: StudentRecord | undefined;
    let initialAtt: AttendanceRow | undefined;
    let initialMark: ExamMarkRow | undefined;

    if (action === 'approved' && target?.type === 'admission' && target.applicantName) {
      const nextNum = 220 + state.students.length;
      const grade = target.gradeApplying || 'Grade 4';
      const matchedClass =
        state.classes.find((c) => c.grade === grade && c.shift === (target.shift || 'Morning')) ||
        state.classes[0];
      const classId = matchedClass?.id || STAFF_UIDS.DEFAULT_TEACHER_CLASS;
      const section = matchedClass?.section || 'A';
      const pg = isValidGmailOrEmail(target.parentEmail || '')
        ? normalizeEmail(target.parentEmail)
        : '';

      createdStudent = {
        id: `FS-2025-0${nextNum}`,
        name: target.applicantName,
        classId,
        grade,
        section,
        shift: target.shift || 'Morning',
        status: 'Active',
        attendanceRate: 100,
        archived: false,
        contactEmail: pg || undefined,
        fatherName: target.parentName || 'Guardian',
        fatherPhone: target.parentPhone || '+251 91 555 0000',
        motherName: 'Mother / Guardian',
        motherPhone: target.parentPhone || '+251 91 555 0000',
        whatsappNumber: target.parentPhone || '+251 91 555 0000',
        parentGmail: pg,
        academicHistory: [{ year: '2024/25', classLabel: `${grade} - ${section}`, avg: 'New' }],
        transferLog: [
          {
            title: `Admitted to ${grade} - ${section}`,
            date: 'May 14, 2025 · Online Admission',
            note: 'Approved by Admin',
            icon: 'check_circle',
          },
        ],
        createdByUid: state.firebaseUser.uid,
      };

      initialAtt = {
        studentId: createdStudent.id,
        studentName: createdStudent.name,
        classId,
        grade,
        section,
        shift: createdStudent.shift,
        status: 'Present',
        note: '',
        parentPhone: createdStudent.fatherPhone,
        parentGmail: pg,
        termAbsences: 0,
        alertSent: false,
        updatedByUid: state.firebaseUser.uid,
      };

      initialMark = {
        studentId: createdStudent.id,
        studentName: createdStudent.name,
        classId,
        gradeSection: `${grade} - ${section}`,
        parentGmail: pg,
        subject: 'Mathematics',
        quiz: 0,
        midterm: 0,
        finalExam: 0,
        status: 'Draft',
        otherSubjects: { English: 0, Somali: 0, Arabic: 0, Physics: 0 },
        overallAvg: '0%',
        classRank: 'New',
        remarks: 'Newly admitted student.',
        updatedByUid: state.firebaseUser.uid,
      };
    }

    try {
      await persistApprovalResolution(
        state.firebaseUser.uid,
        id,
        action,
        createdStudent,
        initialAtt,
        initialMark
      );
      setState((prev) => ({
        ...prev,
        approvals: prev.approvals.map((a) => (a.id === id ? { ...a, status: action } : a)),
        students: createdStudent ? [createdStudent, ...prev.students] : prev.students,
        attendance: initialAtt ? [initialAtt, ...prev.attendance] : prev.attendance,
        examMarks: initialMark ? [initialMark, ...prev.examMarks] : prev.examMarks,
      }));
      showToast(action === 'approved' ? 'Request approved and saved to Firestore.' : 'Request declined.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Approval write denied';
      showToast(`Approval error: ${msg}`, 'error');
      throw e;
    }
  };

  const addStudent: SchoolContextValue['addStudent'] = async (student) => {
    const canRegister =
      state.firebaseUser &&
      (state.position === 'admin' ||
        (state.position === 'teacher' && student.classId === state.assignedClassId));
    if (!canRegister || !state.firebaseUser) {
      const msg = 'You can only register students inside your authorized class.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    const pg = normalizeEmail(student.parentGmail);
    const contactEmail = student.contactEmail ? normalizeEmail(student.contactEmail) : undefined;
    const { username, password } = generateStudentCredentials(student.name, student.id);

    let authUid = '';
    try {
      const provisioned = await provisionStudentAuthAccount(username, password);
      authUid = provisioned.authUid;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      const friendly =
        code === 'auth/operation-not-allowed'
          ? 'Enable Email/Password sign-in provider in Firebase Authentication Console to auto-create student logins.'
          : err instanceof Error
            ? err.message
            : 'Could not provision Firebase Auth account for student.';
      showToast(friendly, 'error');
      throw new Error(friendly);
    }

    const fullRecord: StudentRecord = {
      ...student,
      parentGmail: pg,
      ...(contactEmail ? { contactEmail } : {}),
      loginUsername: username,
      authUid,
      archived: false,
      createdByUid: state.firebaseUser.uid,
      academicHistory: [
        { year: '2024/25', classLabel: `${student.grade} - ${student.section}`, avg: 'New' },
      ],
      transferLog: [
        {
          title: `Enrolled in ${student.grade} - ${student.section}`,
          date: 'May 14, 2025 · Registration',
          note: `${student.shift} Shift`,
          icon: 'check_circle',
        },
      ],
    };

    const accountLink: StudentAccountLink = {
      authUid,
      studentId: fullRecord.id,
      classId: fullRecord.classId,
      username,
      status: 'active',
      updatedByUid: state.firebaseUser.uid,
    };

    const initialAtt: AttendanceRow = {
      studentId: fullRecord.id,
      studentName: fullRecord.name,
      classId: fullRecord.classId,
      grade: fullRecord.grade,
      section: fullRecord.section,
      shift: fullRecord.shift,
      status: 'Present',
      note: '',
      parentPhone: fullRecord.fatherPhone,
      parentGmail: pg,
      termAbsences: 0,
      alertSent: false,
      updatedByUid: state.firebaseUser.uid,
    };

    const initialMark: ExamMarkRow = {
      studentId: fullRecord.id,
      studentName: fullRecord.name,
      classId: fullRecord.classId,
      gradeSection: `${fullRecord.grade} - ${fullRecord.section}`,
      parentGmail: pg,
      subject: 'Mathematics',
      quiz: 0,
      midterm: 0,
      finalExam: 0,
      status: 'Draft',
      otherSubjects: { English: 0, Somali: 0, Arabic: 0, Physics: 0 },
      overallAvg: '0%',
      classRank: 'New',
      remarks: 'Newly registered student.',
      updatedByUid: state.firebaseUser.uid,
    };

    try {
      await persistNewStudentWithAccount(
        state.firebaseUser.uid,
        state.position,
        fullRecord,
        accountLink,
        initialAtt,
        initialMark
      );

      const credentials: ProvisionedCredentials = {
        studentId: fullRecord.id,
        studentName: fullRecord.name,
        classLabel: `${fullRecord.grade} - ${fullRecord.section}`,
        username,
        password,
        isReset: false,
      };

      setState((prev) => ({
        ...prev,
        students: prev.students.some((s) => s.id === fullRecord.id)
          ? prev.students
          : [fullRecord, ...prev.students],
        attendance: prev.attendance.some((a) => a.studentId === initialAtt.studentId)
          ? prev.attendance
          : [initialAtt, ...prev.attendance],
        examMarks: prev.examMarks.some((m) => m.studentId === initialMark.studentId)
          ? prev.examMarks
          : [initialMark, ...prev.examMarks],
        credentialModalData: credentials,
      }));
      showToast(`${student.name} registered & login account provisioned.`);
      return credentials;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed saving student';
      showToast(`Failed saving student: ${msg}`, 'error');
      throw e;
    }
  };

  const resetStudentCredentials: SchoolContextValue['resetStudentCredentials'] = async (
    studentId
  ) => {
    const target = state.students.find((s) => s.id === studentId);
    if (!target || !state.firebaseUser) {
      showToast('Student record not found.', 'error');
      return null;
    }
    const allowed =
      state.position === 'admin' ||
      (state.position === 'teacher' && target.classId === state.assignedClassId);
    if (!allowed) {
      const msg = 'Only Admin or the assigned class Teacher can reset student logins.';
      showToast(msg, 'error');
      throw new Error(msg);
    }

    const { username, password } = generateStudentCredentials(target.name, target.id);
    const provisioned = await provisionStudentAuthAccount(username, password);
    const newLink: StudentAccountLink = {
      authUid: provisioned.authUid,
      studentId: target.id,
      classId: target.classId,
      username,
      status: target.archived ? 'archived' : 'active',
      updatedByUid: state.firebaseUser.uid,
    };

    try {
      await persistStudentLoginReset(state.firebaseUser.uid, target, newLink, target.authUid);
      const creds: ProvisionedCredentials = {
        studentId: target.id,
        studentName: target.name,
        classLabel: `${target.grade} - ${target.section}`,
        username,
        password,
        isReset: true,
      };
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId ? { ...s, authUid: provisioned.authUid, loginUsername: username } : s
        ),
        credentialModalData: creds,
      }));
      showToast(`Issued new login for ${target.name}. Old credentials revoked.`);
      return creds;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Reset failed';
      showToast(`Login reset failed: ${msg}`, 'error');
      throw e;
    }
  };

  const archiveStudent: SchoolContextValue['archiveStudent'] = async (studentId) => {
    const target = state.students.find((s) => s.id === studentId);
    if (!target || !state.firebaseUser) return;
    const allowed =
      state.position === 'admin' ||
      (state.position === 'teacher' && target.classId === state.assignedClassId);
    if (!allowed) {
      showToast('Only Admin or the assigned class Teacher can archive this student.', 'error');
      return;
    }
    try {
      await persistStudentArchiveState(state.firebaseUser.uid, studentId, true, target.authUid);
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId
            ? {
                ...s,
                archived: true,
                archivedAt: new Date().toISOString().slice(0, 32),
                archivedByUid: state.firebaseUser?.uid,
              }
            : s
        ),
      }));
      showToast(`${target.name} archived. Login blocked and history preserved.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Archive failed';
      showToast(`Archive failed: ${msg}`, 'error');
      throw e;
    }
  };

  const restoreStudent: SchoolContextValue['restoreStudent'] = async (studentId) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can restore archived students.', 'error');
      return;
    }
    const target = state.students.find((s) => s.id === studentId);
    if (!target) return;
    try {
      await persistStudentArchiveState(state.firebaseUser.uid, studentId, false, target.authUid);
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId
            ? { ...s, archived: false, archivedAt: undefined, archivedByUid: undefined }
            : s
        ),
      }));
      showToast(`${target.name} restored to active roster.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Restore failed';
      showToast(`Restore failed: ${msg}`, 'error');
      throw e;
    }
  };

  const updateStudentContacts: SchoolContextValue['updateStudentContacts'] = async (
    studentId,
    contacts
  ) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can update student records.', 'error');
      return;
    }
    const pg = normalizeEmail(contacts.parentGmail);
    const contactEmail = contacts.contactEmail ? normalizeEmail(contacts.contactEmail) : undefined;
    try {
      await persistStudentContacts(state.firebaseUser.uid, studentId, {
        ...contacts,
        parentGmail: pg,
        contactEmail,
      });
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId ? { ...s, ...contacts, parentGmail: pg, contactEmail } : s
        ),
      }));
      showToast('Student & guardian contact details saved.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Update error: ${msg}`, 'error');
      throw e;
    }
  };

  const createOrUpdateClass: SchoolContextValue['createOrUpdateClass'] = async (schoolClass) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can manage classes.', 'error');
      return;
    }
    const cleanClass: SchoolClass = {
      ...schoolClass,
      id: sanitizeId(schoolClass.id, 'CLS'),
    };
    try {
      await persistClass(cleanClass);
      setState((prev) => {
        const exists = prev.classes.some((c) => c.id === cleanClass.id);
        return {
          ...prev,
          classes: exists
            ? prev.classes.map((c) => (c.id === cleanClass.id ? cleanClass : c))
            : [...prev.classes, cleanClass],
        };
      });
      showToast(`Class ${cleanClass.name} saved.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Class save failed: ${msg}`, 'error');
      throw e;
    }
  };

  const inviteStaffMember: SchoolContextValue['inviteStaffMember'] = async (invite) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can add staff.', 'error');
      return;
    }
    const fullInvite: StaffInvite = {
      ...invite,
      email: normalizeEmail(invite.email),
      invitedByUid: state.firebaseUser.uid,
      ...(invite.position === 'teacher' && invite.assignedClassId
        ? { assignedClassId: sanitizeId(invite.assignedClassId, 'CLS') }
        : { assignedClassId: undefined }),
    };
    try {
      await persistStaffInvite(fullInvite);
      setState((prev) => {
        const exists = prev.staffInvites.some((i) => i.email === fullInvite.email);
        return {
          ...prev,
          staffInvites: exists
            ? prev.staffInvites.map((i) => (i.email === fullInvite.email ? fullInvite : i))
            : [fullInvite, ...prev.staffInvites],
        };
      });
      showToast(`Staff pre-authorized: ${fullInvite.email} (${fullInvite.position.toUpperCase()}).`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Invite failed: ${msg}`, 'error');
      throw e;
    }
  };

  const deleteStaffInvite: SchoolContextValue['deleteStaffInvite'] = async (email) => {
    if (state.position !== 'admin' || !state.firebaseUser) return;
    const norm = normalizeEmail(email);
    try {
      await removeStaffInvite(norm);
      setState((prev) => ({
        ...prev,
        staffInvites: prev.staffInvites.filter((i) => i.email !== norm),
      }));
      showToast(`Removed staff invite for ${norm}.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Failed removing invite: ${msg}`, 'error');
      throw e;
    }
  };

  const saveTeacher: SchoolContextValue['saveTeacher'] = async (input) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can add or edit teachers.', 'error');
      return;
    }

    const cleanName = input.name.trim();
    if (!cleanName) {
      showToast('Teacher name is required.', 'error');
      return;
    }

    const rawEmail = input.email?.trim() || '';
    const cleanEmail = rawEmail ? normalizeEmail(rawEmail) : '';
    if (rawEmail && !isValidGmailOrEmail(cleanEmail)) {
      showToast('Enter a valid Gmail / Google email address.', 'error');
      return;
    }

    const rawUid = input.uid?.trim() || '';
    const cleanUid = rawUid ? sanitizeId(rawUid, 'USR') : '';
    if (!cleanUid && !cleanEmail) {
      showToast('Enter either a Teacher Gmail or a Firebase UID.', 'error');
      return;
    }

    let resolvedClass: SchoolClass | undefined;
    let newClass: SchoolClass | undefined;

    if (input.customGrade?.trim() && input.customSection?.trim()) {
      const cleanGrade = input.customGrade.trim();
      const cleanSection = input.customSection.trim().toUpperCase();
      const cleanShift = input.customShift || 'Morning';
      const existingMatch = state.classes.find(
        (c) =>
          c.grade.toLowerCase() === cleanGrade.toLowerCase() &&
          c.section.toLowerCase() === cleanSection.toLowerCase()
      );
      if (existingMatch) {
        resolvedClass = existingMatch;
      } else {
        const baseId = `cls-${cleanGrade.toLowerCase().replace(/[^a-z0-9]/g, '')}-${cleanSection.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
        const uniqueId = state.classes.some((c) => c.id === baseId)
          ? `${baseId}-${Date.now().toString().slice(-3)}`
          : baseId;
        newClass = {
          id: uniqueId,
          name: `${cleanGrade} - ${cleanSection}`,
          grade: cleanGrade,
          section: cleanSection,
          shift: cleanShift,
          teacherUid: cleanUid || undefined,
          teacherName: cleanName,
          capacity: 30,
        };
        resolvedClass = newClass;
      }
    } else {
      resolvedClass =
        state.classes.find((c) => c.id === input.assignedClassId) || state.classes[0];
    }

    if (!resolvedClass) {
      showToast('Select or enter an assigned class/section.', 'error');
      return;
    }

    const existingTeacher = input.id
      ? state.teachers.find((t) => t.id === input.id)
      : cleanUid
        ? state.teachers.find((t) => t.id === cleanUid || t.uid === cleanUid)
        : cleanEmail
          ? state.teachers.find((t) => t.email && normalizeEmail(t.email) === cleanEmail)
          : undefined;

    const nextId = cleanUid
      ? cleanUid
      : existingTeacher && existingTeacher.id !== existingTeacher.uid
        ? existingTeacher.id
        : `tch-${Date.now().toString(36)}`;

    const nextStatus = input.status || existingTeacher?.status || 'active';

    const matchedUser = state.campusUsers.find(
      (u) =>
        (cleanUid && u.uid === cleanUid) ||
        (cleanEmail && normalizeEmail(u.email) === cleanEmail)
    );
    const linkedUserUid =
      matchedUser && matchedUser.uid !== state.firebaseUser.uid
        ? matchedUser.uid
        : cleanUid && cleanUid !== state.firebaseUser.uid
          ? cleanUid
          : undefined;

    const teacherRecord: TeacherRecord = {
      id: nextId,
      name: cleanName,
      ...(cleanUid ? { uid: cleanUid } : {}),
      ...(cleanEmail ? { email: cleanEmail } : {}),
      assignedClassId: resolvedClass.id,
      classLabel: resolvedClass.name,
      status: nextStatus,
      updatedByUid: state.firebaseUser.uid,
    };

    const previousEmail = existingTeacher?.email ? normalizeEmail(existingTeacher.email) : '';
    const previousTeacherDocId =
      existingTeacher && existingTeacher.id !== nextId ? existingTeacher.id : undefined;
    const previousClassId =
      existingTeacher && existingTeacher.assignedClassId !== resolvedClass.id
        ? existingTeacher.assignedClassId
        : undefined;

    try {
      await persistTeacherAssignment(state.firebaseUser.uid, teacherRecord, {
        linkedUserUid,
        previousEmail,
        previousTeacherDocId,
        previousClassId,
        newClass,
      });

      setState((prev) => {
        const nextClasses = newClass
          ? [...prev.classes, newClass]
          : prev.classes.map((c) => {
              if (c.id === resolvedClass!.id) {
                return {
                  ...c,
                  teacherUid: nextStatus === 'active' ? cleanUid || undefined : undefined,
                  teacherName: nextStatus === 'active' ? cleanName : undefined,
                };
              }
              if (previousClassId && c.id === previousClassId) {
                return { ...c, teacherUid: undefined, teacherName: undefined };
              }
              return c;
            });

        const filteredTeachers = prev.teachers.filter(
          (t) => t.id !== nextId && t.id !== existingTeacher?.id
        );

        let nextInvites = prev.staffInvites.filter(
          (i) => !previousEmail || i.email !== previousEmail || i.email === cleanEmail
        );
        if (cleanEmail) {
          const nextInvite: StaffInvite = {
            email: cleanEmail,
            displayName: cleanName,
            position: 'teacher',
            assignedClassId: resolvedClass!.id,
            status: nextStatus,
            teacherId: nextId,
            invitedByUid: prev.firebaseUser?.uid || STAFF_UIDS.ADMIN,
          };
          const invExists = nextInvites.some((i) => i.email === cleanEmail);
          nextInvites = invExists
            ? nextInvites.map((i) => (i.email === cleanEmail ? nextInvite : i))
            : [nextInvite, ...nextInvites];
        }

        const nextUsers = linkedUserUid
          ? prev.campusUsers.map((u) =>
              u.uid === linkedUserUid
                ? {
                    ...u,
                    displayName: cleanName,
                    position: (nextStatus === 'active' ? 'teacher' : 'pending') as UserPosition,
                    assignedClassId: nextStatus === 'active' ? resolvedClass!.id : undefined,
                  }
                : u
            )
          : prev.campusUsers;

        return {
          ...prev,
          classes: nextClasses,
          teachers: [teacherRecord, ...filteredTeachers],
          staffInvites: nextInvites,
          campusUsers: nextUsers,
        };
      });

      showToast(
        existingTeacher
          ? `Updated ${cleanName} (${resolvedClass.name} · ${nextStatus}).`
          : `Teacher ${cleanName} assigned to ${resolvedClass.name}.`
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Teacher save failed: ${msg}`, 'error');
      throw e;
    }
  };

  const toggleTeacherStatus: SchoolContextValue['toggleTeacherStatus'] = async (teacherId) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can disable or enable teachers.', 'error');
      return;
    }
    const target = state.teachers.find((t) => t.id === teacherId);
    if (!target) return;

    const nextStatus: 'active' | 'disabled' = target.status === 'active' ? 'disabled' : 'active';
    const updatedTeacher: TeacherRecord = {
      ...target,
      status: nextStatus,
      updatedByUid: state.firebaseUser.uid,
    };

    const cleanEmail = target.email ? normalizeEmail(target.email) : '';
    const cleanUid = target.uid ? sanitizeId(target.uid, 'USR') : '';
    const matchedUser = state.campusUsers.find(
      (u) =>
        (cleanUid && u.uid === cleanUid) ||
        (cleanEmail && normalizeEmail(u.email) === cleanEmail)
    );
    const linkedUserUid =
      matchedUser && matchedUser.uid !== state.firebaseUser.uid
        ? matchedUser.uid
        : cleanUid && cleanUid !== state.firebaseUser.uid
          ? cleanUid
          : undefined;

    try {
      await persistTeacherAssignment(state.firebaseUser.uid, updatedTeacher, {
        linkedUserUid,
      });

      setState((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => (t.id === teacherId ? updatedTeacher : t)),
        staffInvites: cleanEmail
          ? prev.staffInvites.map((i) =>
              i.email === cleanEmail ? { ...i, status: nextStatus } : i
            )
          : prev.staffInvites,
        classes: prev.classes.map((c) =>
          c.id === target.assignedClassId
            ? {
                ...c,
                teacherUid: nextStatus === 'active' ? cleanUid || undefined : undefined,
                teacherName: nextStatus === 'active' ? target.name : undefined,
              }
            : c
        ),
        campusUsers: linkedUserUid
          ? prev.campusUsers.map((u) =>
              u.uid === linkedUserUid
                ? {
                    ...u,
                    position: (nextStatus === 'active' ? 'teacher' : 'pending') as UserPosition,
                    assignedClassId: nextStatus === 'active' ? target.assignedClassId : undefined,
                  }
                : u
            )
          : prev.campusUsers,
      }));

      showToast(
        nextStatus === 'disabled'
          ? `${target.name} disabled. Access revoked in Firestore.`
          : `${target.name} re-enabled for ${target.classLabel}.`
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Status update failed: ${msg}`, 'error');
      throw e;
    }
  };

  const assignUserPosition: SchoolContextValue['assignUserPosition'] = async (
    targetUid,
    updates
  ) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can assign user positions.', 'error');
      return;
    }
    const targetUser = state.campusUsers.find((u) => u.uid === targetUid);
    const assignedClassId =
      updates.position === 'teacher' ? updates.assignedClassId : undefined;

    const classUpdate =
      updates.position === 'teacher' && assignedClassId && targetUser
        ? {
            classId: assignedClassId,
            teacherUid: targetUid,
            teacherName: targetUser.displayName,
          }
        : undefined;

    try {
      await persistUserPositionUpdate(targetUid, updates, classUpdate);
      setState((prev) => ({
        ...prev,
        campusUsers: prev.campusUsers.map((u) =>
          u.uid === targetUid
            ? { ...u, position: updates.position, assignedClassId }
            : u
        ),
        classes: classUpdate
          ? prev.classes.map((c) =>
              c.id === classUpdate.classId
                ? { ...c, teacherUid: classUpdate.teacherUid, teacherName: classUpdate.teacherName }
                : c
            )
          : prev.classes,
      }));
      showToast(`Updated position to ${updates.position.toUpperCase()}.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Position update failed: ${msg}`, 'error');
      throw e;
    }
  };

  const saveGradeSubject: SchoolContextValue['saveGradeSubject'] = async (input) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can manage curriculum subjects.', 'error');
      return;
    }
    const id = input.id || makeSubjectDocId(input.grade, input.term, input.name);
    const record: GradeSubject = {
      id,
      grade: input.grade.trim(),
      term: input.term,
      name: input.name.trim(),
      code: input.code.trim().toUpperCase() || input.name.trim().slice(0, 4).toUpperCase(),
      maxScore: 100,
      order: input.order ?? state.gradeSubjects.filter((s) => s.grade === input.grade && s.term === input.term).length + 1,
      updatedByUid: state.firebaseUser.uid,
    };

    try {
      await persistGradeSubject(state.firebaseUser.uid, record);
      setState((prev) => {
        const exists = prev.gradeSubjects.some((s) => s.id === record.id);
        return {
          ...prev,
          gradeSubjects: exists
            ? prev.gradeSubjects.map((s) => (s.id === record.id ? record : s))
            : [...prev.gradeSubjects, record],
        };
      });
      showToast(`Subject "${record.name}" saved for ${record.grade} (${record.term}).`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Subject save failed: ${msg}`, 'error');
      throw e;
    }
  };

  const removeGradeSubject: SchoolContextValue['removeGradeSubject'] = async (subjectId) => {
    if (state.position !== 'admin' || !state.firebaseUser) {
      showToast('Only Admin can remove curriculum subjects.', 'error');
      return;
    }
    try {
      await deleteGradeSubjectDoc(subjectId);
      setState((prev) => ({
        ...prev,
        gradeSubjects: prev.gradeSubjects.filter((s) => s.id !== subjectId),
      }));
      showToast('Subject removed from grade curriculum.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Failed removing subject: ${msg}`, 'error');
      throw e;
    }
  };

  const updateAttendanceRow: SchoolContextValue['updateAttendanceRow'] = async (
    studentId,
    status,
    note
  ) => {
    if (!state.firebaseUser || (state.position !== 'admin' && state.position !== 'teacher')) {
      showToast('You do not have permission to edit attendance.', 'error');
      return;
    }
    const existing = state.attendance.find((r) => r.studentId === studentId);
    if (!existing) return;

    if (state.position === 'teacher' && existing.classId !== state.assignedClassId) {
      showToast('Teachers can only update attendance for their assigned class.', 'error');
      return;
    }

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const auditEntry: CorrectionAuditEntry | undefined =
      existing.status !== status
        ? {
            id: `AUD-${Date.now()}`,
            studentId: existing.studentId,
            studentName: existing.studentName,
            classId: existing.classId,
            time: now,
            fromStatus: existing.status,
            toStatus: status,
            note: note
              ? `${note} · Edited by ${state.position.toUpperCase()}`
              : `Roll status updated · Edited by ${state.position.toUpperCase()}`,
            editedBy: state.position,
            editedByUid: state.firebaseUser.uid,
          }
        : undefined;

    const nextNote = note !== undefined ? note : existing.note || '';
    const alertSent = status === 'Absent' || status === 'Late';
    const nextRow: AttendanceRow = {
      ...existing,
      status,
      note: nextNote,
      alertSent,
      updatedByUid: state.firebaseUser.uid,
    };

    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((r) => (r.studentId === studentId ? nextRow : r)),
      auditLog: auditEntry ? [auditEntry, ...prev.auditLog] : prev.auditLog,
    }));

    try {
      await persistAttendanceUpdate(state.firebaseUser.uid, nextRow, auditEntry);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Attendance sync failed: ${msg}`, 'error');
      throw e;
    }
  };

  const markAllAttendancePresent = async () => {
    if (!state.firebaseUser || (state.position !== 'admin' && state.position !== 'teacher')) {
      showToast('Only Admin or assigned Teacher can mark attendance.', 'error');
      return;
    }
    const archivedIds = new Set(state.students.filter((s) => s.archived).map((s) => s.id));
    const scopedRows = (
      state.position === 'teacher'
        ? state.attendance.filter((r) => r.classId === state.assignedClassId)
        : state.attendance
    ).filter((r) => !archivedIds.has(r.studentId));
    const ids = scopedRows.map((r) => r.studentId);
    if (ids.length === 0) return;

    try {
      await persistMarkAllPresent(state.firebaseUser.uid, ids);
      setState((prev) => ({
        ...prev,
        attendance: prev.attendance.map((r) =>
          ids.includes(r.studentId) ? { ...r, status: 'Present', alertSent: false } : r
        ),
      }));
      showToast('All active visible students marked Present.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Sync failed: ${msg}`, 'error');
      throw e;
    }
  };

  const saveMonthlyAttendanceCell: SchoolContextValue['saveMonthlyAttendanceCell'] = async (
    studentId,
    classId,
    monthKey,
    dateKey,
    status,
    reason
  ) => {
    if (!state.firebaseUser || (state.position !== 'admin' && state.position !== 'teacher')) {
      showToast('Only Admin or assigned Teacher can edit monthly attendance.', 'error');
      return;
    }
    if (state.position === 'teacher' && classId !== state.assignedClassId) {
      showToast('Teachers can only edit attendance for their assigned class.', 'error');
      return;
    }
    const student = state.students.find((s) => s.id === studentId);
    const docId = `${studentId}__${monthKey}`;
    const existing = state.monthlyAttendance.find((d) => d.id === docId);

    const nextDays: Record<string, AttendanceStatus> = {
      ...(existing?.days || {}),
      [dateKey]: status,
    };
    const nextReasons: Record<string, string> = { ...(existing?.reasons || {}) };
    if (status === 'Excused' && reason !== undefined) {
      nextReasons[dateKey] = reason.trim().slice(0, 200);
    } else if (status !== 'Excused') {
      delete nextReasons[dateKey];
    }

    const updatedDoc: MonthlyAttendanceDoc = {
      id: docId,
      studentId,
      studentName: student?.name || existing?.studentName || studentId,
      classId,
      monthKey,
      days: nextDays,
      reasons: nextReasons,
      updatedByUid: state.firebaseUser.uid,
    };

    setState((prev) => {
      const exists = prev.monthlyAttendance.some((d) => d.id === docId);
      return {
        ...prev,
        monthlyAttendance: exists
          ? prev.monthlyAttendance.map((d) => (d.id === docId ? updatedDoc : d))
          : [...prev.monthlyAttendance, updatedDoc],
      };
    });

    try {
      await persistMonthlyAttendanceDoc(state.firebaseUser.uid, updatedDoc);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Monthly sheet save failed: ${msg}`, 'error');
      throw e;
    }
  };

  const saveFeeAccount: SchoolContextValue['saveFeeAccount'] = async (account) => {
    if (state.position !== 'finance' || !state.firebaseUser) {
      showToast('Finance Officer role required to modify fee accounts.', 'error');
      return;
    }
    const feeStatus: PaymentStatus =
      account.paidEtb >= account.totalBilledEtb
        ? 'Paid'
        : account.paidEtb > 0
          ? 'Partially Paid'
          : 'Unpaid';

    const fullAccount: FeeAccountRecord = {
      ...account,
      feeStatus,
      parentGmail: normalizeEmail(account.parentGmail),
      updatedByUid: state.firebaseUser.uid,
    };

    try {
      await persistFeeAccount(state.firebaseUser.uid, fullAccount);
      setState((prev) => {
        const exists = prev.feeAccounts.some((f) => f.studentId === fullAccount.studentId);
        return {
          ...prev,
          feeAccounts: exists
            ? prev.feeAccounts.map((f) => (f.studentId === fullAccount.studentId ? fullAccount : f))
            : [fullAccount, ...prev.feeAccounts],
        };
      });
      showToast(`Fee account updated for ${fullAccount.studentName}.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Fee account error: ${msg}`, 'error');
      throw e;
    }
  };

  const recordFeePayment: SchoolContextValue['recordFeePayment'] = async (payment) => {
    if (state.position !== 'finance' || !state.firebaseUser) {
      showToast('Only Finance Officer can record payments.', 'error');
      return null;
    }
    const nextSeq = 842 + state.receipts.length;
    const newReceipt: FeeReceipt = {
      ...payment,
      receiptNo: `FS-REC-2025-0${nextSeq}`,
      parentGmail: normalizeEmail(payment.parentGmail),
      dateGregorian: '14 May 2025',
      dateEthiopian: 'Ginbot 6, 2017 E.C.',
      cashier: state.userAccount?.displayName || 'Finance Officer',
      cashierUid: state.firebaseUser.uid,
    };

    const existingAcc = state.feeAccounts.find((a) => a.studentId === payment.studentId);
    const targetStudent = state.students.find((s) => s.id === payment.studentId);
    const totalBilled = existingAcc?.totalBilledEtb ?? 4500;
    const newPaid = (existingAcc?.paidEtb ?? 0) + payment.totalPaidEtb;
    const feeStatus: PaymentStatus =
      newPaid >= totalBilled ? 'Paid' : newPaid > 0 ? 'Partially Paid' : 'Unpaid';

    const updatedAccount: FeeAccountRecord = {
      studentId: payment.studentId,
      studentName: existingAcc?.studentName || targetStudent?.name || payment.studentName,
      classId: existingAcc?.classId || targetStudent?.classId || payment.classId,
      gradeSection: existingAcc?.gradeSection || payment.gradeSection,
      parentName: existingAcc?.parentName || targetStudent?.fatherName || 'Parent / Guardian',
      parentPhone: existingAcc?.parentPhone || targetStudent?.fatherPhone || payment.parentPhone,
      whatsappNumber:
        existingAcc?.whatsappNumber || targetStudent?.whatsappNumber || payment.parentPhone,
      parentGmail: normalizeEmail(
        existingAcc?.parentGmail || targetStudent?.parentGmail || payment.parentGmail
      ),
      totalBilledEtb: totalBilled,
      paidEtb: newPaid,
      feeStatus,
      lastPaymentDate: 'May 14, 2025',
      lastPaymentDateEth: 'Ginbot 6, 2017',
      updatedByUid: state.firebaseUser.uid,
    };

    try {
      await persistFeePayment(state.firebaseUser.uid, newReceipt, updatedAccount);
      setState((prev) => {
        const accExists = prev.feeAccounts.some((f) => f.studentId === updatedAccount.studentId);
        return {
          ...prev,
          receipts: [newReceipt, ...prev.receipts],
          feeAccounts: accExists
            ? prev.feeAccounts.map((f) =>
                f.studentId === updatedAccount.studentId ? updatedAccount : f
              )
            : [updatedAccount, ...prev.feeAccounts],
        };
      });
      showToast(
        `Receipt ${newReceipt.receiptNo} saved (${newReceipt.totalPaidEtb.toLocaleString()} ETB).`
      );
      return newReceipt;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Failed saving receipt: ${msg}`, 'error');
      throw e;
    }
  };

  const reverseReceipt: SchoolContextValue['reverseReceipt'] = async (receiptNo, reason) => {
    if (state.position !== 'finance' || !state.firebaseUser) {
      showToast('Only Finance Officer can create reversal entries.', 'error');
      return;
    }
    const targetReceipt = state.receipts.find((r) => r.receiptNo === receiptNo);
    if (!targetReceipt || targetReceipt.status === 'Reversed') return;

    const existingAcc = state.feeAccounts.find((a) => a.studentId === targetReceipt.studentId);
    let updatedAcc: FeeAccountRecord | undefined;
    if (existingAcc) {
      const nextPaid = Math.max(0, existingAcc.paidEtb - targetReceipt.totalPaidEtb);
      const feeStatus: PaymentStatus =
        nextPaid >= existingAcc.totalBilledEtb
          ? 'Paid'
          : nextPaid > 0
            ? 'Partially Paid'
            : 'Unpaid';
      updatedAcc = {
        ...existingAcc,
        paidEtb: nextPaid,
        feeStatus,
        updatedByUid: state.firebaseUser.uid,
      };
    }

    try {
      await persistReceiptReversal(state.firebaseUser.uid, receiptNo, reason, updatedAcc);
      setState((prev) => ({
        ...prev,
        receipts: prev.receipts.map((r) =>
          r.receiptNo === receiptNo
            ? {
                ...r,
                status: 'Reversed',
                reversalReason: reason,
                reversedByUid: state.firebaseUser?.uid,
              }
            : r
        ),
        feeAccounts: updatedAcc
          ? prev.feeAccounts.map((a) => (a.studentId === updatedAcc!.studentId ? updatedAcc! : a))
          : prev.feeAccounts,
      }));
      showToast(`Receipt ${receiptNo} reversed (${reason}).`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Reversal error: ${msg}`, 'error');
      throw e;
    }
  };

  const submitDailyClosing: SchoolContextValue['submitDailyClosing'] = async (closing) => {
    if (state.position !== 'finance' || !state.firebaseUser) {
      showToast('Only Finance Officer can submit daily closing.', 'error');
      return;
    }
    const fullClosing: DailyClosingRecord = {
      ...closing,
      cashierUid: state.firebaseUser.uid,
      cashierName: state.userAccount?.displayName || 'Finance Officer',
    };
    try {
      await persistDailyClosing(state.firebaseUser.uid, fullClosing);
      setState((prev) => {
        const exists = prev.closings.some((c) => c.id === fullClosing.id);
        return {
          ...prev,
          closings: exists
            ? prev.closings.map((c) => (c.id === fullClosing.id ? fullClosing : c))
            : [fullClosing, ...prev.closings],
        };
      });
      showToast(
        `Daily closing ${fullClosing.id} saved (${fullClosing.grandTotalEtb.toLocaleString()} ETB).`
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Daily closing error: ${msg}`, 'error');
      throw e;
    }
  };

  const updateExamMark = (
    studentId: string,
    field: 'quiz' | 'midterm' | 'finalExam',
    value: number
  ) => {
    if (state.position !== 'admin' && state.position !== 'teacher') return;
    const maxMap = { quiz: 20, midterm: 30, finalExam: 50 };
    const clamped = Math.max(0, Math.min(maxMap[field], Number.isFinite(value) ? value : 0));
    setState((prev) => ({
      ...prev,
      examMarks: prev.examMarks.map((row) =>
        row.studentId === studentId ? { ...row, [field]: clamped, status: 'Draft' } : row
      ),
    }));
  };

  const saveMarksDraft = async () => {
    if (!state.firebaseUser || (state.position !== 'admin' && state.position !== 'teacher')) {
      showToast('No permission to edit exam marks.', 'error');
      return;
    }
    const scopedMarks =
      state.position === 'teacher'
        ? state.examMarks.filter((m) => m.classId === state.assignedClassId)
        : state.examMarks;
    try {
      await persistExamMarksBatch(state.firebaseUser.uid, scopedMarks);
      showToast('Exam marks saved to Firestore.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Failed saving marks: ${msg}`, 'error');
      throw e;
    }
  };

  const publishExamMarks = async () => {
    if (!state.firebaseUser || (state.position !== 'admin' && state.position !== 'teacher')) {
      showToast('No permission to publish exam marks.', 'error');
      return;
    }
    const scopedIds = new Set(
      (state.position === 'teacher'
        ? state.examMarks.filter((m) => m.classId === state.assignedClassId)
        : state.examMarks
      ).map((m) => m.studentId)
    );
    const updated = state.examMarks.map((row) =>
      scopedIds.has(row.studentId) ? { ...row, status: 'Published' as const } : row
    );
    try {
      await persistExamMarksBatch(
        state.firebaseUser.uid,
        updated.filter((r) => scopedIds.has(r.studentId)),
        'Published'
      );
      setState((prev) => ({ ...prev, examMarks: updated }));
      showToast('Exam marks published to Student portal.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Failed publishing marks: ${msg}`, 'error');
      throw e;
    }
  };

  const saveSubjectMarks: SchoolContextValue['saveSubjectMarks'] = async (
    rows,
    statusOverride
  ) => {
    if (!state.firebaseUser || (state.position !== 'admin' && state.position !== 'teacher')) {
      showToast('No permission to save marks.', 'error');
      return;
    }
    if (rows.length === 0) return;

    const normalizedRows: SubjectMarkRow[] = rows.map((r) => {
      const quiz = Math.max(0, Math.min(20, Number(r.quiz) || 0));
      const midterm = Math.max(0, Math.min(30, Number(r.midterm) || 0));
      const finalExam = Math.max(0, Math.min(50, Number(r.finalExam) || 0));
      const total = Math.min(100, quiz + midterm + finalExam);
      return {
        ...r,
        quiz,
        midterm,
        finalExam,
        total,
        status: statusOverride ?? r.status,
        updatedByUid: state.firebaseUser!.uid,
      };
    });

    // Compute updated student overall averages across their subjectMarks
    const mergedMap = new Map<string, SubjectMarkRow>();
    for (const existing of state.subjectMarks) mergedMap.set(existing.id, existing);
    for (const r of normalizedRows) mergedMap.set(r.id, r);
    const allMerged = Array.from(mergedMap.values());

    const impactedStudentIds = Array.from(new Set(normalizedRows.map((r) => r.studentId)));
    const summaries = impactedStudentIds.map((sid) => {
      const studentSubs = allMerged.filter((m) => m.studentId === sid);
      const avg =
        studentSubs.length > 0
          ? Math.round(studentSubs.reduce((acc, m) => acc + m.total, 0) / studentSubs.length)
          : 0;
      const status = statusOverride ?? studentSubs[0]?.status ?? 'Draft';
      return {
        studentId: sid,
        overallAvg: `${avg}%`,
        status,
      };
    });

    try {
      await persistSubjectMarksBatch(state.firebaseUser.uid, normalizedRows, summaries);
      setState((prev) => ({
        ...prev,
        subjectMarks: allMerged,
      }));
      showToast(
        statusOverride === 'Published'
          ? `Published ${normalizedRows.length} student subject scores.`
          : `Saved ${normalizedRows.length} subject mark records to Firestore.`
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Failed saving subject marks: ${msg}`, 'error');
      throw e;
    }
  };

  const scheduleExam: SchoolContextValue['scheduleExam'] = async (item) => {
    if (!state.firebaseUser || (state.position !== 'admin' && state.position !== 'teacher')) {
      showToast('No permission to schedule exams.', 'error');
      return;
    }
    if (state.position === 'teacher' && item.classId !== state.assignedClassId) {
      showToast('Teachers can only schedule exams for their assigned class.', 'error');
      return;
    }
    const newItem: ExamScheduleItem = {
      ...item,
      id: `EX-${104 + state.examSchedule.length}`,
      status: 'Scheduled',
      createdByUid: state.firebaseUser.uid,
    };
    try {
      await persistExamSchedule(state.firebaseUser.uid, newItem);
      setState((prev) => ({
        ...prev,
        examSchedule: [newItem, ...prev.examSchedule],
      }));
      showToast(`Scheduled ${item.subject} exam for ${item.gradeSection}.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Failed scheduling exam: ${msg}`, 'error');
      throw e;
    }
  };

  const addAnnouncement: SchoolContextValue['addAnnouncement'] = async (ann) => {
    if (
      !state.firebaseUser ||
      (state.position !== 'admin' && state.position !== 'finance' && state.position !== 'teacher')
    ) {
      showToast('Only staff members can publish announcements.', 'error');
      return;
    }
    const newAnn: SchoolAnnouncement = {
      ...ann,
      id: `ANN-${Date.now().toString().slice(-4)}`,
      dateGregorian: 'May 14, 2025',
      dateEthiopian: 'Ginbot 6, 2017 E.C.',
      authorUid: state.firebaseUser.uid,
    };
    try {
      await persistAnnouncement(state.firebaseUser.uid, newAnn);
      setState((prev) => ({
        ...prev,
        announcements: [newAnn, ...prev.announcements],
      }));
      showToast(`Announcement "${ann.title}" saved and sent.`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Denied';
      showToast(`Announcement failed: ${msg}`, 'error');
      throw e;
    }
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
        signInWithGoogle,
        signInStudent,
        refreshWorkspace,
        logout,
        clearAuthError,
        showToast,
        dismissCredentialModal,
        submitOnlineAdmission,
        resolveApproval,
        addStudent,
        resetStudentCredentials,
        archiveStudent,
        restoreStudent,
        updateStudentContacts,
        createOrUpdateClass,
        inviteStaffMember,
        deleteStaffInvite,
        saveTeacher,
        toggleTeacherStatus,
        assignUserPosition,
        saveGradeSubject,
        removeGradeSubject,
        updateAttendanceRow,
        markAllAttendancePresent,
        saveMonthlyAttendanceCell,
        saveFeeAccount,
        recordFeePayment,
        reverseReceipt,
        submitDailyClosing,
        updateExamMark,
        saveMarksDraft,
        publishExamMarks,
        saveSubjectMarks,
        scheduleExam,
        addAnnouncement,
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
