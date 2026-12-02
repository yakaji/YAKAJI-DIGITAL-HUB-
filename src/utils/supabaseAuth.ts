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

export type ParsedAuthCallback = {
  accessToken: string;
  refreshToken: string;
  type: string;
  code: string;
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
    errorDescription,
    isRecovery: type === 'recovery',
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
