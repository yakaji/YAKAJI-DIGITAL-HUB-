import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { firebaseAuth, googleAuthProvider } from './firebase';
import { supabase, supabasePublicConfig } from './supabase';
import {
  classifyBackendLoginError,
  isLoopbackOrigin,
  isObfuscatedExistingSupabaseUser,
  isValidEmailAddress,
  mapFirebaseGoogleAuthError,
  mapSupabaseAuthError,
  normalizeHttpOrigin,
  resolvePasswordResetRedirectUrl,
  sanitizeGooglePictureUrl,
  shouldAttemptBackendLoginFallback,
  validatePasswordUpdateInput,
  validateSignInInput,
  validateSignUpInput,
  type MappedSupabaseAuthError,
} from '../utils/supabaseAuth';
import type {
  AdminAccountRecord,
  AdminActivityLogRecord,
  AdminInvitationRecord,
  AdminLoginEventRecord,
  AdminNotificationEventType,
  AdminPermissionMatrix,
  AdminRoleRecord,
  CategoryPermissions,
  PermissionCategory,
  ResolvedAdminContext,
} from '../utils/multiAdmin';

export type TwoFactorChallenge = {
  challengeId: string;
  method: 'totp' | 'email_otp';
  email: string;
  message?: string;
};

export type AuthUser = {
  userId: string;
  email?: string;
  name?: string;
  picture?: string;
  role?: string;
  isAdmin?: boolean;
  isPrimaryOwner?: boolean;
  adminId?: string;
  adminRoleId?: string;
  adminRoleName?: string;
  sessionVersion?: number;
  adminProfile?: ResolvedAdminContext;
  supabaseAuthId?: string;
  redirectTo?: string;
};

type AuthResponse = {
  user: AuthUser | null;
  token?: string;
  redirectTo?: string;
  message?: string;
  isNewAccount?: boolean;
  adminProfile?: ResolvedAdminContext;
  requiresTwoFactor?: boolean;
  challengeId?: string;
  method?: 'totp' | 'email_otp';
  email?: string;
};

export type SupabaseSignUpOutcome =
  | { status: 'signed_in'; user: AuthUser }
  | { status: 'confirmation_required'; email: string; message: string };

export class SupabaseAuthActionError extends Error {
  code:
    | MappedSupabaseAuthError['code']
    | 'ADMIN_SETUP_REQUIRED'
    | 'TWO_FACTOR_REQUIRED'
    | 'VALIDATION_ERROR';
  offerSignIn: boolean;
  offerResendConfirmation: boolean;
  twoFactorChallenge?: TwoFactorChallenge;

  constructor(
    message: string,
    opts?: {
      code?: SupabaseAuthActionError['code'];
      offerSignIn?: boolean;
      offerResendConfirmation?: boolean;
      twoFactorChallenge?: TwoFactorChallenge;
    }
  ) {
    super(message);
    this.name = 'SupabaseAuthActionError';
    this.code = opts?.code || 'GENERIC';
    this.offerSignIn = Boolean(opts?.offerSignIn);
    this.offerResendConfirmation = Boolean(opts?.offerResendConfirmation);
    this.twoFactorChallenge = opts?.twoFactorChallenge;
  }
}

let inMemoryToken: string | null = null;

// Remove any legacy unsigned localStorage user entry from earlier versions
if (typeof window !== 'undefined') {
  try {
    localStorage.removeItem('yakaji-auth-user');
  } catch {
    // ignore storage access issues
  }
}

function setSessionState(user: AuthUser | null, token?: string | null) {
  if (token !== undefined) {
    inMemoryToken = token;
  } else if (!user) {
    inMemoryToken = null;
  }
}

async function request<T = any>(
  method: string,
  url: string,
  body?: unknown,
  retried = false
): Promise<{ data: T }> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'yakaji-web',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (inMemoryToken) headers['Authorization'] = `Bearer ${inMemoryToken}`;

  const res = await fetch(url, {
    method,
    headers,
    credentials: 'same-origin',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !retried && !url.startsWith('/api/auth/') && supabase) {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (accessToken) {
        await exchangeSupabaseSession(accessToken, {
          refreshToken: sessionData.session?.refresh_token,
        });
        return request<T>(method, url, body, true);
      }
    } catch {
      // fall through to original 401 response
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const text = await res.text();
  let data: any = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      if (res.ok && contentType.includes('text/html')) {
        throw new Error('Server returned an unexpected HTML response for ' + url);
      }
      data = { message: text };
    }
  }

  if (!res.ok) {
    const message = data?.error || data?.message || `Request failed (${res.status})`;
    const err = new Error(message) as Error & {
      response?: { status: number; data: any };
    };
    err.response = { status: res.status, data };
    throw err;
  }

  return { data: data as T };
}

export async function exchangeSupabaseSession(
  accessToken: string,
  profileHints?: { refreshToken?: string; fullName?: string; phone?: string; address?: string }
): Promise<AuthUser> {
  const cleanToken = String(accessToken || '').trim();
  if (!cleanToken) {
    throw new SupabaseAuthActionError('Authentication did not return a valid Supabase token.');
  }
  const res = await request<AuthResponse>('POST', '/api/auth/supabase-session', {
    accessToken: cleanToken,
    ...(profileHints?.refreshToken ? { refreshToken: profileHints.refreshToken } : {}),
    ...(profileHints?.fullName ? { fullName: profileHints.fullName } : {}),
    ...(profileHints?.phone ? { phone: profileHints.phone } : {}),
    ...(profileHints?.address ? { address: profileHints.address } : {}),
  });
  const loggedIn = res.data?.user;
  if (!loggedIn?.userId) {
    throw new SupabaseAuthActionError('Authentication did not return a marketplace session.');
  }
  const nextUser: AuthUser = {
    ...loggedIn,
    ...(res.data?.adminProfile ? { adminProfile: res.data.adminProfile } : {}),
    ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
  };
  setSessionState(nextUser, res.data?.token || null);
  return nextUser;
}

export async function signInWithGooglePopup(): Promise<{
  user: AuthUser;
  isNewAccount: boolean;
  message?: string;
}> {
  try {
    const credential = await signInWithPopup(firebaseAuth, googleAuthProvider);
    const idToken = await credential.user.getIdToken();
    const res = await request<AuthResponse>('POST', '/api/auth/firebase-session', {
      idToken,
      ...(credential.user.displayName ? { fullName: credential.user.displayName } : {}),
      ...(sanitizeGooglePictureUrl(credential.user.photoURL)
        ? { picture: sanitizeGooglePictureUrl(credential.user.photoURL) }
        : {}),
    });

    if (res.data?.requiresTwoFactor && res.data?.challengeId) {
      const challenge: TwoFactorChallenge = {
        challengeId: String(res.data.challengeId),
        method: res.data.method === 'totp' ? 'totp' : 'email_otp',
        email: String(res.data.email || credential.user.email || ''),
        message: res.data.message,
      };
      throw new SupabaseAuthActionError(
        res.data?.message || 'Enter your 6-digit security verification code.',
        {
          code: 'TWO_FACTOR_REQUIRED',
          twoFactorChallenge: challenge,
        }
      );
    }

    const loggedIn = res.data?.user;
    if (!loggedIn?.userId) {
      throw new SupabaseAuthActionError('Google sign-in did not return a valid marketplace session.');
    }

    const nextUser: AuthUser = {
      ...loggedIn,
      ...(res.data?.adminProfile ? { adminProfile: res.data.adminProfile } : {}),
      ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
    };
    setSessionState(nextUser, res.data?.token || null);
    return {
      user: nextUser,
      isNewAccount: Boolean(res.data?.isNewAccount),
      message: res.data?.message,
    };
  } catch (err: any) {
    if (err instanceof SupabaseAuthActionError) {
      throw err;
    }
    if (err?.response?.status) {
      const serverMsg = err?.response?.data?.error || err?.response?.data?.message || err?.message;
      throw new SupabaseAuthActionError(serverMsg || 'Could not complete Google sign-in.');
    }
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
    const mapped = mapFirebaseGoogleAuthError(err, hostname);
    throw new SupabaseAuthActionError(mapped.message);
  }
}

export async function signUpWithSupabaseEmail(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone?: string;
  address?: string;
}): Promise<SupabaseSignUpOutcome> {
  const checked = validateSignUpInput(input);
  if (!checked.valid) {
    throw new SupabaseAuthActionError(checked.error, { code: 'VALIDATION_ERROR' });
  }
  const { fullName, email, password, phone, address } = checked.sanitized;

  if (!supabase) {
    const res = await request<AuthResponse>('POST', '/api/auth/register', {
      fullName,
      email,
      phone,
      address,
      password,
    });
    const loggedIn = res.data?.user;
    if (!loggedIn?.userId) {
      throw new SupabaseAuthActionError('Could not complete account registration.');
    }
    const nextUser: AuthUser = {
      ...loggedIn,
      ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
    };
    setSessionState(nextUser, res.data?.token || null);
    return { status: 'signed_in', user: nextUser };
  }

  const emailRedirectTo = await resolveClientRedirectUrl('/login');

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
      data: {
        full_name: fullName,
        ...(phone ? { phone } : {}),
        ...(address ? { address } : {}),
      },
    },
  });

  if (error) {
    const mapped = mapSupabaseAuthError(error);
    throw new SupabaseAuthActionError(mapped.message, mapped);
  }

  if (isObfuscatedExistingSupabaseUser(data.user)) {
    throw new SupabaseAuthActionError(
      'This email address is already registered. Please sign in or reset your password.',
      { code: 'EMAIL_ALREADY_REGISTERED', offerSignIn: true }
    );
  }

  if (data.session?.access_token) {
    const user = await exchangeSupabaseSession(data.session.access_token, {
      refreshToken: data.session.refresh_token,
      fullName,
      phone,
      address,
    });
    return { status: 'signed_in', user };
  }

  return {
    status: 'confirmation_required',
    email,
    message: `We sent a confirmation link to ${email}. Open the link in your inbox, then sign in.`,
  };
}

export async function signInWithSupabaseEmail(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const checked = validateSignInInput(input);
  if (!checked.valid) {
    throw new SupabaseAuthActionError(checked.error, { code: 'VALIDATION_ERROR' });
  }
  const { email, password } = checked;

  let supabaseError: MappedSupabaseAuthError | null = null;
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error && data.session?.access_token) {
      return exchangeSupabaseSession(data.session.access_token, {
        refreshToken: data.session.refresh_token,
      });
    }

    if (error) {
      supabaseError = mapSupabaseAuthError(error);
      if (!shouldAttemptBackendLoginFallback(supabaseError.code)) {
        throw new SupabaseAuthActionError(supabaseError.message, supabaseError);
      }
    }
  }

  // Fallback to server-side / admin credential verification
  try {
    const res = await request<AuthResponse>('POST', '/api/auth/login', { email, password });
    if (res.data?.requiresTwoFactor && res.data?.challengeId) {
      const challenge: TwoFactorChallenge = {
        challengeId: String(res.data.challengeId),
        method: res.data.method === 'totp' ? 'totp' : 'email_otp',
        email: String(res.data.email || email),
        message: res.data.message,
      };
      throw new SupabaseAuthActionError(
        res.data?.message || 'Enter your 6-digit security verification code.',
        {
          code: 'TWO_FACTOR_REQUIRED',
          twoFactorChallenge: challenge,
        }
      );
    }
    const loggedIn = res.data?.user;
    if (!loggedIn?.userId) {
      throw new SupabaseAuthActionError('Invalid email or password.', {
        code: 'INVALID_CREDENTIALS',
      });
    }
    const nextUser: AuthUser = {
      ...loggedIn,
      ...(res.data?.adminProfile ? { adminProfile: res.data.adminProfile } : {}),
      ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
    };
    setSessionState(nextUser, res.data?.token || null);
    return nextUser;
  } catch (err: any) {
    if (err instanceof SupabaseAuthActionError && err.code === 'TWO_FACTOR_REQUIRED') {
      throw err;
    }
    const classified = classifyBackendLoginError(err);
    if (classified.code === 'ADMIN_SETUP_REQUIRED') {
      throw new SupabaseAuthActionError(classified.message, {
        code: 'ADMIN_SETUP_REQUIRED',
      });
    }
    if (classified.code === 'INVALID_CREDENTIALS') {
      if (supabaseError && supabaseError.code === 'EMAIL_NOT_CONFIRMED') {
        throw new SupabaseAuthActionError(supabaseError.message, supabaseError);
      }
      throw new SupabaseAuthActionError(classified.message, {
        code: 'INVALID_CREDENTIALS',
      });
    }
    throw new SupabaseAuthActionError(classified.message, {
      code: 'GENERIC',
    });
  }
}

export async function verifyAdminTwoFactor(input: {
  challengeId: string;
  code: string;
}): Promise<AuthUser> {
  const challengeId = String(input.challengeId || '').trim();
  const code = String(input.code || '').trim();
  if (!challengeId || !/^\d{6}$/.test(code)) {
    throw new SupabaseAuthActionError('Enter the 6-digit verification code.', {
      code: 'VALIDATION_ERROR',
    });
  }
  const res = await request<AuthResponse>('POST', '/api/auth/2fa/verify', {
    challengeId,
    code,
  });
  const loggedIn = res.data?.user;
  if (!loggedIn?.userId) {
    throw new SupabaseAuthActionError('Two-factor verification failed.');
  }
  const nextUser: AuthUser = {
    ...loggedIn,
    ...(res.data?.adminProfile ? { adminProfile: res.data.adminProfile } : {}),
    ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
  };
  setSessionState(nextUser, res.data?.token || null);
  return nextUser;
}

export async function completeAdminSetup(input: {
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<AuthUser> {
  const email = String(input.email || '').trim().toLowerCase();
  const password = String(input.password || '');
  const confirmPassword = String(input.confirmPassword ?? '');
  if (!isValidEmailAddress(email)) {
    throw new SupabaseAuthActionError('Please enter a valid email address.', {
      code: 'VALIDATION_ERROR',
    });
  }
  if (password.length < 8 || password.length > 128) {
    throw new SupabaseAuthActionError('Password must be between 8 and 128 characters.', {
      code: 'VALIDATION_ERROR',
    });
  }
  if (password !== confirmPassword) {
    throw new SupabaseAuthActionError('Passwords do not match.', {
      code: 'VALIDATION_ERROR',
    });
  }

  const res = await request<AuthResponse>('POST', '/api/auth/admin-setup', {
    email,
    password,
    confirmPassword,
  });
  const loggedIn = res.data?.user;
  if (!loggedIn?.userId) {
    throw new SupabaseAuthActionError('Account setup failed.');
  }
  const nextUser: AuthUser = {
    ...loggedIn,
    ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
  };
  setSessionState(nextUser, res.data?.token || null);
  return nextUser;
}

async function fetchPublicOriginFallback(): Promise<string> {
  try {
    const res = await request<{ origin?: string }>('GET', '/api/auth/public-origin');
    const origin = normalizeHttpOrigin(res.data?.origin);
    return origin && !isLoopbackOrigin(origin) ? origin : '';
  } catch {
    return '';
  }
}

async function resolveClientRedirectUrl(pathname: '/login' | '/reset-password'): Promise<string | undefined> {
  const windowOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  let publicOriginFallback = '';
  if (!windowOrigin || isLoopbackOrigin(windowOrigin)) {
    publicOriginFallback = await fetchPublicOriginFallback();
  }
  return resolvePasswordResetRedirectUrl({
    windowOrigin,
    publicOriginFallback,
    pathname,
  });
}

export async function resendSupabaseConfirmation(email: string): Promise<{ message: string }> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!isValidEmailAddress(normalized)) {
    throw new SupabaseAuthActionError('Please enter a valid email address.', {
      code: 'VALIDATION_ERROR',
    });
  }
  if (!supabase) {
    throw new SupabaseAuthActionError('Supabase Auth is not configured.');
  }
  const emailRedirectTo = await resolveClientRedirectUrl('/login');
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: normalized,
    options: emailRedirectTo ? { emailRedirectTo } : undefined,
  });
  if (error) {
    const mapped = mapSupabaseAuthError(error);
    throw new SupabaseAuthActionError(mapped.message, mapped);
  }
  return {
    message: `A fresh confirmation email has been sent to ${normalized}. Please check your inbox and spam folder.`,
  };
}

export async function sendSupabasePasswordReset(email: string): Promise<{
  message: string;
  delivery: 'app_email' | 'supabase' | 'none';
  canEnterCode: boolean;
}> {
  const normalized = String(email || '').trim().toLowerCase();
  if (!isValidEmailAddress(normalized)) {
    throw new SupabaseAuthActionError('Please enter a valid email address.', {
      code: 'VALIDATION_ERROR',
    });
  }

  const redirectTo = await resolveClientRedirectUrl('/reset-password');
  const redirectOrigin = redirectTo ? normalizeHttpOrigin(redirectTo) : undefined;

  let backendRes: { sent?: boolean; emailed?: boolean; message?: string } | null = null;
  try {
    const res = await request<{ sent?: boolean; emailed?: boolean; message?: string }>(
      'POST',
      '/api/auth/forgot-password',
      {
        email: normalized,
        ...(redirectOrigin ? { redirectOrigin } : {}),
      }
    );
    backendRes = res.data || null;
  } catch {
    backendRes = null;
  }

  if (backendRes?.emailed) {
    return {
      message:
        backendRes.message ||
        `A password reset link and 6-digit verification code were sent to ${normalized}.`,
      delivery: 'app_email',
      canEnterCode: true,
    };
  }

  if (!supabase) {
    return {
      message:
        backendRes?.message ||
        'If an account exists for that email, a password reset link has been prepared.',
      delivery: 'none',
      canEnterCode: true,
    };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(
    normalized,
    redirectTo ? { redirectTo } : undefined
  );
  if (error) {
    const mapped = mapSupabaseAuthError(error);
    throw new SupabaseAuthActionError(mapped.message, mapped);
  }
  return {
    message: `If an account exists for ${normalized}, we sent a password reset link. Open the link in your email to choose a new password.`,
    delivery: 'supabase',
    canEnterCode: false,
  };
}

export async function verifyPasswordResetToken(token: string): Promise<{ valid: boolean; email: string }> {
  const clean = String(token || '').trim();
  if (!clean) {
    throw new SupabaseAuthActionError('Invalid or missing password reset link.');
  }
  const res = await request<{ valid?: boolean; email?: string }>(
    'GET',
    `/api/auth/reset-token/verify?token=${encodeURIComponent(clean)}`
  );
  return {
    valid: Boolean(res.data?.valid),
    email: String(res.data?.email || ''),
  };
}

export async function updateSupabasePassword(input: {
  password: string;
  confirmPassword: string;
  accessToken?: string;
  refreshToken?: string;
  recoveryToken?: string;
  email?: string;
  code?: string;
}): Promise<AuthUser | null> {
  const checked = validatePasswordUpdateInput({
    password: input.password,
    confirmPassword: input.confirmPassword,
  });
  if (!checked.valid) {
    throw new SupabaseAuthActionError(checked.error, { code: 'VALIDATION_ERROR' });
  }

  if (input.recoveryToken || (input.email && input.code)) {
    const res = await request<AuthResponse & { requiresLoginWith2FA?: boolean }>(
      'POST',
      '/api/auth/reset-password',
      {
        ...(input.recoveryToken ? { recoveryToken: input.recoveryToken } : {}),
        ...(input.email ? { email: input.email } : {}),
        ...(input.code ? { code: input.code } : {}),
        newPassword: input.password,
        confirmPassword: input.confirmPassword,
      }
    );
    if (res.data?.requiresLoginWith2FA || !res.data?.user?.userId) {
      return null;
    }
    const nextUser: AuthUser = {
      ...res.data.user,
      ...(res.data?.adminProfile ? { adminProfile: res.data.adminProfile } : {}),
      ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
    };
    setSessionState(nextUser, res.data?.token || null);
    return nextUser;
  }

  if (!supabase) {
    throw new SupabaseAuthActionError('Supabase Auth is not configured.');
  }

  let activeToken = input.accessToken || '';
  let activeRefresh = input.refreshToken || '';
  let updatedViaRestFallback = false;

  if (input.accessToken && input.refreshToken) {
    const { error: sessionErr } = await supabase.auth.setSession({
      access_token: input.accessToken,
      refresh_token: input.refreshToken,
    });
    if (sessionErr) {
      throw new SupabaseAuthActionError(
        'This password reset link has expired or is invalid. Please request a new reset email.'
      );
    }
  } else if (input.accessToken) {
    const { error: sessionErr } = await supabase.auth.setSession({
      access_token: input.accessToken,
      refresh_token: input.accessToken,
    });
    if (sessionErr) {
      // Fallback to direct Supabase Auth REST password update using verified recovery access token
      const apiKey = supabasePublicConfig.publishableKey;
      const res = await fetch(`${supabasePublicConfig.url}/auth/v1/user`, {
        method: 'PUT',
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${input.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: input.password }),
      });
      if (!res.ok) {
        const errPayload = (await res.json().catch(() => ({}))) as { msg?: string; message?: string };
        throw new SupabaseAuthActionError(
          errPayload.msg ||
            errPayload.message ||
            'This password reset link has expired or is invalid. Please request a new reset email.'
        );
      }
      updatedViaRestFallback = true;
    }
  }

  if (!updatedViaRestFallback) {
    const { data, error } = await supabase.auth.updateUser({ password: input.password });
    if (error) {
      const mapped = mapSupabaseAuthError(error);
      throw new SupabaseAuthActionError(mapped.message, mapped);
    }
    const { data: sessionData } = await supabase.auth.getSession();
    activeToken = sessionData.session?.access_token || activeToken;
    activeRefresh = sessionData.session?.refresh_token || activeRefresh;
    if (!data.user && !activeToken) {
      return null;
    }
  }

  if (activeToken) {
    try {
      await request('POST', '/api/auth/supabase-password-sync', {
        accessToken: activeToken,
        newPassword: input.password,
      });
    } catch {
      // Non-fatal: Supabase Auth already holds the new password
    }
    return exchangeSupabaseSession(activeToken, {
      ...(activeRefresh ? { refreshToken: activeRefresh } : {}),
    });
  }
  return null;
}

type ModalMode = 'login' | 'register' | 'verify-email' | 'forgot' | 'admin-setup' | 'admin-2fa';

function openSignInModal(opts?: { initialMode?: 'login' | 'register' }): Promise<AuthUser> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById('yakaji-local-auth-modal');
    if (existing) existing.remove();

    let mode: ModalMode = opts?.initialMode === 'register' ? 'register' : 'login';
    let accountSetupEmail = '';
    let pendingVerifyEmail = '';
    let offerResendEmail = '';
    let activeChallenge: TwoFactorChallenge | null = null;
    let busy = false;

    const overlay = document.createElement('div');
    overlay.id = 'yakaji-local-auth-modal';
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(11,33,25,0.72);backdrop-filter:blur(5px);font-family:"DM Sans",Arial,sans-serif;overflow-y:auto;';

    const card = document.createElement('div');
    card.style.cssText =
      'width:min(460px,100%);background:#fff;border-radius:16px;padding:24px;box-shadow:0 24px 64px rgba(0,23,15,0.35);border:1px solid #e3ece6;color:#17251f;margin:auto;';

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;">
        <div>
          <div style="font-size:10px;font-weight:800;letter-spacing:.12em;color:#087b50;">YAKAJI DIGITAL HUB</div>
          <h2 id="yakaji-auth-title" style="margin:4px 0 6px;font-size:21px;font-weight:800;color:#183b2b;">Sign in to your account</h2>
          <p id="yakaji-auth-subtitle" style="margin:0;font-size:12px;color:#718078;line-height:1.5;">Access your saved profile, wallet, and marketplace orders.</p>
        </div>
        <button type="button" id="yakaji-auth-close" aria-label="Close sign in" style="border:1px solid #e5ebe6;background:#fff;border-radius:9px;width:36px;height:36px;cursor:pointer;font-size:16px;color:#506258;flex-shrink:0;">✕</button>
      </div>

      <div id="yakaji-auth-tabs" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;background:#f3f7f4;border-radius:10px;margin-bottom:14px;">
        <button type="button" id="yakaji-tab-login" style="min-height:38px;border:0;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">Sign In</button>
        <button type="button" id="yakaji-tab-register" style="min-height:38px;border:0;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;">Create Account</button>
      </div>

      <div id="yakaji-auth-error" hidden style="margin-bottom:12px;padding:10px 12px;border-radius:9px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:12px;font-weight:600;line-height:1.45;">
        <div id="yakaji-auth-error-text"></div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
          <button type="button" id="yakaji-err-go-login" hidden style="min-height:36px;padding:6px 12px;border:1px solid #087b50;border-radius:8px;background:#087b50;color:#fff;font-size:12px;font-weight:700;cursor:pointer;">Go to Sign In &rarr;</button>
          <button type="button" id="yakaji-err-resend" hidden style="min-height:36px;padding:6px 12px;border:1px solid #066341;border-radius:8px;background:#fff;color:#066341;font-size:12px;font-weight:700;cursor:pointer;">Resend confirmation email</button>
        </div>
      </div>
      <div id="yakaji-auth-info" hidden style="margin-bottom:12px;padding:10px 12px;border-radius:9px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:12px;line-height:1.45;"></div>

      <div id="yakaji-verify-panel" hidden style="display:none;gap:12px;padding:14px;border:1px solid #bfe3cd;border-radius:12px;background:#f4fbf7;margin-bottom:8px;">
        <div style="font-size:13px;font-weight:700;color:#065f46;">Confirm your email address</div>
        <p id="yakaji-verify-text" style="margin:0;font-size:12px;color:#274437;line-height:1.55;"></p>
        <div style="display:grid;gap:8px;">
          <button type="button" id="yakaji-verify-resend" style="min-height:42px;border:1px solid #066341;border-radius:9px;background:#fff;color:#066341;font-size:13px;font-weight:700;cursor:pointer;">Resend confirmation email</button>
          <button type="button" id="yakaji-verify-login" style="min-height:42px;border:0;border-radius:9px;background:#066341;color:#fff;font-size:13px;font-weight:700;cursor:pointer;">I confirmed my email — Sign In</button>
        </div>
      </div>

      <div id="yakaji-google-wrap" style="display:grid;gap:10px;margin-bottom:12px;">
        <button type="button" id="yakaji-google-btn" style="min-height:44px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:10px;border:1px solid #d5e2da;border-radius:10px;background:#fff;color:#17251f;font-size:13px;font-weight:700;cursor:pointer;">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
            <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
          </svg>
          <span id="yakaji-google-label">Continue with Google</span>
        </button>
        <div style="display:flex;align-items:center;gap:10px;color:#718078;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;">
          <span style="flex:1;height:1px;background:#e4ece7;"></span>
          <span>or continue with email</span>
          <span style="flex:1;height:1px;background:#e4ece7;"></span>
        </div>
      </div>

      <form id="yakaji-auth-form" style="display:grid;gap:11px;">
        <label id="yakaji-field-name" style="display:none;gap:5px;font-size:11px;font-weight:700;color:#405348;">
          Full name *
          <input id="yakaji-auth-name" type="text" autocomplete="name" placeholder="e.g. Amina Bello" style="min-height:42px;padding:9px 11px;border:1px solid #dfe8e0;border-radius:8px;font-size:13px;width:100%;box-sizing:border-box;" />
        </label>

        <label style="display:grid;gap:5px;font-size:11px;font-weight:700;color:#405348;">
          Email address *
          <input id="yakaji-auth-email" type="email" autocomplete="email" required placeholder="name@example.com" style="min-height:42px;padding:9px 11px;border:1px solid #dfe8e0;border-radius:8px;font-size:13px;width:100%;box-sizing:border-box;" />
        </label>

        <div id="yakaji-field-phone-wrap" style="display:none;grid-template-columns:1fr 1fr;gap:10px;">
          <label style="display:grid;gap:5px;font-size:11px;font-weight:700;color:#405348;">
            Phone number
            <input id="yakaji-auth-phone" type="tel" autocomplete="tel" placeholder="+234 800 000 0000" style="min-height:42px;padding:9px 11px;border:1px solid #dfe8e0;border-radius:8px;font-size:13px;width:100%;box-sizing:border-box;" />
          </label>
          <label style="display:grid;gap:5px;font-size:11px;font-weight:700;color:#405348;">
            Delivery address
            <input id="yakaji-auth-address" type="text" autocomplete="street-address" placeholder="Street & city" style="min-height:42px;padding:9px 11px;border:1px solid #dfe8e0;border-radius:8px;font-size:13px;width:100%;box-sizing:border-box;" />
          </label>
        </div>

        <label id="yakaji-field-password" style="display:grid;gap:5px;font-size:11px;font-weight:700;color:#405348;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span id="yakaji-password-label">Password *</span>
            <button type="button" id="yakaji-btn-forgot" style="border:0;background:transparent;color:#087b50;font-size:11px;font-weight:700;cursor:pointer;padding:0;text-decoration:underline;">Forgot password?</button>
          </div>
          <div style="position:relative;display:flex;align-items:center;">
            <input id="yakaji-auth-password" type="password" autocomplete="current-password" required placeholder="Enter your password" style="min-height:42px;padding:9px 60px 9px 11px;border:1px solid #dfe8e0;border-radius:8px;font-size:13px;width:100%;box-sizing:border-box;" />
            <button type="button" id="yakaji-toggle-pw" style="position:absolute;right:8px;border:0;background:transparent;color:#4d6156;font-size:11px;font-weight:700;cursor:pointer;padding:4px 6px;">Show</button>
          </div>
        </label>

        <label id="yakaji-field-confirm" style="display:none;gap:5px;font-size:11px;font-weight:700;color:#405348;">
          Confirm password *
          <input id="yakaji-auth-confirm" type="password" autocomplete="new-password" placeholder="Re-enter password" style="min-height:42px;padding:9px 11px;border:1px solid #dfe8e0;border-radius:8px;font-size:13px;width:100%;box-sizing:border-box;" />
        </label>

        <label id="yakaji-field-2fa" style="display:none;gap:5px;font-size:11px;font-weight:700;color:#405348;">
          6-digit verification code *
          <input id="yakaji-auth-2fa" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" style="min-height:44px;padding:9px 11px;border:1px solid #dfe8e0;border-radius:8px;font-size:18px;letter-spacing:0.25em;text-align:center;font-weight:700;width:100%;box-sizing:border-box;" />
        </label>

        <button type="submit" id="yakaji-auth-submit" style="min-height:44px;border:0;border-radius:10px;background:#087b50;color:#fff;font-size:13px;font-weight:800;cursor:pointer;margin-top:2px;">Sign In</button>
      </form>

      <div id="yakaji-back-to-login" hidden style="margin-top:12px;padding-top:12px;border-top:1px solid #edf1ed;text-align:center;">
        <button type="button" id="yakaji-btn-back-login" style="border:0;background:transparent;color:#087b50;font-size:12px;font-weight:700;cursor:pointer;text-decoration:underline;">Back to Sign In</button>
      </div>
    `;

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    const titleEl = card.querySelector('#yakaji-auth-title') as HTMLElement;
    const subtitleEl = card.querySelector('#yakaji-auth-subtitle') as HTMLElement;
    const tabsEl = card.querySelector('#yakaji-auth-tabs') as HTMLElement;
    const tabLoginBtn = card.querySelector('#yakaji-tab-login') as HTMLButtonElement;
    const tabRegisterBtn = card.querySelector('#yakaji-tab-register') as HTMLButtonElement;
    const errEl = card.querySelector('#yakaji-auth-error') as HTMLElement;
    const errTextEl = card.querySelector('#yakaji-auth-error-text') as HTMLElement;
    const errGoLoginBtn = card.querySelector('#yakaji-err-go-login') as HTMLButtonElement;
    const errResendBtn = card.querySelector('#yakaji-err-resend') as HTMLButtonElement;
    const infoEl = card.querySelector('#yakaji-auth-info') as HTMLElement;
    const verifyPanel = card.querySelector('#yakaji-verify-panel') as HTMLElement;
    const verifyTextEl = card.querySelector('#yakaji-verify-text') as HTMLElement;
    const verifyResendBtn = card.querySelector('#yakaji-verify-resend') as HTMLButtonElement;
    const verifyLoginBtn = card.querySelector('#yakaji-verify-login') as HTMLButtonElement;
    const googleWrap = card.querySelector('#yakaji-google-wrap') as HTMLElement;
    const googleBtn = card.querySelector('#yakaji-google-btn') as HTMLButtonElement;
    const googleLabel = card.querySelector('#yakaji-google-label') as HTMLElement;
    const authFormEl = card.querySelector('#yakaji-auth-form') as HTMLFormElement;
    const fieldName = card.querySelector('#yakaji-field-name') as HTMLElement;
    const nameInput = card.querySelector('#yakaji-auth-name') as HTMLInputElement;
    const emailInput = card.querySelector('#yakaji-auth-email') as HTMLInputElement;
    const fieldPhoneWrap = card.querySelector('#yakaji-field-phone-wrap') as HTMLElement;
    const phoneInput = card.querySelector('#yakaji-auth-phone') as HTMLInputElement;
    const addressInput = card.querySelector('#yakaji-auth-address') as HTMLInputElement;
    const fieldPassword = card.querySelector('#yakaji-field-password') as HTMLElement;
    const passwordLabel = card.querySelector('#yakaji-password-label') as HTMLElement;
    const forgotBtn = card.querySelector('#yakaji-btn-forgot') as HTMLButtonElement;
    const passwordInput = card.querySelector('#yakaji-auth-password') as HTMLInputElement;
    const togglePwBtn = card.querySelector('#yakaji-toggle-pw') as HTMLButtonElement;
    const fieldConfirm = card.querySelector('#yakaji-field-confirm') as HTMLElement;
    const confirmInput = card.querySelector('#yakaji-auth-confirm') as HTMLInputElement;
    const field2fa = card.querySelector('#yakaji-field-2fa') as HTMLElement;
    const twoFaInput = card.querySelector('#yakaji-auth-2fa') as HTMLInputElement;
    const submitBtn = card.querySelector('#yakaji-auth-submit') as HTMLButtonElement;
    const backToLoginWrap = card.querySelector('#yakaji-back-to-login') as HTMLElement;
    const backToLoginBtn = card.querySelector('#yakaji-btn-back-login') as HTMLButtonElement;

    const showError = (msg: string, errOpts?: { offerSignIn?: boolean; offerResend?: boolean }) => {
      errTextEl.textContent = msg;
      errEl.hidden = !msg;
      errGoLoginBtn.hidden = !msg || !errOpts?.offerSignIn;
      errResendBtn.hidden = !msg || !errOpts?.offerResend;
    };

    const showInfo = (msg: string) => {
      infoEl.textContent = msg;
      infoEl.hidden = !msg;
    };

    const syncUi = (preserveInfo = false) => {
      showError('');
      const isLogin = mode === 'login';
      const isRegister = mode === 'register';
      const isVerify = mode === 'verify-email';
      const isForgot = mode === 'forgot';
      const isAdminSetup = mode === 'admin-setup';
      const is2fa = mode === 'admin-2fa';

      tabsEl.style.display = isAdminSetup || isForgot || isVerify || is2fa ? 'none' : 'grid';
      tabLoginBtn.style.background = isLogin ? '#fff' : 'transparent';
      tabLoginBtn.style.color = isLogin ? '#087b50' : '#53655b';
      tabLoginBtn.style.boxShadow = isLogin ? '0 1px 4px rgba(0,0,0,0.08)' : 'none';

      tabRegisterBtn.style.background = isRegister ? '#fff' : 'transparent';
      tabRegisterBtn.style.color = isRegister ? '#087b50' : '#53655b';
      tabRegisterBtn.style.boxShadow = isRegister ? '0 1px 4px rgba(0,0,0,0.08)' : 'none';

      verifyPanel.hidden = !isVerify;
      verifyPanel.style.display = isVerify ? 'grid' : 'none';
      googleWrap.style.display = isLogin || isRegister ? 'grid' : 'none';
      authFormEl.style.display = isVerify ? 'none' : 'grid';

      fieldName.style.display = isRegister ? 'grid' : 'none';
      nameInput.required = isRegister;
      fieldPhoneWrap.style.display = isRegister ? 'grid' : 'none';

      const showPasswordField = !isForgot && !isVerify && !is2fa;
      fieldPassword.style.display = showPasswordField ? 'grid' : 'none';
      passwordInput.required = showPasswordField;
      forgotBtn.style.display = isLogin ? 'inline-block' : 'none';

      const showConfirmField = isRegister || isAdminSetup;
      fieldConfirm.style.display = showConfirmField ? 'grid' : 'none';
      confirmInput.required = showConfirmField;

      field2fa.style.display = is2fa ? 'grid' : 'none';
      twoFaInput.required = is2fa;

      emailInput.readOnly = isAdminSetup || is2fa;
      emailInput.style.background = isAdminSetup || is2fa ? '#f5f8f6' : '#fff';

      if (isVerify) {
        titleEl.textContent = 'Check your email';
        subtitleEl.textContent = 'One quick confirmation step before signing in.';
        verifyTextEl.textContent = `We sent a confirmation link to ${pendingVerifyEmail}. Click the link inside your inbox, then return here to sign in.`;
        if (!preserveInfo) showInfo('');
      } else if (is2fa) {
        titleEl.textContent = 'Two-factor security check';
        subtitleEl.textContent = activeChallenge?.method === 'totp'
          ? 'Enter the 6-digit code from your authenticator app.'
          : `Enter the 6-digit verification code sent to ${activeChallenge?.email || emailInput.value}.`;
        if (activeChallenge?.email) emailInput.value = activeChallenge.email;
        submitBtn.textContent = 'Verify Code & Sign In';
        if (!preserveInfo) showInfo(activeChallenge?.message || 'Enter your 6-digit code to finish signing in.');
      } else if (isRegister) {
        titleEl.textContent = 'Create your customer account';
        subtitleEl.textContent = 'Your profile, wallet, and marketplace orders are saved securely.';
        passwordLabel.textContent = 'Create password (min 8 characters) *';
        passwordInput.autocomplete = 'new-password';
        passwordInput.placeholder = 'Enter your password';
        submitBtn.textContent = 'Create Account & Continue';
        if (!preserveInfo) showInfo('');
      } else if (isForgot) {
        titleEl.textContent = 'Reset your password';
        subtitleEl.textContent = 'Enter your registered email address and we will send a password reset link.';
        submitBtn.textContent = 'Send Reset Link';
        if (!preserveInfo) showInfo('');
      } else if (isAdminSetup) {
        titleEl.textContent = 'Confirm your account password';
        subtitleEl.textContent = 'Re-enter your password once to save your account credentials.';
        if (accountSetupEmail) emailInput.value = accountSetupEmail;
        passwordLabel.textContent = 'Password (min 8 characters) *';
        passwordInput.autocomplete = 'new-password';
        passwordInput.placeholder = 'Enter your password';
        submitBtn.textContent = 'Save Password & Sign In';
        showInfo('Confirm your password to save your credentials for future logins.');
      } else {
        titleEl.textContent = 'Sign in to your account';
        subtitleEl.textContent = 'Sign in with your email address and password.';
        passwordLabel.textContent = 'Password *';
        passwordInput.autocomplete = 'current-password';
        passwordInput.placeholder = 'Enter your password';
        submitBtn.textContent = 'Sign In';
        if (!preserveInfo) showInfo('');
      }

      backToLoginWrap.hidden = !isAdminSetup && !isForgot && !isVerify && !is2fa;
    };

    syncUi();

    togglePwBtn.addEventListener('click', () => {
      const nextType = passwordInput.type === 'password' ? 'text' : 'password';
      passwordInput.type = nextType;
      confirmInput.type = nextType;
      togglePwBtn.textContent = nextType === 'text' ? 'Hide' : 'Show';
    });

    tabLoginBtn.addEventListener('click', () => {
      mode = 'login';
      syncUi();
    });

    tabRegisterBtn.addEventListener('click', () => {
      mode = 'register';
      syncUi();
    });

    forgotBtn.addEventListener('click', () => {
      mode = 'forgot';
      passwordInput.value = '';
      confirmInput.value = '';
      syncUi();
    });

    const handleResendAction = async (targetEmail: string, buttonEl: HTMLButtonElement) => {
      if (busy || !targetEmail) return;
      busy = true;
      const original = buttonEl.textContent || 'Resend confirmation email';
      buttonEl.disabled = true;
      buttonEl.textContent = 'Sending email...';
      showError('');
      try {
        const res = await resendSupabaseConfirmation(targetEmail);
        showInfo(res.message);
      } catch (err: any) {
        showError(err?.message || 'Could not resend confirmation email.');
      } finally {
        busy = false;
        buttonEl.disabled = false;
        if (buttonEl.isConnected) buttonEl.textContent = original;
      }
    };

    verifyResendBtn.addEventListener('click', () => {
      void handleResendAction(pendingVerifyEmail || emailInput.value.trim().toLowerCase(), verifyResendBtn);
    });

    errResendBtn.addEventListener('click', () => {
      void handleResendAction(offerResendEmail || emailInput.value.trim().toLowerCase(), errResendBtn);
    });

    verifyLoginBtn.addEventListener('click', () => {
      mode = 'login';
      passwordInput.value = '';
      syncUi(true);
      showInfo('Once you have clicked the confirmation link in your email, sign in below.');
      passwordInput.focus();
    });

    const switchToLoginWithEmail = () => {
      mode = 'login';
      passwordInput.value = '';
      confirmInput.value = '';
      syncUi(true);
      showInfo('This email is already registered. Enter your password below to sign in (or click Forgot password?).');
      passwordInput.focus();
    };

    errGoLoginBtn.addEventListener('click', switchToLoginWithEmail);

    backToLoginBtn.addEventListener('click', () => {
      mode = 'login';
      syncUi();
    });

    const cancel = () => {
      overlay.remove();
      reject(new Error('Sign in cancelled.'));
    };

    card.querySelector('#yakaji-auth-close')?.addEventListener('click', cancel);
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) cancel();
    });

    googleBtn.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      googleBtn.disabled = true;
      submitBtn.disabled = true;
      googleLabel.textContent = 'Connecting to Google...';
      showError('');
      showInfo('');
      try {
        const result = await signInWithGooglePopup();
        overlay.remove();
        resolve(result.user);
      } catch (err: any) {
        if (err instanceof SupabaseAuthActionError && err.code === 'TWO_FACTOR_REQUIRED' && err.twoFactorChallenge) {
          activeChallenge = err.twoFactorChallenge;
          mode = 'admin-2fa';
          twoFaInput.value = '';
          syncUi(true);
          showInfo(err.message);
          twoFaInput.focus();
        } else {
          showError(err?.message || 'Google sign-in could not be completed.');
        }
      } finally {
        busy = false;
        googleBtn.disabled = false;
        submitBtn.disabled = false;
        if (googleLabel.isConnected) googleLabel.textContent = 'Continue with Google';
      }
    });

    authFormEl.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (busy) return;
      showError('');

      const email = emailInput.value.trim().toLowerCase();
      const password = passwordInput.value;
      const confirmPassword = confirmInput.value;

      if (!isValidEmailAddress(email)) {
        showError('Please enter a valid email address.');
        return;
      }

      if (mode === 'forgot') {
        busy = true;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Sending link...';
        try {
          const res = await sendSupabasePasswordReset(email);
          showInfo(res.message);
        } catch (err: any) {
          showError(err?.message || 'Could not send password reset email.');
        } finally {
          busy = false;
          submitBtn.disabled = false;
          if (submitBtn.isConnected && mode === 'forgot') {
            submitBtn.textContent = 'Send Reset Link';
          }
        }
        return;
      }

      if (mode === 'admin-setup') {
        if (password.length < 8) {
          showError('Password must be at least 8 characters long.');
          return;
        }
        if (password !== confirmPassword) {
          showError('Passwords do not match.');
          return;
        }
        busy = true;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Saving credentials...';
        try {
          const res = await request<AuthResponse>('POST', '/api/auth/admin-setup', {
            email,
            password,
            confirmPassword,
          });
          const loggedIn = res.data?.user;
          if (!loggedIn?.userId) throw new Error('Account setup failed.');
          const nextUser: AuthUser = {
            ...loggedIn,
            ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
          };
          setSessionState(nextUser, res.data?.token || null);
          overlay.remove();
          resolve(nextUser);
        } catch (err: any) {
          showError(err?.message || 'Could not save credentials.');
        } finally {
          busy = false;
          submitBtn.disabled = false;
          if (submitBtn.isConnected && mode === 'admin-setup') {
            submitBtn.textContent = 'Save Password & Sign In';
          }
        }
        return;
      }

      if (mode === 'admin-2fa') {
        if (!activeChallenge) {
          showError('Verification challenge expired. Please sign in again.');
          return;
        }
        busy = true;
        submitBtn.disabled = true;
        submitBtn.textContent = 'Verifying code...';
        try {
          const verifiedUser = await verifyAdminTwoFactor({
            challengeId: activeChallenge.challengeId,
            code: twoFaInput.value,
          });
          overlay.remove();
          resolve(verifiedUser);
        } catch (err: any) {
          showError(err?.message || 'Invalid verification code.');
        } finally {
          busy = false;
          submitBtn.disabled = false;
          if (submitBtn.isConnected && mode === 'admin-2fa') {
            submitBtn.textContent = 'Verify Code & Sign In';
          }
        }
        return;
      }

      busy = true;
      submitBtn.disabled = true;
      const originalLabel = submitBtn.textContent || 'Continue';
      submitBtn.textContent = mode === 'register' ? 'Creating account...' : 'Signing in...';

      try {
        if (mode === 'register') {
          const outcome = await signUpWithSupabaseEmail({
            fullName: nameInput.value,
            email,
            password,
            confirmPassword,
            phone: phoneInput.value,
            address: addressInput.value,
          });
          if (outcome.status === 'confirmation_required') {
            pendingVerifyEmail = outcome.email;
            mode = 'verify-email';
            syncUi(true);
            return;
          }
          overlay.remove();
          resolve(outcome.user);
          return;
        }

        const loggedIn = await signInWithSupabaseEmail({ email, password });
        overlay.remove();
        resolve(loggedIn);
      } catch (err: any) {
        if (err instanceof SupabaseAuthActionError) {
          if (err.code === 'ADMIN_SETUP_REQUIRED') {
            accountSetupEmail = email;
            mode = 'admin-setup';
            syncUi();
            confirmInput.value = password;
            showInfo('Confirm your password below and click "Save Password & Sign In".');
          } else if (err.code === 'TWO_FACTOR_REQUIRED' && err.twoFactorChallenge) {
            activeChallenge = err.twoFactorChallenge;
            mode = 'admin-2fa';
            twoFaInput.value = '';
            syncUi(true);
            showInfo(err.message);
            twoFaInput.focus();
          } else {
            offerResendEmail = err.offerResendConfirmation ? email : '';
            showError(err.message, {
              offerSignIn: err.offerSignIn,
              offerResend: err.offerResendConfirmation,
            });
          }
        } else {
          showError(err?.message || 'Could not sign in. Please check your details.');
        }
      } finally {
        busy = false;
        submitBtn.disabled = false;
        if (submitBtn.isConnected && mode !== 'admin-setup' && mode !== 'verify-email' && mode !== 'admin-2fa') {
          submitBtn.textContent = originalLabel;
        }
      }
    });
  });
}

export const auth = {
  async getUser(): Promise<AuthUser | null> {
    try {
      const res = await request<AuthResponse>('GET', '/api/auth/me');
      const user = res.data?.user
        ? {
            ...res.data.user,
            ...(res.data.adminProfile ? { adminProfile: res.data.adminProfile } : {}),
          }
        : null;
      setSessionState(user, res.data?.token || null);
      return user;
    } catch {
      setSessionState(null, null);
      return null;
    }
  },
  async signInWithRedirect(opts?: { initialMode?: 'login' | 'register' }): Promise<AuthUser> {
    return openSignInModal(opts);
  },
  async signOut(): Promise<void> {
    try {
      await Promise.allSettled([
        request('POST', '/api/auth/logout', {}),
        supabase ? supabase.auth.signOut() : Promise.resolve(),
        firebaseSignOut(firebaseAuth),
      ]);
    } catch {
      // ignore network error on signout
    }
    setSessionState(null, null);
    try {
      localStorage.removeItem('yakaji-auth-user');
    } catch {
      // ignore
    }
  },
};

export const api = {
  get: <T = any>(url: string) => request<T>('GET', url),
  post: <T = any>(url: string, body?: unknown) => request<T>('POST', url, body),
  put: <T = any>(url: string, body?: unknown) => request<T>('PUT', url, body),
  delete: <T = any>(url: string) => request<T>('DELETE', url),
  getBlob: async (url: string): Promise<Blob> => {
    const headers: Record<string, string> = { 'X-Requested-With': 'yakaji-web' };
    if (inMemoryToken) headers['Authorization'] = `Bearer ${inMemoryToken}`;
    const res = await fetch(url, { method: 'GET', headers, credentials: 'same-origin' });
    if (!res.ok) throw new Error(`Download failed (${res.status})`);
    return res.blob();
  },
};

export const propertyApi = {
  list: () => request<{ properties: any[]; likedPropertyIds: string[]; storage: 'supabase' | 'local_fallback' }>('GET', '/api/properties'),
  create: (payload: Record<string, unknown>) => request<{ property: any; storage: 'supabase' | 'local_fallback'; message?: string }>('POST', '/api/properties', payload),
  remove: (propertyId: string) => request<{ deleted: boolean; propertyId: string }>('DELETE', `/api/properties/${encodeURIComponent(propertyId)}`),
  like: (propertyId: string) => request<{ liked: boolean; propertyId: string; likedPropertyIds: string[] }>('POST', `/api/properties/${encodeURIComponent(propertyId)}/like`, {}),
  unlike: (propertyId: string) => request<{ liked: boolean; propertyId: string; likedPropertyIds: string[] }>('DELETE', `/api/properties/${encodeURIComponent(propertyId)}/like`),
  profileSummary: () => request<{ likedProperties: any[]; listedProperties: any[]; likedPropertyIds: string[]; supabaseUserId?: string; storage: 'supabase' | 'local_fallback' }>('GET', '/api/profile/properties'),
  uploadImage: (payload: { fileName: string; contentType: string; base64: string }) => request<{ path: string; url: string }>('POST', '/api/properties/upload-image', payload),
};

export const adminInviteApi = {
  verify: (token: string) =>
    request<{
      valid: boolean;
      invitation: {
        id: string;
        fullName: string;
        email: string;
        username: string;
        roleName: string;
        expiresAt: string;
        invitedByName: string;
      };
    }>('GET', `/api/admin-invites/verify?token=${encodeURIComponent(token)}`),
  accept: async (payload: { token: string; password: string; confirmPassword: string }): Promise<AuthUser> => {
    const res = await request<AuthResponse>('POST', '/api/admin-invites/accept', payload);
    const loggedIn = res.data?.user;
    if (!loggedIn?.userId) {
      throw new Error('Could not complete administrator invitation activation.');
    }
    const nextUser: AuthUser = {
      ...loggedIn,
      ...(res.data?.adminProfile ? { adminProfile: res.data.adminProfile } : {}),
      ...(res.data?.redirectTo ? { redirectTo: res.data.redirectTo } : {}),
    };
    setSessionState(nextUser, res.data?.token || null);
    return nextUser;
  },
};

export type OwnerOverviewResponse = {
  metrics: {
    totalAdministrators: number;
    activeAdministrators: number;
    suspendedAdministrators: number;
    pendingInvitations: number;
    totalRoles: number;
    customRoles: number;
  };
  recentLogins: AdminLoginEventRecord[];
  recentPermissionChanges: AdminActivityLogRecord[];
  recentSensitiveActivities: AdminActivityLogRecord[];
};

export type AdminNotificationPrefRow = {
  adminId: string;
  name: string;
  email: string;
  roleName: string;
  isPrimaryOwner: boolean;
  enabledEvents: Record<AdminNotificationEventType, boolean>;
  permissions: AdminPermissionMatrix;
};

export const multiAdminApi = {
  getMe: () => request<{ adminProfile: ResolvedAdminContext }>('GET', '/api/admin/multi/me'),
  getOverview: () => request<OwnerOverviewResponse>('GET', '/api/admin/multi/overview'),
  listAdmins: () =>
    request<{
      administrators: AdminAccountRecord[];
      removedAdministrators?: AdminAccountRecord[];
      removedCount?: number;
    }>('GET', '/api/admin/multi/admins'),
  createAdmin: (payload: {
    fullName: string;
    email: string;
    phone: string;
    username: string;
    roleId: string;
    status?: 'active' | 'invited' | 'suspended';
    sendInvitation: boolean;
    password?: string;
    twoFactorEnabled?: boolean;
    customPermissions?: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>>;
  }) =>
    request<{
      administrator: AdminAccountRecord;
      invitation: Omit<AdminInvitationRecord, 'tokenHash'> | null;
      inviteLink?: string;
      emailed?: boolean;
      message: string;
    }>('POST', '/api/admin/multi/admins', payload),
  updateAdmin: (
    adminId: string,
    payload: {
      fullName?: string;
      phone?: string;
      username?: string;
      roleId?: string;
      twoFactorEnabled?: boolean;
      customPermissions?: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>> | null;
    }
  ) =>
    request<{ administrator: AdminAccountRecord; message: string }>(
      'PUT',
      `/api/admin/multi/admins/${encodeURIComponent(adminId)}`,
      payload
    ),
  suspendAdmin: (adminId: string, reason?: string) =>
    request<{ suspended: boolean; message: string }>(
      'POST',
      `/api/admin/multi/admins/${encodeURIComponent(adminId)}/suspend`,
      { reason }
    ),
  reactivateAdmin: (adminId: string) =>
    request<{ reactivated: boolean; message: string }>(
      'POST',
      `/api/admin/multi/admins/${encodeURIComponent(adminId)}/reactivate`,
      {}
    ),
  removeAdmin: (adminId: string) =>
    request<{ removed: boolean; message: string }>(
      'DELETE',
      `/api/admin/multi/admins/${encodeURIComponent(adminId)}`
    ),
  listRoles: () => request<{ roles: AdminRoleRecord[] }>('GET', '/api/admin/multi/roles'),
  createRole: (payload: {
    name: string;
    description: string;
    permissions: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>>;
  }) => request<{ role: AdminRoleRecord; message: string }>('POST', '/api/admin/multi/roles', payload),
  updateRole: (
    roleId: string,
    payload: {
      name?: string;
      description?: string;
      permissions?: Partial<Record<PermissionCategory, Partial<CategoryPermissions>>>;
    }
  ) =>
    request<{ role: AdminRoleRecord; message: string }>(
      'PUT',
      `/api/admin/multi/roles/${encodeURIComponent(roleId)}`,
      payload
    ),
  deleteRole: (roleId: string) =>
    request<{ deleted: boolean; message: string }>(
      'DELETE',
      `/api/admin/multi/roles/${encodeURIComponent(roleId)}`
    ),
  listInvitations: () =>
    request<{ invitations: Array<Omit<AdminInvitationRecord, 'tokenHash'>> }>('GET', '/api/admin/multi/invitations'),
  resendInvitation: (inviteId: string) =>
    request<{ resent: boolean; emailed: boolean; inviteLink: string; expiresAt: string }>(
      'POST',
      `/api/admin/multi/invitations/${encodeURIComponent(inviteId)}/resend`,
      {}
    ),
  revokeInvitation: (inviteId: string) =>
    request<{ revoked: boolean; message: string }>(
      'POST',
      `/api/admin/multi/invitations/${encodeURIComponent(inviteId)}/revoke`,
      {}
    ),
  listActivityLogs: (filters?: { adminId?: string; category?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (filters?.adminId) qs.set('adminId', filters.adminId);
    if (filters?.category) qs.set('category', filters.category);
    if (filters?.search) qs.set('search', filters.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ logs: AdminActivityLogRecord[]; total: number }>(
      'GET',
      `/api/admin/multi/activity-logs${suffix}`
    );
  },
  listLoginEvents: () =>
    request<{ events: AdminLoginEventRecord[] }>('GET', '/api/admin/multi/login-events'),
  getNotificationPrefs: () =>
    request<{
      preferences: AdminNotificationPrefRow[];
      eventMeta: Array<{
        key: AdminNotificationEventType;
        label: string;
        category: PermissionCategory;
      }>;
    }>('GET', '/api/admin/multi/notification-prefs'),
  updateNotificationPrefs: (
    adminId: string,
    enabledEvents: Record<AdminNotificationEventType, boolean>
  ) =>
    request<{ saved: boolean }>(
      'PUT',
      `/api/admin/multi/notification-prefs/${encodeURIComponent(adminId)}`,
      { enabledEvents }
    ),
  getMyNotifications: () =>
    request<{ notifications: any[]; unreadCount: number }>('GET', '/api/admin/multi/my-notifications'),
  setup2FA: (method: 'totp' | 'email_otp') =>
    request<{ method: 'totp' | 'email_otp'; secret?: string; otpauthUri?: string }>(
      'POST',
      '/api/admin/multi/2fa/setup',
      { method }
    ),
  enable2FA: (payload: { method: 'totp' | 'email_otp'; code?: string }) =>
    request<{ twoFactorEnabled: boolean; method: string }>(
      'POST',
      '/api/admin/multi/2fa/enable',
      payload
    ),
  disable2FA: (adminId?: string) =>
    request<{ twoFactorEnabled: boolean }>('POST', '/api/admin/multi/2fa/disable', { adminId }),
  changeMyPassword: async (payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => {
    const res = await request<AuthResponse>('POST', '/api/admin/multi/change-my-password', payload);
    if (res.data?.user && res.data?.token) {
      setSessionState(res.data.user, res.data.token);
    }
    return res;
  },
};

export async function fetchProtectedBlobUrl(
  url: string
): Promise<{ objectUrl: string; contentType: string }> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'yakaji-web',
  };
  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch(url, {
    method: 'GET',
    headers,
    credentials: 'same-origin',
  });
  if (!res.ok) {
    let message = `Could not load file (${res.status})`;
    try {
      const json = await res.json();
      message = json?.error || json?.message || message;
    } catch {
      // keep default status message
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const contentType = res.headers.get('content-type') || blob.type || 'application/octet-stream';
  return {
    objectUrl: URL.createObjectURL(blob),
    contentType,
  };
}

const notificationListeners = new Set<(payload: any) => void>();

export const notifications = {
  async subscribe(): Promise<void> {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        try {
          await Notification.requestPermission();
        } catch {
          // Ignore browser/iframe permission errors
        }
      }
    }
  },
  onMessage(cb: (payload: any) => void): () => void {
    notificationListeners.add(cb);
    return () => {
      notificationListeners.delete(cb);
    };
  },
};

export const ws = {
  connect() {
    const listeners = new Set<(msg: any) => void>();
    let resolveReady: () => void = () => {};
    const ready = new Promise<void>((resolve) => {
      resolveReady = resolve;
    });

    const connObj = {
      connectionId: '',
      ready,
      onMessage(cb: (msg: any) => void) {
        listeners.add(cb);
      },
      disconnect() {
        listeners.clear();
        try {
          socket?.close();
        } catch {
          // ignore
        }
      },
    };

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl =
      `${proto}//${window.location.host}/ws` +
      (inMemoryToken ? `?token=${encodeURIComponent(inMemoryToken)}` : '');

    let socket: WebSocket | null = null;
    try {
      socket = new WebSocket(wsUrl);
      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data || '{}'));
          if (msg.type === 'connected' && msg.connectionId) {
            connObj.connectionId = String(msg.connectionId);
            resolveReady();
            return;
          }
          if (msg.type === 'notification') {
            for (const cb of notificationListeners) cb(msg.payload);
          }
          for (const cb of listeners) cb(msg);
        } catch {
          // ignore malformed messages
        }
      };
      socket.onerror = () => {
        resolveReady();
      };
    } catch {
      resolveReady();
    }

    return connObj;
  },
};
