import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
auth.languageCode = 'id';

export const BOOTSTRAP_ADMIN_EMAIL = 'adispratiwimuharam@gmail.com';
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export interface AuthErrorDetail {
  code: string;
  message: string;
}

export function describeAuthError(err: unknown): AuthErrorDetail {
  const errorObj = err as { code?: string; message?: string };
  const code = typeof errorObj?.code === 'string' ? errorObj.code : 'unknown';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        code,
        message: 'Email atau password tidak sesuai. Periksa kembali data login Anda.',
      };
    case 'auth/invalid-email':
      return {
        code,
        message: 'Format alamat email tidak valid.',
      };
    case 'auth/email-already-in-use':
      return {
        code,
        message: 'Alamat email ini sudah terdaftar. Silakan gunakan tab Masuk.',
      };
    case 'auth/weak-password':
      return {
        code,
        message: 'Password terlalu lemah. Gunakan minimal 6 karakter.',
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message:
          'Metode login Email/Password belum diaktifkan di Firebase Console. Aktifkan terlebih dahulu pada menu Authentication → Sign-in method.',
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'Akun ini telah dinonaktifkan oleh administrator.',
      };
    case 'auth/too-many-requests':
      return {
        code,
        message: 'Terlalu banyak percobaan login. Tunggu beberapa saat lalu coba lagi.',
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.',
      };
    default:
      return {
        code,
        message: errorObj?.message || 'Proses autentikasi gagal. Silakan coba lagi.',
      };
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email.trim(), password);
  return result.user;
}

export async function registerWithEmail(
  displayName: string,
  email: string,
  password: string
): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(result.user, { displayName: displayName.trim().slice(0, 120) });
  }
  await sendEmailVerification(result.user);
  return result.user;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.toLowerCase().includes('quota exceeded');
}
