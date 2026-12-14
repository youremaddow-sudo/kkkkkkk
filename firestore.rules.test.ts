// Security Rules Behavioral Specification Test Matrix for Fatuga School RBAC
// Covers Admin, Finance, Teacher, Parent, and Pending ("Waiting for approval") roles.

export interface DirtyDozenScenario {
  id: string;
  actorPosition: 'admin' | 'finance' | 'teacher' | 'parent' | 'pending' | 'unverified';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenScenario[] = [
  {
    id: 'DD-01-self-escalation-create',
    actorPosition: 'pending',
    operation: 'create',
    path: 'users/attackerUid',
    payload: {
      uid: 'attackerUid',
      email: 'attacker@gmail.com',
      displayName: 'Attacker',
      position: 'admin',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02-self-role-mutation',
    actorPosition: 'teacher',
    operation: 'update',
    path: 'users/teacherUid',
    payload: { position: 'admin', assignedClassId: 'OTHER_CLASS' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03-unverified-email',
    actorPosition: 'unverified',
    operation: 'list',
    path: 'students',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04-pending-snooping',
    actorPosition: 'pending',
    operation: 'list',
    path: 'announcements',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05-admin-finance-write',
    actorPosition: 'admin',
    operation: 'create',
    path: 'receipts/FS-REC-9999',
    payload: { receiptNo: 'FS-REC-9999', totalPaidEtb: 4500 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06-finance-delete-receipt',
    actorPosition: 'finance',
    operation: 'delete',
    path: 'receipts/FS-REC-2025-0841',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07-finance-attendance-read',
    actorPosition: 'finance',
    operation: 'list',
    path: 'attendance',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08-teacher-other-class',
    actorPosition: 'teacher',
    operation: 'update',
    path: 'examMarks/FS-2025-0189',
    payload: { classId: 'CLASS_GRADE10_B', quiz: 20 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09-teacher-fee-read',
    actorPosition: 'teacher',
    operation: 'list',
    path: 'feeAccounts',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10-parent-unscoped-list',
    actorPosition: 'parent',
    operation: 'list',
    path: 'students',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11-parent-write-attendance',
    actorPosition: 'parent',
    operation: 'update',
    path: 'attendance/FS-2025-0104',
    payload: { status: 'Present' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12-shadow-field-injection',
    actorPosition: 'admin',
    operation: 'create',
    path: 'students/FS-2025-9999',
    payload: { id: 'FS-2025-9999', name: 'Test', ghostField: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
