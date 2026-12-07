import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  executeGoogleSignInFlow,
  formatFirebaseAuthError,
  type NativeGoogleAuthPlugin,
} from './googleAuthBridge';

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

function getNativeGoogleAuthPlugin(): NativeGoogleAuthPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (
    window as unknown as {
      Capacitor?: {
        Plugins?: {
          NativeGoogleAuth?: NativeGoogleAuthPlugin;
        };
      };
    }
  ).Capacitor;
  return cap?.Plugins?.NativeGoogleAuth ?? null;
}

export async function consumePendingGoogleRedirect(): Promise<{
  user: User | null;
  errorMessage?: string;
}> {
  try {
    const res = await getRedirectResult(auth);
    if (res?.user) {
      writeSavedAuthMode('google');
    }
    return { user: res?.user ?? null };
  } catch (err) {
    return {
      user: null,
      errorMessage: formatFirebaseAuthError(err),
    };
  }
}

export async function signInWithGoogleSmart(): Promise<{
  user: User | null;
  redirectStarted?: boolean;
  errorMessage?: string;
}> {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  const isNative = isCapacitorNativeRuntime();

  return executeGoogleSignInFlow({
    isOnline,
    isNative,
    webClientId: firebaseConfig.oAuthClientId,
    nativePlugin: isNative ? getNativeGoogleAuthPlugin() : null,
    signInWithNativeIdToken: async (idToken: string) => {
      const credential = GoogleAuthProvider.credential(idToken);
      const userCred = await signInWithCredential(auth, credential);
      return userCred.user;
    },
    signInWithPopup: async () => {
      const userCred = await signInWithPopup(auth, googleProvider);
      return userCred.user;
    },
    signInWithRedirect: async () => {
      await signInWithRedirect(auth, googleProvider);
    },
    onSuccess: () => {
      writeSavedAuthMode('google');
    },
  });
}

export async function signOutFirebaseUser(): Promise<void> {
  try {
    if (isCapacitorNativeRuntime()) {
      await getNativeGoogleAuthPlugin()?.signOut?.();
    }
  } catch {
    // ignore native signOut errors
  }
  try {
    await signOut(auth);
  } catch {
    // ignore offline sign-out network errors
  }
}
