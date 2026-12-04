export type AuthFlowMode =
  | 'login'
  | 'signup'
  | 'verify-email'
  | 'forgot'
  | 'forgot-sent'
  | 'update-password'
  | 'admin-setup'
  | 'admin-2fa';

export type MappedSupabaseAuthError = {
  code:
    | 'EMAIL_NOT_CONFIRMED'
    | 'INVALID_CREDENTIALS'
    | 'EMAIL_ALREADY_REGISTERED'
    | 'WEAK_PASSWORD'
    | 'RATE_LIMITED'
    | 'INVALID_EMAIL'
    | 'GENERIC';
  message: string;
  offerSignIn: boolean;
  offerResendConfirmation: boolean;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailAddress(email: string): boolean {
  const normalized = String(email || '').trim().toLowerCase();
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_RE.test(normalized);
}

export function validateSignUpInput(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone?: string;
  address?: string;
}): {
  valid: boolean;
  error: string;
  sanitized: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    address: string;
  };
} {
  const fullName = String(input.fullName || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const password = String(input.password || '');
  const confirmPassword = String(input.confirmPassword ?? '');
  const phone = String(input.phone || '').trim().slice(0, 30);
  const address = String(input.address || '').trim().slice(0, 300);

  if (fullName.length < 2 || fullName.length > 100) {
    return {
      valid: false,
      error: 'Please enter your full name (2–100 characters).',
      sanitized: { fullName, email, password, phone, address },
    };
  }
  if (!isValidEmailAddress(email)) {
    return {
      valid: false,
      error: 'Please enter a valid email address.',
      sanitized: { fullName, email, password, phone, address },
    };
  }
  if (password.length < 8 || password.length > 128) {
    return {
      valid: false,
      error: 'Password must be between 8 and 128 characters.',
      sanitized: { fullName, email, password, phone, address },
    };
  }
  if (password !== confirmPassword) {
    return {
      valid: false,
      error: 'Passwords do not match.',
      sanitized: { fullName, email, password, phone, address },
    };
  }

  return {
    valid: true,
    error: '',
    sanitized: { fullName, email, password, phone, address },
  };
}

export function validateSignInInput(input: {
  email: string;
  password: string;
}): { valid: boolean; error: string; email: string; password: string } {
  const email = String(input.email || '').trim().toLowerCase();
  const password = String(input.password || '');
  if (!isValidEmailAddress(email)) {
    return { valid: false, error: 'Please enter a valid email address.', email, password };
  }
  if (!password) {
    return { valid: false, error: 'Please enter your password.', email, password };
  }
  return { valid: true, error: '', email, password };
}

export function validatePasswordUpdateInput(input: {
  password: string;
  confirmPassword: string;
}): { valid: boolean; error: string } {
  const password = String(input.password || '');
  const confirmPassword = String(input.confirmPassword ?? '');
  if (password.length < 8 || password.length > 128) {
    return { valid: false, error: 'New password must be between 8 and 128 characters.' };
  }
  if (password !== confirmPassword) {
    return { valid: false, error: 'Passwords do not match.' };
  }
  return { valid: true, error: '' };
}

export function mapSupabaseAuthError(rawError: unknown): MappedSupabaseAuthError {
  const rawMessage =
    typeof rawError === 'string'
      ? rawError
      : rawError && typeof rawError === 'object' && 'message' in rawError
        ? String((rawError as { message?: unknown }).message || '')
        : '';
  const msg = rawMessage.trim();
  const lower = msg.toLowerCase();

  if (/email not confirmed|not confirmed/i.test(lower)) {
    return {
      code: 'EMAIL_NOT_CONFIRMED',
      message: 'Please confirm your email address using the link we sent to your inbox before signing in.',
      offerSignIn: false,
      offerResendConfirmation: true,
    };
  }
  if (/already registered|already exists|user already/i.test(lower)) {
    return {
      code: 'EMAIL_ALREADY_REGISTERED',
      message: 'This email address is already registered. Please sign in or reset your password.',
      offerSignIn: true,
      offerResendConfirmation: false,
    };
  }
  if (/invalid login credentials|invalid email or password/i.test(lower)) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password.',
      offerSignIn: false,
      offerResendConfirmation: false,
    };
  }
  if (/password.*at least|weak password|should be at least/i.test(lower)) {
    return {
      code: 'WEAK_PASSWORD',
      message: 'Password must be at least 8 characters long.',
      offerSignIn: false,
      offerResendConfirmation: false,
    };
  }
  if (/rate limit|too many requests|for security purposes/i.test(lower)) {
    return {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please wait a moment and try again.',
      offerSignIn: false,
      offerResendConfirmation: false,
    };
  }
  if (/unable to validate email|invalid email/i.test(lower)) {
    return {
      code: 'INVALID_EMAIL',
      message: 'Please enter a valid email address.',
      offerSignIn: false,
      offerResendConfirmation: false,
    };
  }

  return {
    code: 'GENERIC',
    message: msg || 'Authentication failed. Please check your details and try again.',
    offerSignIn: false,
    offerResendConfirmation: false,
  };
}

export function isObfuscatedExistingSupabaseUser(user: {
  identities?: unknown[] | null;
} | null | undefined): boolean {
  return Boolean(user && Array.isArray(user.identities) && user.identities.length === 0);
}

export function isLoopbackOrigin(origin: string): boolean {
  const value = String(origin || '').trim().toLowerCase();
  if (!value) return true;
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]'
    );
  } catch {
    return true;
  }
}

export function normalizeHttpOrigin(origin: string | undefined | null): string {
  const raw = String(origin || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function resolvePasswordResetRedirectUrl(input: {
  windowOrigin?: string;
  publicOriginFallback?: string;
  pathname?: string;
}): string | undefined {
  const path = String(input.pathname || '/reset-password').startsWith('/')
    ? String(input.pathname || '/reset-password')
    : `/${String(input.pathname || 'reset-password')}`;
  const winOrigin = normalizeHttpOrigin(input.windowOrigin);
  const pubOrigin = normalizeHttpOrigin(input.publicOriginFallback);

  if (winOrigin && !isLoopbackOrigin(winOrigin)) {
    return `${winOrigin}${path}`;
  }
  if (pubOrigin && !isLoopbackOrigin(pubOrigin)) {
    return `${pubOrigin}${path}`;
  }
  if (winOrigin) {
    return `${winOrigin}${path}`;
  }
  if (pubOrigin) {
    return `${pubOrigin}${path}`;
  }
  return undefined;
}

export type ParsedAuthCallback = {
  accessToken: string;
  refreshToken: string;
  type: string;
  code: string;
  tokenHash: string;
  recoveryToken: string;
  email: string;
  errorDescription: string;
  isRecovery: boolean;
  hasSessionPayload: boolean;
};

export function parseAuthUrlCallback(
  search: string,
  hash: string
): ParsedAuthCallback {
  const cleanSearch = String(search || '').replace(/^\?/, '');
  const cleanHash = String(hash || '').replace(/^#/, '');
  const searchParams = new URLSearchParams(cleanSearch);
  const hashParams = new URLSearchParams(cleanHash);

  const accessToken = (hashParams.get('access_token') || '').trim();
  const refreshToken = (hashParams.get('refresh_token') || '').trim();
  const type = (hashParams.get('type') || searchParams.get('type') || '').trim().toLowerCase();
  const code = (searchParams.get('code') || '').trim();
  const tokenHash = (searchParams.get('token_hash') || hashParams.get('token_hash') || '').trim();
  const recoveryToken = (searchParams.get('recoveryToken') || searchParams.get('recovery_token') || '').trim();
  const email = (searchParams.get('email') || '').trim().toLowerCase();
  const errorDescription = (
    hashParams.get('error_description') ||
    searchParams.get('error_description') ||
    hashParams.get('error') ||
    searchParams.get('error') ||
    ''
  ).trim();

  return {
    accessToken,
    refreshToken,
    type,
    code,
    tokenHash,
    recoveryToken,
    email,
    errorDescription,
    isRecovery: type === 'recovery' || Boolean(recoveryToken),
    hasSessionPayload: Boolean(accessToken),
  };
}

export function shouldAttemptBackendLoginFallback(
  mappedCode: MappedSupabaseAuthError['code']
): boolean {
  return (
    mappedCode === 'INVALID_CREDENTIALS' ||
    mappedCode === 'EMAIL_NOT_CONFIRMED' ||
    mappedCode === 'RATE_LIMITED'
  );
}

export function classifyBackendLoginError(err: {
  message?: string;
  response?: { status?: number; data?: { code?: string; error?: string; message?: string } };
}): {
  code: 'ADMIN_SETUP_REQUIRED' | 'INVALID_CREDENTIALS' | 'SERVER_ERROR';
  message: string;
} {
  const code = err?.response?.data?.code;
  const status = err?.response?.status;
  const serverMessage =
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    '';

  if (code === 'ADMIN_SETUP_REQUIRED') {
    return {
      code: 'ADMIN_SETUP_REQUIRED',
      message: serverMessage || 'Please confirm your password to complete owner setup.',
    };
  }
  if (status === 401) {
    return {
      code: 'INVALID_CREDENTIALS',
      message: serverMessage || 'Invalid email or password.',
    };
  }
  return {
    code: 'SERVER_ERROR',
    message:
      serverMessage ||
      'Unable to reach the authentication service right now. Please try again in a moment.',
  };
}

export type MappedFirebaseGoogleError = {
  code:
    | 'POPUP_CLOSED'
    | 'POPUP_CANCELLED'
    | 'POPUP_BLOCKED'
    | 'UNAUTHORIZED_DOMAIN'
    | 'DIFFERENT_CREDENTIAL'
    | 'NETWORK_ERROR'
    | 'USER_DISABLED'
    | 'PROVIDER_DISABLED'
    | 'GENERIC';
  message: string;
  isCancellation: boolean;
};

export function sanitizeGooglePictureUrl(rawUrl: unknown): string | undefined {
  const value = String(rawUrl || '').trim();
  if (!value || value.length > 1000) return undefined;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function mapFirebaseGoogleAuthError(
  rawError: unknown,
  currentHostname?: string
): MappedFirebaseGoogleError {
  const errObj = rawError && typeof rawError === 'object' ? (rawError as { code?: unknown; message?: unknown }) : {};
  const errCode = String(errObj.code || '').trim().toLowerCase();
  const rawMessage =
    typeof rawError === 'string'
      ? rawError
      : String(errObj.message || '').trim();
  const combined = `${errCode} ${rawMessage}`.toLowerCase();
  const host = String(currentHostname || '').trim();

  if (errCode === 'auth/popup-closed-by-user' || combined.includes('popup-closed-by-user')) {
    return {
      code: 'POPUP_CLOSED',
      message: 'Google sign-in was cancelled. Click "Continue with Google" to try again.',
      isCancellation: true,
    };
  }
  if (errCode === 'auth/cancelled-popup-request' || combined.includes('cancelled-popup-request')) {
    return {
      code: 'POPUP_CANCELLED',
      message: 'A Google sign-in window is already open. Please finish signing in or try again.',
      isCancellation: true,
    };
  }
  if (errCode === 'auth/popup-blocked' || combined.includes('popup-blocked')) {
    return {
      code: 'POPUP_BLOCKED',
      message: 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.',
      isCancellation: false,
    };
  }
  if (errCode === 'auth/unauthorized-domain' || combined.includes('unauthorized-domain')) {
    return {
      code: 'UNAUTHORIZED_DOMAIN',
      message: host
        ? `Google sign-in is not yet authorized for ${host}. Add "${host}" in Firebase Authentication > Settings > Authorized domains.`
        : 'This domain is not yet authorized for Google sign-in. Add it in Firebase Authentication > Settings > Authorized domains.',
      isCancellation: false,
    };
  }
  if (
    errCode === 'auth/account-exists-with-different-credential' ||
    combined.includes('account-exists-with-different-credential')
  ) {
    return {
      code: 'DIFFERENT_CREDENTIAL',
      message: 'An account with this email already exists with another sign-in method. Please sign in with your email and password.',
      isCancellation: false,
    };
  }
  if (errCode === 'auth/network-request-failed' || combined.includes('network-request-failed')) {
    return {
      code: 'NETWORK_ERROR',
      message: 'Network error connecting to Google. Check your connection and try again.',
      isCancellation: false,
    };
  }
  if (errCode === 'auth/user-disabled' || combined.includes('user-disabled')) {
    return {
      code: 'USER_DISABLED',
      message: 'This Google account has been disabled.',
      isCancellation: false,
    };
  }
  if (errCode === 'auth/operation-not-allowed' || combined.includes('operation-not-allowed')) {
    return {
      code: 'PROVIDER_DISABLED',
      message: 'Google sign-in is not enabled yet. Enable Google under Firebase Authentication > Sign-in method.',
      isCancellation: false,
    };
  }

  return {
    code: 'GENERIC',
    message: rawMessage || 'Google sign-in could not be completed. Please try again.',
    isCancellation: false,
  };
}

