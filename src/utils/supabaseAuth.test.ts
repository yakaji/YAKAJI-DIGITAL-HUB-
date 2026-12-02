import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyBackendLoginError,
  isObfuscatedExistingSupabaseUser,
  isValidEmailAddress,
  mapSupabaseAuthError,
  parseAuthUrlCallback,
  shouldAttemptBackendLoginFallback,
  validatePasswordUpdateInput,
  validateSignInInput,
  validateSignUpInput,
} from './supabaseAuth';

test('validateSignUpInput validates name, email, password length, and password match', () => {
  const badName = validateSignUpInput({
    fullName: 'A',
    email: 'amina@example.com',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(badName.valid, false);
  assert.match(badName.error, /full name/i);

  const mismatch = validateSignUpInput({
    fullName: 'Amina Bello',
    email: 'Amina@Example.com',
    password: 'password123',
    confirmPassword: 'password999',
  });
  assert.equal(mismatch.valid, false);
  assert.match(mismatch.error, /match/i);

  const ok = validateSignUpInput({
    fullName: '  Amina Bello ',
    email: '  AMINA@Example.com ',
    password: 'password123',
    confirmPassword: 'password123',
    phone: '+2348000000001',
    address: 'Wuse II, Abuja',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized.email, 'amina@example.com');
  assert.equal(ok.sanitized.fullName, 'Amina Bello');
});

test('validateSignInInput and validatePasswordUpdateInput enforce required fields', () => {
  assert.equal(isValidEmailAddress('buyer@yakaji.com'), true);
  assert.equal(isValidEmailAddress('invalid'), false);

  const emptyPw = validateSignInInput({ email: 'buyer@yakaji.com', password: '' });
  assert.equal(emptyPw.valid, false);

  const validLogin = validateSignInInput({ email: 'Buyer@Yakaji.com ', password: 'secret-password' });
  assert.equal(validLogin.valid, true);
  assert.equal(validLogin.email, 'buyer@yakaji.com');

  const shortUpdate = validatePasswordUpdateInput({ password: 'short', confirmPassword: 'short' });
  assert.equal(shortUpdate.valid, false);

  const validUpdate = validatePasswordUpdateInput({ password: 'newpassword123', confirmPassword: 'newpassword123' });
  assert.equal(validUpdate.valid, true);
});

test('mapSupabaseAuthError translates Supabase errors into clear actionable states', () => {
  const unconfirmed = mapSupabaseAuthError({ message: 'Email not confirmed' });
  assert.equal(unconfirmed.code, 'EMAIL_NOT_CONFIRMED');
  assert.equal(unconfirmed.offerResendConfirmation, true);

  const duplicate = mapSupabaseAuthError(new Error('User already registered'));
  assert.equal(duplicate.code, 'EMAIL_ALREADY_REGISTERED');
  assert.equal(duplicate.offerSignIn, true);

  const invalid = mapSupabaseAuthError({ message: 'Invalid login credentials' });
  assert.equal(invalid.code, 'INVALID_CREDENTIALS');

  const limited = mapSupabaseAuthError({ message: 'For security purposes, you can only request this after 45 seconds.' });
  assert.equal(limited.code, 'RATE_LIMITED');
});

test('isObfuscatedExistingSupabaseUser detects empty identities array from Supabase signUp', () => {
  assert.equal(isObfuscatedExistingSupabaseUser({ identities: [] }), true);
  assert.equal(isObfuscatedExistingSupabaseUser({ identities: [{ id: '1' }] }), false);
  assert.equal(isObfuscatedExistingSupabaseUser(null), false);
});

test('parseAuthUrlCallback extracts recovery and signup tokens from URL hash and query', () => {
  const recovery = parseAuthUrlCallback(
    '',
    '#access_token=tok_abc&refresh_token=ref_123&type=recovery'
  );
  assert.equal(recovery.hasSessionPayload, true);
  assert.equal(recovery.isRecovery, true);
  assert.equal(recovery.accessToken, 'tok_abc');
  assert.equal(recovery.refreshToken, 'ref_123');

  const signup = parseAuthUrlCallback(
    '?code=pkce_code_1',
    '#access_token=tok_xyz&type=signup'
  );
  assert.equal(signup.hasSessionPayload, true);
  assert.equal(signup.isRecovery, false);
  assert.equal(signup.type, 'signup');
  assert.equal(signup.code, 'pkce_code_1');

  const errCb = parseAuthUrlCallback('?error_description=Link+expired', '');
  assert.equal(errCb.hasSessionPayload, false);
  assert.equal(errCb.errorDescription, 'Link expired');
});

test('shouldAttemptBackendLoginFallback and classifyBackendLoginError preserve setup and server errors', () => {
  assert.equal(shouldAttemptBackendLoginFallback('INVALID_CREDENTIALS'), true);
  assert.equal(shouldAttemptBackendLoginFallback('EMAIL_NOT_CONFIRMED'), true);
  assert.equal(shouldAttemptBackendLoginFallback('RATE_LIMITED'), true);
  assert.equal(shouldAttemptBackendLoginFallback('INVALID_EMAIL'), false);

  const setupReq = classifyBackendLoginError({
    response: { status: 409, data: { code: 'ADMIN_SETUP_REQUIRED', message: 'Confirm password' } },
  });
  assert.equal(setupReq.code, 'ADMIN_SETUP_REQUIRED');

  const badCreds = classifyBackendLoginError({
    response: { status: 401, data: { message: 'Invalid email or password.' } },
  });
  assert.equal(badCreds.code, 'INVALID_CREDENTIALS');

  const server500 = classifyBackendLoginError({
    message: 'Internal server error',
    response: { status: 500, data: { error: 'Database unavailable' } },
  });
  assert.equal(server500.code, 'SERVER_ERROR');
  assert.equal(server500.message, 'Database unavailable');
});
