export interface NativeGoogleAuthResult {
  idToken: string;
  email?: string;
  displayName?: string;
  photoUrl?: string;
}

export interface NativeGoogleAuthPlugin {
  signIn: (options: { webClientId: string }) => Promise<NativeGoogleAuthResult>;
  signOut?: () => Promise<void>;
}

export interface ParsedNativeGoogleAuthError {
  code: string;
  statusCode?: number;
  sha1?: string;
  pkg?: string;
  message: string;
}

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as { code?: unknown }).code ?? '').trim();
  }
  return '';
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message?: unknown }).message ?? '');
  }
  return String(err ?? '');
}

export function parseNativeGoogleAuthError(err: unknown): ParsedNativeGoogleAuthError {
  const rawCode = extractErrorCode(err);
  const rawMessage = extractErrorMessage(err);

  const statusMatch = /STATUS:(\d+)/.exec(rawMessage);
  const sha1Match = /SHA1:([A-F0-9:]+|UNKNOWN)/i.exec(rawMessage);
  const pkgMatch = /PKG:([^\s|]+)/.exec(rawMessage);

  const code = rawCode || statusMatch?.[1] || 'UNKNOWN';
  const statusCode = statusMatch ? Number.parseInt(statusMatch[1], 10) : Number.parseInt(code, 10);
  const sha1 = sha1Match?.[1];
  const pkg = pkgMatch?.[1] || 'com.kebdamaster.game';

  if (code === '12501' || code === '16' || statusCode === 12501 || statusCode === 16) {
    return {
      code,
      statusCode: Number.isFinite(statusCode) ? statusCode : undefined,
      sha1,
      pkg,
      message: 'تم إلغاء تسجيل الدخول.',
    };
  }

  if (code === '7' || statusCode === 7) {
    return {
      code,
      statusCode: 7,
      sha1,
      pkg,
      message: 'تعذر الاتصال بالإنترنت، يمكنك المتابعة كضيف أوفلاين.',
    };
  }

  if (code === '12502' || statusCode === 12502) {
    return {
      code,
      statusCode: 12502,
      sha1,
      pkg,
      message: 'عملية تسجيل الدخول قيد التنفيذ بالفعل، انتظر لحظة.',
    };
  }

  if (code === '10' || statusCode === 10) {
    const shaLine =
      sha1 && sha1 !== 'UNKNOWN'
        ? `\nSHA-1: ${sha1}`
        : '\nانسخ بصمة SHA-1 من ملخص Build Android APK في GitHub Actions.';
    return {
      code,
      statusCode: 10,
      sha1,
      pkg,
      message: `تعذر التحقق من تطبيق الأندرويد (${pkg}) في Firebase (كود 10). أضف تطبيق Android ببصمة SHA-1 في إعدادات مشروع Firebase:${shaLine}`,
    };
  }

  if (code === '12500' || statusCode === 12500) {
    return {
      code,
      statusCode: 12500,
      sha1,
      pkg,
      message:
        'فشل تسجيل الدخول من خدمات Google Play (كود 12500) — تأكد من تفعيل Support email في Firebase وتحديث Google Play Services على الهاتف.',
    };
  }

  if (code === 'NO_ID_TOKEN' || code === 'MISSING_CLIENT_ID') {
    return {
      code,
      sha1,
      pkg,
      message: `تعذر استلام رمز التحقق (ID Token) من Google (كود: ${code}).`,
    };
  }

  return {
    code,
    statusCode: Number.isFinite(statusCode) ? statusCode : undefined,
    sha1,
    pkg,
    message: `حدث خطأ أثناء تسجيل الدخول بحساب Google (كود: ${code}).`,
  };
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = extractErrorCode(err);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'تم إلغاء تسجيل الدخول.';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذر الاتصال بالإنترنت، يمكنك المتابعة كضيف أوفلاين.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'هذا النطاق غير مصرح به في إعدادات Firebase Authentication (auth/unauthorized-domain).';
  }
  if (code === 'auth/popup-blocked') {
    return 'المتصفح منع نافذة تسجيل الدخول — اسمح بالنوافذ المنبثقة وجرب مرة أخرى.';
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return 'هذه البيئة لا تدعم نافذة تسجيل دخول الويب مباشرة.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'هذا البريد الإلكتروني مسجل بطريقة دخول أخرى بالفعل.';
  }
  if (code === 'auth/invalid-credential') {
    return 'رمز التحقق من Google غير صالح أو منتهي الصلاحية، جرب مرة أخرى.';
  }
  if (code === 'auth/internal-error') {
    return 'حدث خطأ داخلي أثناء الاتصال بخدمة تسجيل الدخول (auth/internal-error).';
  }
  if (code) {
    return `حدث خطأ أثناء تسجيل الدخول بحساب Google (${code}).`;
  }
  return 'حدث خطأ أثناء تسجيل الدخول بحساب Google، جرب مرة أخرى.';
}

export interface GoogleSignInFlowDeps<TUser> {
  isOnline: boolean;
  isNative: boolean;
  webClientId: string;
  nativePlugin?: NativeGoogleAuthPlugin | null;
  signInWithNativeIdToken: (idToken: string) => Promise<TUser>;
  signInWithPopup: () => Promise<TUser>;
  signInWithRedirect: () => Promise<void>;
  onSuccess?: () => void;
}

export interface GoogleSignInFlowResult<TUser> {
  user: TUser | null;
  redirectStarted?: boolean;
  errorMessage?: string;
}

export async function executeGoogleSignInFlow<TUser>(
  deps: GoogleSignInFlowDeps<TUser>,
): Promise<GoogleSignInFlowResult<TUser>> {
  if (!deps.isOnline) {
    return {
      user: null,
      errorMessage: 'أنت الآن في وضع الأوفلاين — اتصل بالإنترنت لتسجيل الدخول بحساب Google.',
    };
  }

  if (deps.isNative && deps.nativePlugin && typeof deps.nativePlugin.signIn === 'function') {
    try {
      const nativeRes = await deps.nativePlugin.signIn({ webClientId: deps.webClientId });
      if (!nativeRes?.idToken) {
        return {
          user: null,
          errorMessage: 'تعذر استلام رمز التحقق (ID Token) من Google.',
        };
      }
      const user = await deps.signInWithNativeIdToken(nativeRes.idToken);
      deps.onSuccess?.();
      return { user };
    } catch (nativeErr) {
      const errCode = extractErrorCode(nativeErr);
      if (errCode.startsWith('auth/')) {
        return {
          user: null,
          errorMessage: formatFirebaseAuthError(nativeErr),
        };
      }
      return {
        user: null,
        errorMessage: parseNativeGoogleAuthError(nativeErr).message,
      };
    }
  }

  try {
    const user = await deps.signInWithPopup();
    deps.onSuccess?.();
    return { user };
  } catch (err) {
    const code = extractErrorCode(err);

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      (deps.isNative && code === 'auth/web-storage-unsupported')
    ) {
      try {
        await deps.signInWithRedirect();
        return { user: null, redirectStarted: true };
      } catch (redirErr) {
        return {
          user: null,
          errorMessage: formatFirebaseAuthError(redirErr),
        };
      }
    }

    return {
      user: null,
      errorMessage: formatFirebaseAuthError(err),
    };
  }
}
