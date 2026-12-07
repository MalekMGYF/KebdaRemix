import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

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

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const AUTH_MODE_STORAGE_KEY = 'kebda_auth_mode_v1';
export type AuthModePreference = 'google' | 'guest';

export function isOfflineLikeError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  return (
    code.includes('unavailable') ||
    code.includes('network') ||
    msg.includes('client is offline') ||
    msg.includes('offline') ||
    msg.includes('network-request-failed') ||
    msg.includes('failed to fetch')
  );
}

export function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  return (
    code.includes('permission-denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('permission_denied')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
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
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function readSavedAuthMode(): AuthModePreference | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_MODE_STORAGE_KEY);
    if (raw === 'google' || raw === 'guest') return raw;
    return null;
  } catch {
    return null;
  }
}

export function writeSavedAuthMode(mode: AuthModePreference | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (mode === null) {
      window.localStorage.removeItem(AUTH_MODE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(AUTH_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // ignore storage errors
  }
}

export function isCapacitorNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  try {
    return Boolean(cap?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export async function consumePendingGoogleRedirect(): Promise<User | null> {
  try {
    const res = await getRedirectResult(auth);
    return res?.user ?? null;
  } catch {
    return null;
  }
}

export async function signInWithGoogleSmart(): Promise<{
  user: User | null;
  redirectStarted?: boolean;
  errorMessage?: string;
}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      user: null,
      errorMessage: 'أنت الآن في وضع الأوفلاين — اتصل بالإنترنت لتسجيل الدخول بحساب Google.',
    };
  }

  const isNative = isCapacitorNativeRuntime();
  try {
    // Prefer popup on Web & inside AI Studio iframe; fallback to redirect only if popup blocked/unsupported
    if (!isNative) {
      const cred = await signInWithPopup(auth, googleProvider);
      writeSavedAuthMode('google');
      return { user: cred.user };
    }
    // Capacitor WebView: try popup first, fallback cleanly to redirect
    const cred = await signInWithPopup(auth, googleProvider);
    writeSavedAuthMode('google');
    return { user: cred.user };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      (isNative && code === 'auth/web-storage-unsupported')
    ) {
      try {
        await signInWithRedirect(auth, googleProvider);
        return { user: null, redirectStarted: true };
      } catch (redirErr) {
        return {
          user: null,
          errorMessage:
            redirErr instanceof Error ? redirErr.message : 'تعذر فتح تسجيل دخول Google حالياً.',
        };
      }
    }

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { user: null, errorMessage: 'تم إلغاء تسجيل الدخول.' };
    }

    if (code === 'auth/network-request-failed') {
      return { user: null, errorMessage: 'تعذر الاتصال بالإنترنت، يمكنك المتابعة كضيف أوفلاين.' };
    }

    return {
      user: null,
      errorMessage: 'حدث خطأ أثناء تسجيل الدخول بحساب Google، جرب مرة أخرى.',
    };
  }
}

export async function signOutFirebaseUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore offline sign-out network errors
  }
}
