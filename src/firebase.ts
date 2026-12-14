import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  setPersistence,
  signOut,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

export const STUDENT_AUTH_DOMAIN = 'student.fatuga.local';

export function normalizeStudentUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
}

export function studentUsernameToEmail(username: string): string {
  const clean = normalizeStudentUsername(username);
  return `${clean}@${STUDENT_AUTH_DOMAIN}`;
}

export function isStudentAuthEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${STUDENT_AUTH_DOMAIN}`);
}

export function generateStudentCredentials(studentName: string, studentId: string): {
  username: string;
  password: string;
} {
  const firstToken =
    studentName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 6) || 'student';
  const idSuffix =
    studentId
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(-4) || '0000';
  const randomSuffix = String(Math.floor(10 + Math.random() * 90));
  const username = `${firstToken}.${idSuffix}${randomSuffix}`;
  const password = String(Math.floor(100000 + Math.random() * 900000));
  return { username, password };
}

/**
 * Provisions a student Email/Password Firebase Auth account using a secondary
 * Firebase App instance with inMemoryPersistence so the currently signed-in
 * staff member (Admin or Teacher) remains logged in.
 */
export async function provisionStudentAuthAccount(
  username: string,
  password: string
): Promise<{ authUid: string; email: string }> {
  const secondaryApp =
    getApps().find((a) => a.name === 'studentProvisioner') ||
    initializeApp(firebaseConfig, 'studentProvisioner');
  const secondaryAuth = getAuth(secondaryApp);
  await setPersistence(secondaryAuth, inMemoryPersistence);

  const email = studentUsernameToEmail(username);
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    const authUid = cred.user.uid;
    await signOut(secondaryAuth);
    return { authUid, email };
  } catch (error) {
    await signOut(secondaryAuth).catch(() => undefined);
    throw error;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(retried = false) {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      if (!retried) {
        window.setTimeout(() => {
          void testConnection(true);
        }, 1500);
        return;
      }
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export default app;
