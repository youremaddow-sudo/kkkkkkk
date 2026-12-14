import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isStudentAuthEmail,
  OperationType,
} from '../firebase';
import {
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
  PendingApproval,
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
import {
  INITIAL_ANNOUNCEMENTS,
  INITIAL_APPROVALS,
  INITIAL_ATTENDANCE,
  INITIAL_AUDIT_LOG,
  INITIAL_CLASSES,
  INITIAL_CLOSINGS,
  INITIAL_EXAM_MARKS,
  INITIAL_EXAM_SCHEDULE,
  INITIAL_FEE_ACCOUNTS,
  INITIAL_RECEIPTS,
  INITIAL_STUDENTS,
  INITIAL_TEACHERS,
} from '../data/seedData';
import { buildEthiopianCurriculumDefaults } from '../data/ethiopianCurriculum';

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const VALID_EMAIL_RE = /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export function sanitizeId(raw: string, fallbackPrefix = 'ID'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned && VALID_ID_RE.test(cleaned) ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

export function normalizeEmail(raw: string | null | undefined): string {
  return (raw ?? '').trim().toLowerCase().slice(0, 200);
}

export function isValidGmailOrEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return email.length >= 5 && email.length <= 200 && VALID_EMAIL_RE.test(email) && !email.includes('..');
}

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  return (val ?? fallback).slice(0, max);
}

export interface LoadedCampusData {
  position: UserPosition;
  assignedClassId?: string;
  studentId?: string;
  userAccount: UserAccount;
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
}

const inFlightBootstrap = new Map<string, Promise<LoadedCampusData>>();

async function getDocWithRetry(ref: ReturnType<typeof doc>) {
  try {
    return await getDoc(ref);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    const code = (error as { code?: string })?.code;
    if (code === 'unavailable' || msg.includes('offline') || msg.includes('unavailable')) {
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
      return getDoc(ref);
    }
    throw error;
  }
}

async function listTopLevel<T>(
  collectionName: string,
  constraints: ReturnType<typeof where>[] = [],
  maxDocs = 200
): Promise<T[]> {
  try {
    const q = query(collection(db, collectionName), ...constraints, limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

async function resolvePositionAndAccount(
  user: User,
  defaults: { lang: LanguageCode; calendar: CalendarSystem }
): Promise<UserAccount> {
  const uid = sanitizeId(user.uid, 'USR');
  const email = normalizeEmail(user.email);

  // Student Email/Password login check (email verification applies ONLY to staff)
  if (isStudentAuthEmail(email)) {
    let linkSnap;
    try {
      linkSnap = await getDocWithRetry(doc(db, 'studentAccounts', uid));
    } catch {
      throw new Error('Could not verify student account status. Please try again.');
    }

    if (!linkSnap.exists()) {
      throw new Error('This student account is not registered or has been revoked.');
    }

    const link = linkSnap.data() as StudentAccountLink;
    if (link.status !== 'active') {
      throw new Error(
        link.status === 'archived'
          ? 'This student profile has been archived by school staff.'
          : 'These login credentials were replaced. Ask your teacher or Admin for your new username and password.'
      );
    }

    let studentSnap;
    try {
      studentSnap = await getDocWithRetry(doc(db, 'students', link.studentId));
    } catch {
      throw new Error('Could not load student record.');
    }

    if (!studentSnap.exists()) {
      throw new Error('Linked student record could not be found.');
    }
    const student = studentSnap.data() as StudentRecord;
    if (student.archived) {
      throw new Error('This student profile has been archived. Contact the School Admin.');
    }
    if (student.authUid && student.authUid !== uid) {
      throw new Error('These credentials were superseded by a newer login. Ask your teacher or Admin.');
    }

    return {
      uid,
      email,
      displayName: student.name,
      position: 'student',
      assignedClassId: student.classId,
      studentId: student.id,
      preferredLang: defaults.lang,
      preferredCalendar: defaults.calendar,
    };
  }

  // Staff / Google accounts MUST have verified email
  if (!user.emailVerified || !isValidGmailOrEmail(email)) {
    throw new Error('A verified Google email address is required for staff sign-in.');
  }

  const isBootstrapAdmin = uid === STAFF_UIDS.ADMIN;
  const isBootstrapFinance = uid === STAFF_UIDS.FINANCE;
  const isBootstrapTeacher = uid === STAFF_UIDS.TEACHER;

  const userDocRef = doc(db, 'users', uid);
  const displayName = clampStr(user.displayName || email.split('@')[0] || 'Campus User', 100, 'Campus User');

  let existingSnap;
  try {
    existingSnap = await getDocWithRetry(userDocRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  let teacherDocData: TeacherRecord | null = null;
  let inviteData: StaffInvite | null = null;
  let hasParentLink = false;

  if (!isBootstrapAdmin && !isBootstrapFinance && !isBootstrapTeacher) {
    try {
      const teacherSnap = await getDocWithRetry(doc(db, 'teachers', uid));
      if (teacherSnap.exists()) {
        teacherDocData = teacherSnap.data() as TeacherRecord;
      }
    } catch {
      // ignore missing teacher doc
    }

    try {
      const inviteSnap = await getDocWithRetry(doc(db, 'staffInvites', email));
      if (inviteSnap.exists()) {
        inviteData = inviteSnap.data() as StaffInvite;
      } else {
        const parentSnap = await getDocWithRetry(doc(db, 'parentLinks', email));
        hasParentLink = parentSnap.exists();
      }
    } catch {
      // ignore lookup miss
    }
  }

  const isInitialNamedTeacherFallback =
    uid === STAFF_UIDS.FIRST_NAMED_TEACHER && teacherDocData === null && inviteData === null;

  const resolveFromDirectory = (): {
    hasAuthoritativeSource: boolean;
    position: UserPosition;
    assignedClassId?: string;
    preferredDisplayName?: string;
  } => {
    if (isBootstrapAdmin) {
      return { hasAuthoritativeSource: true, position: 'admin' };
    }
    if (isBootstrapFinance) {
      return { hasAuthoritativeSource: true, position: 'finance' };
    }
    if (isBootstrapTeacher) {
      return {
        hasAuthoritativeSource: true,
        position: 'teacher',
        assignedClassId: STAFF_UIDS.DEFAULT_TEACHER_CLASS,
      };
    }
    if (teacherDocData) {
      if (teacherDocData.status === 'disabled') {
        return {
          hasAuthoritativeSource: true,
          position: 'pending',
          preferredDisplayName: teacherDocData.name,
        };
      }
      return {
        hasAuthoritativeSource: true,
        position: 'teacher',
        assignedClassId: teacherDocData.assignedClassId,
        preferredDisplayName: teacherDocData.name,
      };
    }
    if (isInitialNamedTeacherFallback) {
      return {
        hasAuthoritativeSource: true,
        position: 'teacher',
        assignedClassId: STAFF_UIDS.FIRST_NAMED_TEACHER_CLASS,
        preferredDisplayName: 'C/fataax mxamed',
      };
    }
    if (inviteData) {
      if (inviteData.position === 'teacher' && inviteData.status === 'disabled') {
        return {
          hasAuthoritativeSource: true,
          position: 'pending',
          preferredDisplayName: inviteData.displayName,
        };
      }
      if (inviteData.status !== 'disabled') {
        return {
          hasAuthoritativeSource: true,
          position: inviteData.position,
          assignedClassId:
            inviteData.position === 'teacher' ? inviteData.assignedClassId : undefined,
          preferredDisplayName: inviteData.displayName,
        };
      }
    }
    if (hasParentLink) {
      return { hasAuthoritativeSource: true, position: 'parent' };
    }
    return { hasAuthoritativeSource: false, position: 'pending' };
  };

  const resolved = resolveFromDirectory();

  if (!existingSnap.exists()) {
    const position = resolved.position;
    const assignedClassId = resolved.assignedClassId;
    const effectiveName = clampStr(resolved.preferredDisplayName || displayName, 100, 'Campus User');

    const payload: Record<string, unknown> = {
      uid,
      email,
      displayName: effectiveName,
      ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 500) } : {}),
      position,
      ...(assignedClassId ? { assignedClassId } : {}),
      preferredLang: defaults.lang,
      preferredCalendar: defaults.calendar,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userDocRef, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }

    return {
      uid,
      email,
      displayName: effectiveName,
      photoURL: user.photoURL || undefined,
      position,
      assignedClassId,
      preferredLang: defaults.lang,
      preferredCalendar: defaults.calendar,
    };
  }

  const raw = existingSnap.data() as Record<string, unknown>;
  const existingPosition = raw.position as UserPosition | undefined;
  const existingAssignedClassId =
    typeof raw.assignedClassId === 'string' && VALID_ID_RE.test(raw.assignedClassId)
      ? raw.assignedClassId
      : undefined;
  const preferredLang = (raw.preferredLang as LanguageCode) || defaults.lang;
  const preferredCalendar = (raw.preferredCalendar as CalendarSystem) || defaults.calendar;

  if (isBootstrapAdmin || isBootstrapFinance || isBootstrapTeacher || isInitialNamedTeacherFallback) {
    const targetPosition = resolved.position;
    const targetClassId = resolved.assignedClassId;
    const effectiveName = clampStr(
      (raw.displayName as string) || resolved.preferredDisplayName || displayName,
      100
    );

    const needsMigration =
      raw.email !== email ||
      existingPosition !== targetPosition ||
      (targetPosition === 'teacher' && existingAssignedClassId !== targetClassId) ||
      (targetPosition !== 'teacher' && 'assignedClassId' in raw) ||
      'role' in raw ||
      'workspaceId' in raw;

    if (needsMigration) {
      try {
        await setDoc(userDocRef, {
          uid,
          email,
          displayName: effectiveName,
          ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 500) } : {}),
          position: targetPosition,
          ...(targetClassId ? { assignedClassId: targetClassId } : {}),
          preferredLang,
          preferredCalendar,
          createdAt: raw.createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    }

    return {
      uid,
      email,
      displayName: effectiveName,
      photoURL: (raw.photoURL as string) || user.photoURL || undefined,
      position: targetPosition,
      assignedClassId: targetClassId,
      preferredLang,
      preferredCalendar,
    };
  }

  if (
    (existingPosition === 'pending' || existingPosition === 'teacher') &&
    resolved.hasAuthoritativeSource &&
    (resolved.position !== existingPosition || resolved.assignedClassId !== existingAssignedClassId)
  ) {
    const targetPosition = resolved.position;
    const targetClassId = resolved.assignedClassId;
    const effectiveName = clampStr(
      resolved.preferredDisplayName || (raw.displayName as string) || displayName,
      100
    );

    try {
      await updateDoc(userDocRef, {
        position: targetPosition,
        ...(targetClassId ? { assignedClassId: targetClassId } : { assignedClassId: deleteField() }),
        displayName: effectiveName,
        ...(user.photoURL ? { photoURL: clampStr(user.photoURL, 500) } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }

    return {
      uid,
      email,
      displayName: effectiveName,
      photoURL: (raw.photoURL as string) || user.photoURL || undefined,
      position: targetPosition,
      assignedClassId: targetClassId,
      preferredLang,
      preferredCalendar,
    };
  }

  return {
    uid,
    email,
    displayName: clampStr((raw.displayName as string) || displayName, 100),
    photoURL: (raw.photoURL as string) || user.photoURL || undefined,
    position: existingPosition || 'pending',
    assignedClassId: existingAssignedClassId,
    preferredLang,
    preferredCalendar,
  };
}

async function seedAcademicCampusIfEmpty(adminUid: string) {
  const existingClasses = await listTopLevel<SchoolClass>('classes', [], 1);
  if (existingClasses.length > 0) return;

  const batch = writeBatch(db);
  for (const cls of INITIAL_CLASSES) {
    batch.set(doc(db, 'classes', cls.id), {
      ...cls,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const s of INITIAL_STUDENTS) {
    batch.set(doc(db, 'students', s.id), {
      ...s,
      archived: false,
      parentGmail: normalizeEmail(s.parentGmail),
      createdByUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const pg = normalizeEmail(s.parentGmail);
    if (isValidGmailOrEmail(pg)) {
      batch.set(doc(db, 'parentLinks', pg), {
        email: pg,
        updatedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }
  for (const att of INITIAL_ATTENDANCE) {
    batch.set(doc(db, 'attendance', att.studentId), {
      ...att,
      parentGmail: normalizeEmail(att.parentGmail),
      updatedByUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const aud of INITIAL_AUDIT_LOG) {
    batch.set(doc(db, 'auditLogs', aud.id), {
      ...aud,
      editedByUid: adminUid,
      createdAt: serverTimestamp(),
    });
  }
  for (const m of INITIAL_EXAM_MARKS) {
    batch.set(doc(db, 'examMarks', m.studentId), {
      ...m,
      parentGmail: normalizeEmail(m.parentGmail),
      updatedByUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const ex of INITIAL_EXAM_SCHEDULE) {
    batch.set(doc(db, 'examSchedules', ex.id), {
      ...ex,
      createdByUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const ann of INITIAL_ANNOUNCEMENTS) {
    batch.set(doc(db, 'announcements', ann.id), {
      ...ann,
      authorUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const apr of INITIAL_APPROVALS) {
    batch.set(doc(db, 'approvals', apr.id), {
      ...apr,
      ownerId: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const t of INITIAL_TEACHERS) {
    batch.set(doc(db, 'teachers', t.id), {
      ...t,
      updatedByUid: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

async function ensureEthiopianCurriculumSeeded(adminUid: string) {
  const existing = await listTopLevel<GradeSubject>('gradeSubjects', [], 1);
  if (existing.length > 0) return;

  const allDefaults = buildEthiopianCurriculumDefaults();
  for (let i = 0; i < allDefaults.length; i += 250) {
    const chunk = allDefaults.slice(i, i + 250);
    const batch = writeBatch(db);
    for (const sub of chunk) {
      batch.set(doc(db, 'gradeSubjects', sub.id), {
        ...sub,
        updatedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

async function ensureFirstNamedTeacherSeeded(adminUid: string) {
  try {
    const teacherRef = doc(db, 'teachers', STAFF_UIDS.FIRST_NAMED_TEACHER);
    const teacherSnap = await getDocWithRetry(teacherRef);
    if (teacherSnap.exists()) return;

    const batch = writeBatch(db);
    const grade2Class = INITIAL_CLASSES.find((c) => c.id === STAFF_UIDS.FIRST_NAMED_TEACHER_CLASS);
    if (grade2Class) {
      const classSnap = await getDocWithRetry(doc(db, 'classes', grade2Class.id));
      if (!classSnap.exists()) {
        batch.set(doc(db, 'classes', grade2Class.id), {
          ...grade2Class,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const firstTeacher = INITIAL_TEACHERS[0];
    if (firstTeacher) {
      batch.set(teacherRef, {
        ...firstTeacher,
        updatedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const grade2Students = INITIAL_STUDENTS.filter(
      (s) => s.classId === STAFF_UIDS.FIRST_NAMED_TEACHER_CLASS
    );
    for (const s of grade2Students) {
      const sSnap = await getDocWithRetry(doc(db, 'students', s.id));
      if (!sSnap.exists()) {
        const pg = normalizeEmail(s.parentGmail);
        batch.set(doc(db, 'students', s.id), {
          ...s,
          archived: false,
          parentGmail: pg,
          createdByUid: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const grade2Att = INITIAL_ATTENDANCE.filter(
      (a) => a.classId === STAFF_UIDS.FIRST_NAMED_TEACHER_CLASS
    );
    for (const att of grade2Att) {
      const aSnap = await getDocWithRetry(doc(db, 'attendance', att.studentId));
      if (!aSnap.exists()) {
        batch.set(doc(db, 'attendance', att.studentId), {
          ...att,
          parentGmail: normalizeEmail(att.parentGmail),
          updatedByUid: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const grade2Marks = INITIAL_EXAM_MARKS.filter(
      (m) => m.classId === STAFF_UIDS.FIRST_NAMED_TEACHER_CLASS
    );
    for (const m of grade2Marks) {
      const mSnap = await getDocWithRetry(doc(db, 'examMarks', m.studentId));
      if (!mSnap.exists()) {
        batch.set(doc(db, 'examMarks', m.studentId), {
          ...m,
          parentGmail: normalizeEmail(m.parentGmail),
          updatedByUid: adminUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    console.warn('Could not verify initial named teacher seed:', error);
  }
}

async function seedFinanceRecordsIfEmpty(financeUid: string) {
  const existingAccounts = await listTopLevel<FeeAccountRecord>('feeAccounts', [], 1);
  if (existingAccounts.length > 0) return;

  const batch = writeBatch(db);
  for (const acc of INITIAL_FEE_ACCOUNTS) {
    batch.set(doc(db, 'feeAccounts', acc.studentId), {
      ...acc,
      parentGmail: normalizeEmail(acc.parentGmail),
      updatedByUid: financeUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const rec of INITIAL_RECEIPTS) {
    batch.set(doc(db, 'receipts', rec.receiptNo), {
      ...rec,
      parentGmail: normalizeEmail(rec.parentGmail),
      cashierUid: financeUid,
      ...(rec.reversedByUid ? { reversedByUid: financeUid } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  for (const cl of INITIAL_CLOSINGS) {
    batch.set(doc(db, 'closings', cl.id), {
      ...cl,
      cashierUid: financeUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function bootstrapAndLoadCampusData(
  user: User,
  defaults: { lang: LanguageCode; calendar: CalendarSystem }
): Promise<LoadedCampusData> {
  const uid = sanitizeId(user.uid, 'USR');
  const existingPromise = inFlightBootstrap.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const runPromise = (async (): Promise<LoadedCampusData> => {
    const account = await resolvePositionAndAccount(user, defaults);
    const { position, assignedClassId, studentId, email } = account;

    if (position === 'pending') {
      return {
        position: 'pending',
        assignedClassId: undefined,
        userAccount: account,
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
      };
    }

    if (position === 'admin') {
      await seedAcademicCampusIfEmpty(uid);
      await ensureFirstNamedTeacherSeeded(uid);
      await ensureEthiopianCurriculumSeeded(uid);
      const [
        campusUsers,
        staffInvites,
        teachers,
        classes,
        students,
        feeAccounts,
        receipts,
        closings,
        approvals,
        attendance,
        monthlyAttendance,
        auditLog,
        gradeSubjects,
        subjectMarks,
        examMarks,
        examSchedule,
        announcements,
      ] = await Promise.all([
        listTopLevel<UserAccount>('users', [], 200),
        listTopLevel<StaffInvite>('staffInvites', [], 100),
        listTopLevel<TeacherRecord>('teachers', [], 200),
        listTopLevel<SchoolClass>('classes', [], 100),
        listTopLevel<StudentRecord>('students', [], 400),
        listTopLevel<FeeAccountRecord>('feeAccounts', [], 400),
        listTopLevel<FeeReceipt>('receipts', [], 300),
        listTopLevel<DailyClosingRecord>('closings', [], 60),
        listTopLevel<PendingApproval>('approvals', [], 100),
        listTopLevel<AttendanceRow>('attendance', [], 400),
        listTopLevel<MonthlyAttendanceDoc>('monthlyAttendance', [], 500),
        listTopLevel<CorrectionAuditEntry>('auditLogs', [], 150),
        listTopLevel<GradeSubject>('gradeSubjects', [], 500),
        listTopLevel<SubjectMarkRow>('subjectMarks', [], 800),
        listTopLevel<ExamMarkRow>('examMarks', [], 400),
        listTopLevel<ExamScheduleItem>('examSchedules', [], 100),
        listTopLevel<SchoolAnnouncement>('announcements', [], 100),
      ]);

      return {
        position,
        userAccount: account,
        campusUsers,
        staffInvites,
        teachers,
        classes,
        students,
        feeAccounts,
        receipts,
        closings,
        approvals,
        attendance,
        monthlyAttendance,
        auditLog,
        gradeSubjects,
        subjectMarks,
        examMarks,
        examSchedule,
        announcements,
      };
    }

    if (position === 'finance') {
      await seedFinanceRecordsIfEmpty(uid);
      const [classes, students, feeAccounts, receipts, closings, announcements] = await Promise.all([
        listTopLevel<SchoolClass>('classes', [], 100),
        listTopLevel<StudentRecord>('students', [], 400),
        listTopLevel<FeeAccountRecord>('feeAccounts', [], 400),
        listTopLevel<FeeReceipt>('receipts', [], 300),
        listTopLevel<DailyClosingRecord>('closings', [], 60),
        listTopLevel<SchoolAnnouncement>('announcements', [], 100),
      ]);

      return {
        position,
        userAccount: account,
        campusUsers: [],
        staffInvites: [],
        teachers: [],
        classes,
        students,
        feeAccounts,
        receipts,
        closings,
        approvals: [],
        attendance: [],
        monthlyAttendance: [],
        auditLog: [],
        gradeSubjects: [],
        subjectMarks: [],
        examMarks: [],
        examSchedule: [],
        announcements,
      };
    }

    if (position === 'teacher') {
      if (!assignedClassId) {
        throw new Error('Teacher account has no assigned class. Ask Admin to assign a class.');
      }
      const classFilter = [where('classId', '==', assignedClassId)];
      const [
        classes,
        students,
        attendance,
        monthlyAttendance,
        auditLog,
        gradeSubjects,
        subjectMarks,
        examMarks,
        examSchedule,
        announcements,
      ] = await Promise.all([
        listTopLevel<SchoolClass>('classes', [where('id', '==', assignedClassId)], 10),
        listTopLevel<StudentRecord>('students', classFilter, 200),
        listTopLevel<AttendanceRow>('attendance', classFilter, 200),
        listTopLevel<MonthlyAttendanceDoc>('monthlyAttendance', classFilter, 400),
        listTopLevel<CorrectionAuditEntry>('auditLogs', classFilter, 100),
        listTopLevel<GradeSubject>('gradeSubjects', [], 500),
        listTopLevel<SubjectMarkRow>('subjectMarks', classFilter, 500),
        listTopLevel<ExamMarkRow>('examMarks', classFilter, 200),
        listTopLevel<ExamScheduleItem>('examSchedules', classFilter, 50),
        listTopLevel<SchoolAnnouncement>('announcements', [], 100),
      ]);

      return {
        position,
        assignedClassId,
        userAccount: account,
        campusUsers: [],
        staffInvites: [],
        teachers: [],
        classes,
        students,
        feeAccounts: [],
        receipts: [],
        closings: [],
        approvals: [],
        attendance,
        monthlyAttendance,
        auditLog,
        gradeSubjects,
        subjectMarks,
        examMarks,
        examSchedule,
        announcements,
      };
    }

    if (position === 'student' && studentId) {
      const studentFilter = [where('studentId', '==', studentId)];
      const [
        classes,
        students,
        feeAccounts,
        receipts,
        attendance,
        monthlyAttendance,
        gradeSubjects,
        subjectMarks,
        examMarks,
        examSchedule,
        announcements,
      ] = await Promise.all([
        assignedClassId
          ? listTopLevel<SchoolClass>('classes', [where('id', '==', assignedClassId)], 5)
          : listTopLevel<SchoolClass>('classes', [], 50),
        listTopLevel<StudentRecord>('students', [where('id', '==', studentId)], 1),
        listTopLevel<FeeAccountRecord>('feeAccounts', studentFilter, 5),
        listTopLevel<FeeReceipt>('receipts', studentFilter, 50),
        listTopLevel<AttendanceRow>('attendance', studentFilter, 5),
        listTopLevel<MonthlyAttendanceDoc>('monthlyAttendance', studentFilter, 24),
        listTopLevel<GradeSubject>('gradeSubjects', [], 500),
        listTopLevel<SubjectMarkRow>('subjectMarks', studentFilter, 200),
        listTopLevel<ExamMarkRow>('examMarks', studentFilter, 5),
        assignedClassId
          ? listTopLevel<ExamScheduleItem>('examSchedules', [where('classId', '==', assignedClassId)], 30)
          : listTopLevel<ExamScheduleItem>('examSchedules', [], 30),
        listTopLevel<SchoolAnnouncement>('announcements', [], 100),
      ]);

      return {
        position: 'student',
        assignedClassId,
        studentId,
        userAccount: account,
        campusUsers: [],
        staffInvites: [],
        teachers: [],
        classes,
        students,
        feeAccounts,
        receipts,
        closings: [],
        approvals: [],
        attendance,
        monthlyAttendance,
        auditLog: [],
        gradeSubjects,
        subjectMarks,
        examMarks,
        examSchedule,
        announcements,
      };
    }

    // Legacy Parent fallback (if matched by parentLinks Gmail)
    const parentFilter = [where('parentGmail', '==', email)];
    const [
      classes,
      students,
      feeAccounts,
      receipts,
      attendance,
      monthlyAttendance,
      gradeSubjects,
      subjectMarks,
      examMarks,
      examSchedule,
      announcements,
    ] = await Promise.all([
      listTopLevel<SchoolClass>('classes', [], 100),
      listTopLevel<StudentRecord>('students', parentFilter, 50),
      listTopLevel<FeeAccountRecord>('feeAccounts', parentFilter, 50),
      listTopLevel<FeeReceipt>('receipts', parentFilter, 100),
      listTopLevel<AttendanceRow>('attendance', parentFilter, 50),
      listTopLevel<MonthlyAttendanceDoc>('monthlyAttendance', [], 1).catch(() => []),
      listTopLevel<GradeSubject>('gradeSubjects', [], 500),
      listTopLevel<SubjectMarkRow>('subjectMarks', [], 1).catch(() => []),
      listTopLevel<ExamMarkRow>('examMarks', parentFilter, 50),
      listTopLevel<ExamScheduleItem>('examSchedules', [], 50),
      listTopLevel<SchoolAnnouncement>('announcements', [], 100),
    ]);

    return {
      position: 'parent',
      userAccount: account,
      campusUsers: [],
      staffInvites: [],
      teachers: [],
      classes,
      students,
      feeAccounts,
      receipts,
      closings: [],
      approvals: [],
      attendance,
      monthlyAttendance,
      auditLog: [],
      gradeSubjects,
      subjectMarks,
      examMarks,
      examSchedule,
      announcements,
    };
  })();

  inFlightBootstrap.set(uid, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightBootstrap.delete(uid);
  }
}

export interface LiveSyncCallbacks {
  onStudents?: (rows: StudentRecord[]) => void;
  onClasses?: (rows: SchoolClass[]) => void;
  onAttendance?: (rows: AttendanceRow[]) => void;
  onMonthlyAttendance?: (rows: MonthlyAttendanceDoc[]) => void;
  onGradeSubjects?: (rows: GradeSubject[]) => void;
  onSubjectMarks?: (rows: SubjectMarkRow[]) => void;
  onExamMarks?: (rows: ExamMarkRow[]) => void;
  onExamSchedule?: (rows: ExamScheduleItem[]) => void;
  onFeeAccounts?: (rows: FeeAccountRecord[]) => void;
  onReceipts?: (rows: FeeReceipt[]) => void;
  onClosings?: (rows: DailyClosingRecord[]) => void;
  onAnnouncements?: (rows: SchoolAnnouncement[]) => void;
  onTeachers?: (rows: TeacherRecord[]) => void;
}

export function subscribeWorkspaceCollections(
  position: UserPosition,
  scope: { assignedClassId?: string; studentId?: string; email?: string },
  callbacks: LiveSyncCallbacks
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];

  const watch = <T>(
    collectionName: string,
    constraints: ReturnType<typeof where>[],
    maxDocs: number,
    handler?: (rows: T[]) => void
  ) => {
    if (!handler) return;
    const q = query(collection(db, collectionName), ...constraints, limit(maxDocs));
    const u = onSnapshot(
      q,
      (snap) => handler(snap.docs.map((d) => d.data() as T)),
      (err) => console.warn(`Live listener skipped for ${collectionName}:`, err.message)
    );
    unsubs.push(u);
  };

  if (position === 'admin') {
    watch<StudentRecord>('students', [], 400, callbacks.onStudents);
    watch<SchoolClass>('classes', [], 100, callbacks.onClasses);
    watch<AttendanceRow>('attendance', [], 400, callbacks.onAttendance);
    watch<MonthlyAttendanceDoc>('monthlyAttendance', [], 500, callbacks.onMonthlyAttendance);
    watch<GradeSubject>('gradeSubjects', [], 500, callbacks.onGradeSubjects);
    watch<SubjectMarkRow>('subjectMarks', [], 800, callbacks.onSubjectMarks);
    watch<ExamMarkRow>('examMarks', [], 400, callbacks.onExamMarks);
    watch<ExamScheduleItem>('examSchedules', [], 100, callbacks.onExamSchedule);
    watch<FeeAccountRecord>('feeAccounts', [], 400, callbacks.onFeeAccounts);
    watch<FeeReceipt>('receipts', [], 300, callbacks.onReceipts);
    watch<DailyClosingRecord>('closings', [], 60, callbacks.onClosings);
    watch<SchoolAnnouncement>('announcements', [], 100, callbacks.onAnnouncements);
    watch<TeacherRecord>('teachers', [], 200, callbacks.onTeachers);
  } else if (position === 'teacher' && scope.assignedClassId) {
    const cf = [where('classId', '==', scope.assignedClassId)];
    watch<StudentRecord>('students', cf, 200, callbacks.onStudents);
    watch<SchoolClass>('classes', [where('id', '==', scope.assignedClassId)], 10, callbacks.onClasses);
    watch<AttendanceRow>('attendance', cf, 200, callbacks.onAttendance);
    watch<MonthlyAttendanceDoc>('monthlyAttendance', cf, 400, callbacks.onMonthlyAttendance);
    watch<GradeSubject>('gradeSubjects', [], 500, callbacks.onGradeSubjects);
    watch<SubjectMarkRow>('subjectMarks', cf, 500, callbacks.onSubjectMarks);
    watch<ExamMarkRow>('examMarks', cf, 200, callbacks.onExamMarks);
    watch<ExamScheduleItem>('examSchedules', cf, 50, callbacks.onExamSchedule);
    watch<SchoolAnnouncement>('announcements', [], 100, callbacks.onAnnouncements);
  } else if (position === 'finance') {
    watch<StudentRecord>('students', [], 400, callbacks.onStudents);
    watch<SchoolClass>('classes', [], 100, callbacks.onClasses);
    watch<FeeAccountRecord>('feeAccounts', [], 400, callbacks.onFeeAccounts);
    watch<FeeReceipt>('receipts', [], 300, callbacks.onReceipts);
    watch<DailyClosingRecord>('closings', [], 60, callbacks.onClosings);
    watch<SchoolAnnouncement>('announcements', [], 100, callbacks.onAnnouncements);
  } else if (position === 'student' && scope.studentId) {
    const sf = [where('studentId', '==', scope.studentId)];
    watch<StudentRecord>('students', [where('id', '==', scope.studentId)], 1, callbacks.onStudents);
    watch<AttendanceRow>('attendance', sf, 5, callbacks.onAttendance);
    watch<MonthlyAttendanceDoc>('monthlyAttendance', sf, 24, callbacks.onMonthlyAttendance);
    watch<GradeSubject>('gradeSubjects', [], 500, callbacks.onGradeSubjects);
    watch<SubjectMarkRow>('subjectMarks', sf, 200, callbacks.onSubjectMarks);
    watch<ExamMarkRow>('examMarks', sf, 5, callbacks.onExamMarks);
    watch<FeeAccountRecord>('feeAccounts', sf, 5, callbacks.onFeeAccounts);
    watch<FeeReceipt>('receipts', sf, 50, callbacks.onReceipts);
    watch<SchoolAnnouncement>('announcements', [], 100, callbacks.onAnnouncements);
  }

  return () => {
    for (const u of unsubs) u();
  };
}

export async function saveUserPreferences(
  uid: string,
  prefs: { preferredLang?: LanguageCode; preferredCalendar?: CalendarSystem }
) {
  const safeUid = sanitizeId(uid, 'USR');
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      ...prefs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function persistClass(schoolClass: SchoolClass) {
  const cid = sanitizeId(schoolClass.id, 'CLS');
  try {
    const ref = doc(db, 'classes', cid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: cid,
        name: clampStr(schoolClass.name, 80),
        grade: clampStr(schoolClass.grade, 32),
        section: clampStr(schoolClass.section, 16),
        shift: schoolClass.shift,
        ...(schoolClass.teacherUid ? { teacherUid: clampStr(schoolClass.teacherUid, 128) } : {}),
        ...(schoolClass.teacherName ? { teacherName: clampStr(schoolClass.teacherName, 100) } : {}),
        capacity: Math.max(1, Math.min(200, schoolClass.capacity)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: clampStr(schoolClass.name, 80),
        grade: clampStr(schoolClass.grade, 32),
        section: clampStr(schoolClass.section, 16),
        shift: schoolClass.shift,
        ...(schoolClass.teacherUid ? { teacherUid: clampStr(schoolClass.teacherUid, 128) } : {}),
        ...(schoolClass.teacherName ? { teacherName: clampStr(schoolClass.teacherName, 100) } : {}),
        capacity: Math.max(1, Math.min(200, schoolClass.capacity)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `classes/${cid}`);
  }
}

export async function persistStaffInvite(invite: StaffInvite) {
  const email = normalizeEmail(invite.email);
  try {
    const ref = doc(db, 'staffInvites', email);
    const snap = await getDoc(ref);
    const base = {
      email,
      displayName: clampStr(invite.displayName, 100),
      position: invite.position,
      ...(invite.position === 'teacher' && invite.assignedClassId
        ? { assignedClassId: sanitizeId(invite.assignedClassId, 'CLS') }
        : {}),
      invitedByUid: sanitizeId(invite.invitedByUid, 'USR'),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...base, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        ...base,
        ...(invite.position === 'finance' ? { assignedClassId: deleteField() } : {}),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staffInvites/${email}`);
  }
}

export async function removeStaffInvite(emailRaw: string) {
  const email = normalizeEmail(emailRaw);
  try {
    await deleteDoc(doc(db, 'staffInvites', email));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staffInvites/${email}`);
  }
}

export async function persistTeacherAssignment(
  adminUid: string,
  teacher: TeacherRecord,
  options: {
    linkedUserUid?: string;
    previousEmail?: string;
    previousTeacherDocId?: string;
    previousClassId?: string;
    newClass?: SchoolClass;
  } = {}
) {
  const safeAdminUid = sanitizeId(adminUid, 'USR');
  const tid = sanitizeId(teacher.id, 'TCH');
  const classId = sanitizeId(teacher.assignedClassId, 'CLS');
  const cleanEmail = teacher.email && isValidGmailOrEmail(teacher.email) ? normalizeEmail(teacher.email) : '';
  const cleanUid = teacher.uid?.trim() ? sanitizeId(teacher.uid.trim(), 'USR') : '';

  try {
    const [teacherSnap, classSnap, inviteSnap] = await Promise.all([
      getDoc(doc(db, 'teachers', tid)),
      getDoc(doc(db, 'classes', classId)),
      cleanEmail ? getDoc(doc(db, 'staffInvites', cleanEmail)) : Promise.resolve(null),
    ]);

    const batch = writeBatch(db);

    if (options.newClass && !classSnap.exists()) {
      batch.set(doc(db, 'classes', classId), {
        id: classId,
        name: clampStr(options.newClass.name, 80),
        grade: clampStr(options.newClass.grade, 32),
        section: clampStr(options.newClass.section, 16),
        shift: options.newClass.shift,
        teacherUid: teacher.status === 'active' ? cleanUid : '',
        teacherName: teacher.status === 'active' ? clampStr(teacher.name, 100) : '',
        capacity: Math.max(1, Math.min(200, options.newClass.capacity)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (classSnap.exists()) {
      batch.update(doc(db, 'classes', classId), {
        teacherUid: teacher.status === 'active' ? cleanUid : '',
        teacherName: teacher.status === 'active' ? clampStr(teacher.name, 100) : '',
        updatedAt: serverTimestamp(),
      });
    }

    if (options.previousClassId && options.previousClassId !== classId) {
      const prevClassId = sanitizeId(options.previousClassId, 'CLS');
      const prevClassSnap = await getDoc(doc(db, 'classes', prevClassId));
      if (prevClassSnap.exists()) {
        batch.update(doc(db, 'classes', prevClassId), {
          teacherUid: '',
          teacherName: '',
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (options.previousTeacherDocId && options.previousTeacherDocId !== tid) {
      batch.delete(doc(db, 'teachers', sanitizeId(options.previousTeacherDocId, 'TCH')));
    }

    const teacherPayload = {
      id: tid,
      name: clampStr(teacher.name, 120),
      uid: cleanUid,
      email: cleanEmail,
      assignedClassId: classId,
      classLabel: clampStr(teacher.classLabel, 80),
      status: teacher.status,
      updatedByUid: safeAdminUid,
      updatedAt: serverTimestamp(),
    };

    if (!teacherSnap.exists()) {
      batch.set(doc(db, 'teachers', tid), {
        ...teacherPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'teachers', tid), {
        name: teacherPayload.name,
        uid: teacherPayload.uid,
        email: teacherPayload.email,
        assignedClassId: teacherPayload.assignedClassId,
        classLabel: teacherPayload.classLabel,
        status: teacherPayload.status,
        updatedByUid: teacherPayload.updatedByUid,
        updatedAt: serverTimestamp(),
      });
    }

    if (cleanEmail) {
      const invitePayload = {
        email: cleanEmail,
        displayName: clampStr(teacher.name, 100),
        position: 'teacher' as const,
        assignedClassId: classId,
        status: teacher.status,
        teacherId: tid,
        invitedByUid: safeAdminUid,
        updatedAt: serverTimestamp(),
      };
      if (!inviteSnap || !inviteSnap.exists()) {
        batch.set(doc(db, 'staffInvites', cleanEmail), {
          ...invitePayload,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.update(doc(db, 'staffInvites', cleanEmail), {
          displayName: invitePayload.displayName,
          position: invitePayload.position,
          assignedClassId: invitePayload.assignedClassId,
          status: invitePayload.status,
          teacherId: invitePayload.teacherId,
          invitedByUid: invitePayload.invitedByUid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    const prevEmail = options.previousEmail ? normalizeEmail(options.previousEmail) : '';
    if (prevEmail && prevEmail !== cleanEmail && isValidGmailOrEmail(prevEmail)) {
      batch.delete(doc(db, 'staffInvites', prevEmail));
    }

    const targetUidToSync = options.linkedUserUid
      ? sanitizeId(options.linkedUserUid, 'USR')
      : cleanUid;
    if (targetUidToSync && targetUidToSync !== safeAdminUid) {
      const userSnap = await getDoc(doc(db, 'users', targetUidToSync));
      if (userSnap.exists()) {
        batch.update(doc(db, 'users', targetUidToSync), {
          position: teacher.status === 'active' ? 'teacher' : 'pending',
          ...(teacher.status === 'active'
            ? { assignedClassId: classId }
            : { assignedClassId: deleteField() }),
          displayName: clampStr(teacher.name, 100),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teachers/${tid}`);
  }
}

export async function persistUserPositionUpdate(
  targetUid: string,
  updates: {
    position: 'teacher' | 'finance' | 'parent' | 'pending';
    assignedClassId?: string;
    displayName?: string;
  },
  classUpdate?: { classId: string; teacherUid: string; teacherName: string }
) {
  const safeUid = sanitizeId(targetUid, 'USR');
  try {
    const batch = writeBatch(db);
    const userPayload: Record<string, unknown> = {
      position: updates.position,
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName) {
      userPayload.displayName = clampStr(updates.displayName, 100);
    }
    if (updates.position === 'teacher' && updates.assignedClassId) {
      userPayload.assignedClassId = sanitizeId(updates.assignedClassId, 'CLS');
    } else {
      userPayload.assignedClassId = deleteField();
    }
    batch.update(doc(db, 'users', safeUid), userPayload);

    if (classUpdate) {
      batch.update(doc(db, 'classes', sanitizeId(classUpdate.classId, 'CLS')), {
        teacherUid: sanitizeId(classUpdate.teacherUid, 'USR'),
        teacherName: clampStr(classUpdate.teacherName, 100),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function persistNewStudentWithAccount(
  actorUid: string,
  actorPosition: UserPosition,
  student: StudentRecord,
  accountLink: StudentAccountLink,
  initialAttendance: AttendanceRow,
  initialMark: ExamMarkRow
) {
  const sid = sanitizeId(student.id, 'STU');
  const classId = sanitizeId(student.classId, 'CLS');
  const safeActorUid = sanitizeId(actorUid, 'USR');
  const safeAuthUid = sanitizeId(accountLink.authUid, 'USR');
  const pg = normalizeEmail(student.parentGmail);
  const contactEmail = student.contactEmail ? normalizeEmail(student.contactEmail) : '';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'students', sid), {
      ...student,
      id: sid,
      classId,
      name: clampStr(student.name, 120),
      grade: clampStr(student.grade, 32),
      section: clampStr(student.section, 16),
      fatherName: clampStr(student.fatherName, 120),
      fatherPhone: clampStr(student.fatherPhone, 40),
      motherName: clampStr(student.motherName, 120),
      motherPhone: clampStr(student.motherPhone, 40),
      whatsappNumber: clampStr(student.whatsappNumber, 40),
      parentGmail: pg,
      ...(contactEmail ? { contactEmail } : {}),
      ...(student.studentPhone ? { studentPhone: clampStr(student.studentPhone, 40) } : {}),
      loginUsername: clampStr(accountLink.username, 64),
      authUid: safeAuthUid,
      archived: false,
      createdByUid: safeActorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'studentAccounts', safeAuthUid), {
      authUid: safeAuthUid,
      studentId: sid,
      classId,
      username: clampStr(accountLink.username, 64),
      status: 'active',
      updatedByUid: safeActorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (actorPosition === 'admin' && isValidGmailOrEmail(pg)) {
      batch.set(doc(db, 'parentLinks', pg), {
        email: pg,
        updatedByUid: safeActorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'attendance', sid), {
      ...initialAttendance,
      studentId: sid,
      classId,
      parentGmail: pg,
      updatedByUid: safeActorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'examMarks', sid), {
      ...initialMark,
      studentId: sid,
      classId,
      parentGmail: pg,
      updatedByUid: safeActorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `students/${sid}`);
  }
}

export async function persistStudentLoginReset(
  actorUid: string,
  student: StudentRecord,
  newLink: StudentAccountLink,
  oldAuthUid?: string
) {
  const sid = sanitizeId(student.id, 'STU');
  const safeActorUid = sanitizeId(actorUid, 'USR');
  const safeNewAuthUid = sanitizeId(newLink.authUid, 'USR');
  const safeClassId = sanitizeId(student.classId, 'CLS');

  try {
    const batch = writeBatch(db);
    if (oldAuthUid && oldAuthUid !== safeNewAuthUid) {
      const safeOldUid = sanitizeId(oldAuthUid, 'USR');
      const oldSnap = await getDoc(doc(db, 'studentAccounts', safeOldUid));
      if (oldSnap.exists()) {
        batch.update(doc(db, 'studentAccounts', safeOldUid), {
          status: 'revoked',
          updatedByUid: safeActorUid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    batch.set(doc(db, 'studentAccounts', safeNewAuthUid), {
      authUid: safeNewAuthUid,
      studentId: sid,
      classId: safeClassId,
      username: clampStr(newLink.username, 64),
      status: 'active',
      updatedByUid: safeActorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'students', sid), {
      authUid: safeNewAuthUid,
      loginUsername: clampStr(newLink.username, 64),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${sid}`);
  }
}

export async function persistStudentArchiveState(
  actorUid: string,
  studentId: string,
  archived: boolean,
  authUid?: string
) {
  const sid = sanitizeId(studentId, 'STU');
  const safeActorUid = sanitizeId(actorUid, 'USR');
  try {
    const batch = writeBatch(db);
    if (archived) {
      batch.update(doc(db, 'students', sid), {
        archived: true,
        archivedAt: new Date().toISOString().slice(0, 32),
        archivedByUid: safeActorUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(doc(db, 'students', sid), {
        archived: false,
        archivedAt: deleteField(),
        archivedByUid: deleteField(),
        updatedAt: serverTimestamp(),
      });
    }

    if (authUid) {
      const safeAuthUid = sanitizeId(authUid, 'USR');
      const linkSnap = await getDoc(doc(db, 'studentAccounts', safeAuthUid));
      if (linkSnap.exists()) {
        batch.update(doc(db, 'studentAccounts', safeAuthUid), {
          status: archived ? 'archived' : 'active',
          updatedByUid: safeActorUid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${sid}`);
  }
}

export async function persistStudentContacts(
  adminUid: string,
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
) {
  const sid = sanitizeId(studentId, 'STU');
  const pg = normalizeEmail(contacts.parentGmail);
  const contactEmail = contacts.contactEmail ? normalizeEmail(contacts.contactEmail) : '';
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'students', sid), {
      ...(contacts.studentPhone !== undefined ? { studentPhone: clampStr(contacts.studentPhone, 40) } : {}),
      ...(contacts.contactEmail !== undefined
        ? contactEmail
          ? { contactEmail }
          : { contactEmail: deleteField() }
        : {}),
      fatherName: clampStr(contacts.fatherName, 120),
      fatherPhone: clampStr(contacts.fatherPhone, 40),
      motherName: clampStr(contacts.motherName, 120),
      motherPhone: clampStr(contacts.motherPhone, 40),
      whatsappNumber: clampStr(contacts.whatsappNumber, 40),
      parentGmail: pg,
      updatedAt: serverTimestamp(),
    });

    if (isValidGmailOrEmail(pg)) {
      batch.set(doc(db, 'parentLinks', pg), {
        email: pg,
        updatedByUid: sanitizeId(adminUid, 'USR'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${sid}`);
  }
}

export async function persistGradeSubject(adminUid: string, subject: GradeSubject) {
  const id = sanitizeId(subject.id, 'SUB');
  const safeAdmin = sanitizeId(adminUid, 'USR');
  try {
    const ref = doc(db, 'gradeSubjects', id);
    const snap = await getDoc(ref);
    const payload = {
      id,
      grade: clampStr(subject.grade, 32),
      term: subject.term,
      name: clampStr(subject.name, 80),
      code: clampStr(subject.code, 16),
      maxScore: Math.max(10, Math.min(100, Number(subject.maxScore) || 100)),
      order: Math.max(1, Math.min(50, Number(subject.order) || 1)),
      updatedByUid: safeAdmin,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `gradeSubjects/${id}`);
  }
}

export async function deleteGradeSubjectDoc(subjectId: string) {
  const id = sanitizeId(subjectId, 'SUB');
  try {
    await deleteDoc(doc(db, 'gradeSubjects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `gradeSubjects/${id}`);
  }
}

export async function persistSubjectMarksBatch(
  actorUid: string,
  rows: SubjectMarkRow[],
  examMarkSummaries?: { studentId: string; overallAvg: string; status: ExamMarkRow['status'] }[]
) {
  const safeUid = sanitizeId(actorUid, 'USR');
  try {
    const batch = writeBatch(db);
    for (const row of rows) {
      const id = sanitizeId(row.id, 'SM');
      const ref = doc(db, 'subjectMarks', id);
      const snap = await getDoc(ref);
      const total = Math.max(0, Math.min(100, row.quiz + row.midterm + row.finalExam));
      const payload = {
        id,
        studentId: sanitizeId(row.studentId, 'STU'),
        studentName: clampStr(row.studentName, 120),
        classId: sanitizeId(row.classId, 'CLS'),
        grade: clampStr(row.grade, 32),
        gradeSection: clampStr(row.gradeSection, 48),
        term: row.term,
        year: clampStr(row.year, 16),
        subject: clampStr(row.subject, 80),
        quiz: Math.max(0, Math.min(20, row.quiz)),
        midterm: Math.max(0, Math.min(30, row.midterm)),
        finalExam: Math.max(0, Math.min(50, row.finalExam)),
        total,
        status: row.status,
        remarks: clampStr(row.remarks || '', 300),
        updatedByUid: safeUid,
        updatedAt: serverTimestamp(),
      };
      if (!snap.exists()) {
        batch.set(ref, { ...payload, createdAt: serverTimestamp() });
      } else {
        batch.update(ref, payload);
      }
    }

    if (examMarkSummaries) {
      for (const sum of examMarkSummaries) {
        const sid = sanitizeId(sum.studentId, 'STU');
        const exSnap = await getDoc(doc(db, 'examMarks', sid));
        if (exSnap.exists()) {
          batch.update(doc(db, 'examMarks', sid), {
            overallAvg: clampStr(sum.overallAvg, 16),
            status: sum.status,
            updatedByUid: safeUid,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'subjectMarks');
  }
}

export async function persistMonthlyAttendanceDoc(
  actorUid: string,
  monthlyDoc: MonthlyAttendanceDoc
) {
  const id = sanitizeId(monthlyDoc.id, 'MATT');
  const safeUid = sanitizeId(actorUid, 'USR');
  try {
    const ref = doc(db, 'monthlyAttendance', id);
    const snap = await getDoc(ref);
    const payload = {
      id,
      studentId: sanitizeId(monthlyDoc.studentId, 'STU'),
      studentName: clampStr(monthlyDoc.studentName, 120),
      classId: sanitizeId(monthlyDoc.classId, 'CLS'),
      monthKey: clampStr(monthlyDoc.monthKey, 10),
      days: monthlyDoc.days,
      reasons: monthlyDoc.reasons,
      updatedByUid: safeUid,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `monthlyAttendance/${id}`);
  }
}

export async function persistApproval(adminUid: string, approval: PendingApproval) {
  const id = sanitizeId(approval.id, 'APR');
  try {
    await setDoc(doc(db, 'approvals', id), {
      id,
      ownerId: sanitizeId(adminUid, 'USR'),
      title: clampStr(approval.title, 160),
      subtitle: clampStr(approval.subtitle, 240),
      type: approval.type,
      status: approval.status,
      ...(approval.applicantName ? { applicantName: clampStr(approval.applicantName, 120) } : {}),
      ...(approval.gradeApplying ? { gradeApplying: clampStr(approval.gradeApplying, 32) } : {}),
      ...(approval.shift ? { shift: approval.shift } : {}),
      ...(approval.parentName ? { parentName: clampStr(approval.parentName, 120) } : {}),
      ...(approval.parentPhone ? { parentPhone: clampStr(approval.parentPhone, 40) } : {}),
      ...(approval.parentEmail ? { parentEmail: clampStr(approval.parentEmail, 200) } : {}),
      ...(approval.dob ? { dob: clampStr(approval.dob, 32) } : {}),
      ...(approval.amountEtb !== undefined ? { amountEtb: approval.amountEtb } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `approvals/${id}`);
  }
}

export async function persistApprovalResolution(
  adminUid: string,
  approvalId: string,
  status: 'approved' | 'rejected',
  newStudent?: StudentRecord,
  initialAttendance?: AttendanceRow,
  initialMark?: ExamMarkRow
) {
  const safeApprovalId = sanitizeId(approvalId, 'APR');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'approvals', safeApprovalId), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (newStudent) {
      const sid = sanitizeId(newStudent.id, 'STU');
      const pg = normalizeEmail(newStudent.parentGmail);
      batch.set(doc(db, 'students', sid), {
        ...newStudent,
        id: sid,
        archived: false,
        parentGmail: pg,
        createdByUid: sanitizeId(adminUid, 'USR'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (isValidGmailOrEmail(pg)) {
        batch.set(doc(db, 'parentLinks', pg), {
          email: pg,
          updatedByUid: sanitizeId(adminUid, 'USR'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (initialAttendance) {
        batch.set(doc(db, 'attendance', sid), {
          ...initialAttendance,
          studentId: sid,
          parentGmail: pg,
          updatedByUid: sanitizeId(adminUid, 'USR'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      if (initialMark) {
        batch.set(doc(db, 'examMarks', sid), {
          ...initialMark,
          studentId: sid,
          parentGmail: pg,
          updatedByUid: sanitizeId(adminUid, 'USR'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `approvals/${safeApprovalId}`);
  }
}

export async function persistAttendanceUpdate(
  actorUid: string,
  row: AttendanceRow,
  auditEntry?: CorrectionAuditEntry
) {
  const sid = sanitizeId(row.studentId, 'STU');
  try {
    const batch = writeBatch(db);
    const ref = doc(db, 'attendance', sid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      batch.set(ref, {
        ...row,
        studentId: sid,
        classId: sanitizeId(row.classId, 'CLS'),
        note: clampStr(row.note || '', 300),
        alertSent: Boolean(row.alertSent),
        termAbsences: Math.max(0, Number(row.termAbsences) || 0),
        parentGmail: normalizeEmail(row.parentGmail),
        updatedByUid: sanitizeId(actorUid, 'USR'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(ref, {
        status: row.status,
        note: clampStr(row.note || '', 300),
        alertSent: Boolean(row.alertSent),
        termAbsences: Math.max(0, Number(row.termAbsences) || 0),
        updatedByUid: sanitizeId(actorUid, 'USR'),
        updatedAt: serverTimestamp(),
      });
    }

    if (auditEntry) {
      const audId = sanitizeId(auditEntry.id, 'AUD');
      batch.set(doc(db, 'auditLogs', audId), {
        id: audId,
        studentId: sid,
        studentName: clampStr(auditEntry.studentName, 120),
        classId: sanitizeId(auditEntry.classId, 'CLS'),
        time: clampStr(auditEntry.time || '08:00 AM', 32),
        fromStatus: auditEntry.fromStatus,
        toStatus: auditEntry.toStatus,
        note: clampStr(auditEntry.note || 'Roll updated', 300),
        editedBy: clampStr(auditEntry.editedBy, 64),
        editedByUid: sanitizeId(actorUid, 'USR'),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `attendance/${sid}`);
  }
}

export async function persistMarkAllPresent(actorUid: string, studentIds: string[]) {
  try {
    const batch = writeBatch(db);
    for (const id of studentIds) {
      const sid = sanitizeId(id, 'STU');
      batch.update(doc(db, 'attendance', sid), {
        status: 'Present',
        alertSent: false,
        updatedByUid: sanitizeId(actorUid, 'USR'),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'attendance');
  }
}

export async function persistFeeAccount(financeUid: string, account: FeeAccountRecord) {
  const sid = sanitizeId(account.studentId, 'STU');
  const safeUid = sanitizeId(financeUid, 'USR');
  try {
    const ref = doc(db, 'feeAccounts', sid);
    const snap = await getDoc(ref);
    const payload = {
      studentId: sid,
      studentName: clampStr(account.studentName, 120),
      classId: sanitizeId(account.classId, 'CLS'),
      gradeSection: clampStr(account.gradeSection, 48),
      parentName: clampStr(account.parentName, 120),
      parentPhone: clampStr(account.parentPhone, 40),
      whatsappNumber: clampStr(account.whatsappNumber, 40),
      parentGmail: normalizeEmail(account.parentGmail),
      totalBilledEtb: Math.max(0, account.totalBilledEtb),
      paidEtb: Math.max(0, account.paidEtb),
      feeStatus: account.feeStatus,
      lastPaymentDate: clampStr(account.lastPaymentDate, 64),
      lastPaymentDateEth: clampStr(account.lastPaymentDateEth, 64),
      updatedByUid: safeUid,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `feeAccounts/${sid}`);
  }
}

export async function persistFeePayment(
  financeUid: string,
  receipt: FeeReceipt,
  feeAccount: FeeAccountRecord
) {
  const recId = sanitizeId(receipt.receiptNo, 'REC');
  const sid = sanitizeId(feeAccount.studentId, 'STU');
  const safeUid = sanitizeId(financeUid, 'USR');
  try {
    const accountSnap = await getDoc(doc(db, 'feeAccounts', sid));
    const batch = writeBatch(db);
    batch.set(doc(db, 'receipts', recId), {
      ...receipt,
      receiptNo: recId,
      studentId: sid,
      classId: sanitizeId(receipt.classId, 'CLS'),
      studentName: clampStr(receipt.studentName, 120),
      gradeSection: clampStr(receipt.gradeSection, 48),
      parentGmail: normalizeEmail(receipt.parentGmail),
      parentPhone: clampStr(receipt.parentPhone, 40),
      reference: clampStr(receipt.reference, 120),
      dateGregorian: clampStr(receipt.dateGregorian, 64),
      dateEthiopian: clampStr(receipt.dateEthiopian, 64),
      cashier: clampStr(receipt.cashier, 100),
      cashierUid: safeUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const accPayload = {
      studentId: sid,
      studentName: clampStr(feeAccount.studentName, 120),
      classId: sanitizeId(feeAccount.classId, 'CLS'),
      gradeSection: clampStr(feeAccount.gradeSection, 48),
      parentName: clampStr(feeAccount.parentName, 120),
      parentPhone: clampStr(feeAccount.parentPhone, 40),
      whatsappNumber: clampStr(feeAccount.whatsappNumber, 40),
      parentGmail: normalizeEmail(feeAccount.parentGmail),
      totalBilledEtb: Math.max(0, feeAccount.totalBilledEtb),
      paidEtb: Math.max(0, feeAccount.paidEtb),
      feeStatus: feeAccount.feeStatus,
      lastPaymentDate: clampStr(feeAccount.lastPaymentDate, 64),
      lastPaymentDateEth: clampStr(feeAccount.lastPaymentDateEth, 64),
      updatedByUid: safeUid,
      updatedAt: serverTimestamp(),
    };

    if (!accountSnap.exists()) {
      batch.set(doc(db, 'feeAccounts', sid), { ...accPayload, createdAt: serverTimestamp() });
    } else {
      batch.update(doc(db, 'feeAccounts', sid), accPayload);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `receipts/${recId}`);
  }
}

export async function persistReceiptReversal(
  financeUid: string,
  receiptNo: string,
  reason: string,
  updatedFeeAccount?: FeeAccountRecord
) {
  const recId = sanitizeId(receiptNo, 'REC');
  const safeUid = sanitizeId(financeUid, 'USR');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'receipts', recId), {
      status: 'Reversed',
      reversalReason: clampStr(reason, 240),
      reversedByUid: safeUid,
      updatedAt: serverTimestamp(),
    });
    if (updatedFeeAccount) {
      const sid = sanitizeId(updatedFeeAccount.studentId, 'STU');
      batch.update(doc(db, 'feeAccounts', sid), {
        paidEtb: Math.max(0, updatedFeeAccount.paidEtb),
        feeStatus: updatedFeeAccount.feeStatus,
        updatedByUid: safeUid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `receipts/${recId}`);
  }
}

export async function persistDailyClosing(financeUid: string, closing: DailyClosingRecord) {
  const cid = sanitizeId(closing.id, 'CLOSE');
  const safeUid = sanitizeId(financeUid, 'USR');
  try {
    const ref = doc(db, 'closings', cid);
    const snap = await getDoc(ref);
    const payload = {
      id: cid,
      dateGregorian: clampStr(closing.dateGregorian, 64),
      dateEthiopian: clampStr(closing.dateEthiopian, 64),
      cashTotalEtb: Math.max(0, closing.cashTotalEtb),
      telebirrTotalEtb: Math.max(0, closing.telebirrTotalEtb),
      bankTotalEtb: Math.max(0, closing.bankTotalEtb),
      grandTotalEtb: Math.max(0, closing.grandTotalEtb),
      cashierUid: safeUid,
      cashierName: clampStr(closing.cashierName, 100),
      locked: closing.locked,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `closings/${cid}`);
  }
}

export async function persistExamMarksBatch(
  actorUid: string,
  marks: ExamMarkRow[],
  statusOverride?: ExamMarkRow['status']
) {
  const safeUid = sanitizeId(actorUid, 'USR');
  try {
    const batch = writeBatch(db);
    for (const row of marks) {
      const sid = sanitizeId(row.studentId, 'MRK');
      batch.update(doc(db, 'examMarks', sid), {
        quiz: row.quiz,
        midterm: row.midterm,
        finalExam: row.finalExam,
        status: statusOverride ?? row.status,
        overallAvg: clampStr(row.overallAvg, 16),
        remarks: clampStr(row.remarks, 500),
        updatedByUid: safeUid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'examMarks');
  }
}

export async function persistExamSchedule(actorUid: string, item: ExamScheduleItem) {
  const eid = sanitizeId(item.id, 'EX');
  try {
    await setDoc(doc(db, 'examSchedules', eid), {
      ...item,
      id: eid,
      classId: sanitizeId(item.classId, 'CLS'),
      subject: clampStr(item.subject, 80),
      gradeSection: clampStr(item.gradeSection, 48),
      dateGregorian: clampStr(item.dateGregorian, 64),
      dateEthiopian: clampStr(item.dateEthiopian, 64),
      timeSlot: clampStr(item.timeSlot, 64),
      room: clampStr(item.room, 64),
      invigilator: clampStr(item.invigilator, 80),
      createdByUid: sanitizeId(actorUid, 'USR'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `examSchedules/${eid}`);
  }
}

export async function persistAnnouncement(actorUid: string, ann: SchoolAnnouncement) {
  const aid = sanitizeId(ann.id, 'ANN');
  try {
    await setDoc(doc(db, 'announcements', aid), {
      ...ann,
      id: aid,
      title: clampStr(ann.title, 160),
      body: clampStr(ann.body, 2000),
      dateGregorian: clampStr(ann.dateGregorian, 64),
      dateEthiopian: clampStr(ann.dateEthiopian, 64),
      audience: clampStr(ann.audience, 100),
      channels: ann.channels.slice(0, 2),
      authorUid: sanitizeId(actorUid, 'USR'),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${aid}`);
  }
}
