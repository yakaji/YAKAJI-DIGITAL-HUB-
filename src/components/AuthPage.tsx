import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  Store,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  completeAdminSetup,
  resendSupabaseConfirmation,
  sendSupabasePasswordReset,
  signInWithGooglePopup,
  signInWithSupabaseEmail,
  signUpWithSupabaseEmail,
  SupabaseAuthActionError,
  updateSupabasePassword,
  verifyAdminTwoFactor,
  type AuthUser,
  type TwoFactorChallenge,
} from '../lib/appdeploy-client';
import { type AuthFlowMode } from '../utils/supabaseAuth';

export type RecoveryTokens = {
  accessToken?: string;
  refreshToken?: string;
  recoveryToken?: string;
  email?: string;
};

type AuthPageProps = {
  initialMode: 'login' | 'signup' | 'update-password';
  recoveryTokens?: RecoveryTokens | null;
  recoveryResolving?: boolean;
  initialError?: string;
  initialNotice?: string;
  onAuthenticated: (user: AuthUser, noticeMessage?: string) => Promise<void> | void;
  onNavigateMode: (mode: 'login' | 'signup') => void;
  onBackHome: () => void;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
};

export function AuthPage({
  initialMode,
  recoveryTokens,
  recoveryResolving = false,
  initialError,
  initialNotice,
  onAuthenticated,
  onNavigateMode,
  onBackHome,
  onOpenPrivacy,
  onOpenTerms,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthFlowMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState(initialError || '');
  const [infoMsg, setInfoMsg] = useState(initialNotice || '');
  const [offerSignIn, setOfferSignIn] = useState(false);
  const [offerResendEmail, setOfferResendEmail] = useState('');
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');
  const [canEnterResetCode, setCanEnterResetCode] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<TwoFactorChallenge | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg(initialError || '');
    setInfoMsg(initialNotice || '');
    setOfferSignIn(false);
    setOfferResendEmail('');
    setTwoFactorChallenge(null);
    setTwoFactorCode('');
  }, [initialMode, initialError, initialNotice]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  function switchTab(next: 'login' | 'signup') {
    setMode(next);
    setErrorMsg('');
    setInfoMsg('');
    setOfferSignIn(false);
    setOfferResendEmail('');
    setTwoFactorChallenge(null);
    setTwoFactorCode('');
    setPassword('');
    setConfirmPassword('');
    onNavigateMode(next);
  }

  async function handleResendConfirmation(targetEmail: string) {
    const cleaned = targetEmail.trim().toLowerCase();
    if (!cleaned || busy || resendCooldown > 0) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await resendSupabaseConfirmation(cleaned);
      setInfoMsg(res.message);
      setResendCooldown(30);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not resend confirmation email.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    if (busy || googleBusy) return;
    setErrorMsg('');
    setInfoMsg('');
    setOfferSignIn(false);
    setOfferResendEmail('');
    setGoogleBusy(true);
    try {
      const outcome = await signInWithGooglePopup();
      const displayName = outcome.user.name || outcome.user.email || 'Customer';
      await onAuthenticated(
        outcome.user,
        outcome.isNewAccount
          ? `Welcome, ${displayName}! Your account has been created with Google.`
          : `Welcome back, ${displayName}!`
      );
    } catch (err: any) {
      if (err instanceof SupabaseAuthActionError && err.code === 'TWO_FACTOR_REQUIRED' && err.twoFactorChallenge) {
        setTwoFactorChallenge(err.twoFactorChallenge);
        setTwoFactorCode('');
        setMode('admin-2fa');
        setErrorMsg('');
        setInfoMsg(err.message);
        return;
      }
      setErrorMsg(err?.message || 'Google sign-in could not be completed. Please try again.');
    } finally {
      setGoogleBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || googleBusy) return;
    setErrorMsg('');
    setInfoMsg('');
    setOfferSignIn(false);
    setOfferResendEmail('');
    setBusy(true);

    try {
      if (mode === 'signup') {
        const outcome = await signUpWithSupabaseEmail({
          fullName,
          email,
          password,
          confirmPassword,
          phone,
          address,
        });
        if (outcome.status === 'confirmation_required') {
          setPendingVerifyEmail(outcome.email);
          setMode('verify-email');
          setInfoMsg(outcome.message);
          setResendCooldown(30);
          return;
        }
        await onAuthenticated(
          outcome.user,
          `Welcome, ${outcome.user.name || outcome.user.email || 'Customer'}! Your account is ready.`
        );
        return;
      }

      if (mode === 'login') {
        const loggedIn = await signInWithSupabaseEmail({ email, password });
        await onAuthenticated(
          loggedIn,
          `Welcome back, ${loggedIn.name || loggedIn.email || 'Customer'}!`
        );
        return;
      }

      if (mode === 'forgot') {
        const res = await sendSupabasePasswordReset(email);
        setPendingVerifyEmail(email.trim().toLowerCase());
        setCanEnterResetCode(Boolean(res.canEnterCode));
        setResetCode('');
        setPassword('');
        setConfirmPassword('');
        setMode('forgot-sent');
        setInfoMsg(res.message);
        return;
      }

      if (mode === 'forgot-sent' && canEnterResetCode) {
        const updatedUser = await updateSupabasePassword({
          email: pendingVerifyEmail || email,
          code: resetCode,
          password,
          confirmPassword,
        });
        if (updatedUser) {
          await onAuthenticated(
            updatedUser,
            'Your password has been updated and you are now signed in.'
          );
        } else {
          setMode('login');
          setPassword('');
          setConfirmPassword('');
          setResetCode('');
          setInfoMsg('Your password has been updated. Please sign in with your new password.');
          onNavigateMode('login');
        }
        return;
      }

      if (mode === 'admin-setup') {
        const loggedIn = await completeAdminSetup({
          email,
          password,
          confirmPassword,
        });
        await onAuthenticated(
          loggedIn,
          `Welcome, ${loggedIn.name || loggedIn.email || 'Owner'}! Owner admin access is configured.`
        );
        return;
      }

      if (mode === 'admin-2fa') {
        if (!twoFactorChallenge) {
          setErrorMsg('Two-factor session expired. Please sign in again.');
          setMode('login');
          return;
        }
        const verifiedUser = await verifyAdminTwoFactor({
          challengeId: twoFactorChallenge.challengeId,
          code: twoFactorCode,
        });
        await onAuthenticated(
          verifiedUser,
          `Welcome back, ${verifiedUser.name || verifiedUser.email || 'Administrator'}!`
        );
        return;
      }

      if (mode === 'update-password') {
        const updatedUser = await updateSupabasePassword({
          password,
          confirmPassword,
          accessToken: recoveryTokens?.accessToken,
          refreshToken: recoveryTokens?.refreshToken,
          recoveryToken: recoveryTokens?.recoveryToken,
        });
        if (updatedUser) {
          await onAuthenticated(
            updatedUser,
            'Your password has been updated and you are now signed in.'
          );
        } else {
          setMode('login');
          setPassword('');
          setConfirmPassword('');
          setInfoMsg('Your password has been updated. Please sign in with your new password.');
          onNavigateMode('login');
        }
      }
    } catch (err: any) {
      if (err instanceof SupabaseAuthActionError) {
        if (err.code === 'ADMIN_SETUP_REQUIRED') {
          setMode('admin-setup');
          setConfirmPassword(password);
          setErrorMsg('');
          setInfoMsg('Confirm your password below and click "Save Password & Sign In" to activate your owner admin login.');
          return;
        }
        if (err.code === 'TWO_FACTOR_REQUIRED' && err.twoFactorChallenge) {
          setTwoFactorChallenge(err.twoFactorChallenge);
          setTwoFactorCode('');
          setMode('admin-2fa');
          setErrorMsg('');
          setInfoMsg(err.message);
          return;
        }
        setErrorMsg(err.message);
        setOfferSignIn(err.offerSignIn);
        if (err.offerResendConfirmation) {
          setOfferResendEmail(email.trim().toLowerCase());
        }
      } else {
        setErrorMsg(err?.message || 'Authentication failed. Please check your details.');
      }
    } finally {
      setBusy(false);
    }
  }

  const showModeTabs = mode === 'login' || mode === 'signup';
  const hasActiveRecovery = Boolean(recoveryTokens?.accessToken || recoveryTokens?.recoveryToken);
  const isRecoveryLoading = mode === 'update-password' && recoveryResolving && !hasActiveRecovery;
  const isRecoveryMissingSession = mode === 'update-password' && !recoveryResolving && !hasActiveRecovery;

  const heading =
    mode === 'signup'
      ? 'Create your account'
      : mode === 'admin-setup'
        ? 'Confirm owner admin password'
        : mode === 'admin-2fa'
          ? 'Two-factor security verification'
          : mode === 'verify-email'
            ? 'Confirm your email address'
            : mode === 'forgot'
              ? 'Reset your password'
              : mode === 'forgot-sent'
                ? 'Check your email inbox'
                : mode === 'update-password'
                  ? 'Choose a new password'
                  : 'Sign in to Yakaji Hub';

  const subtitle =
    mode === 'signup'
      ? 'Register once with your email to shop, track orders, use Wallet, and message vendors.'
      : mode === 'admin-setup'
        ? 'Re-enter your password once to save your Owner Admin credentials and open the dashboard.'
        : mode === 'admin-2fa'
          ? twoFactorChallenge?.method === 'totp'
            ? 'Open your authenticator app and enter the 6-digit code to finish signing in.'
            : `Enter the 6-digit verification code sent to ${twoFactorChallenge?.email || email}.`
          : mode === 'verify-email'
            ? 'Open the verification link sent to your inbox to activate your account.'
            : mode === 'forgot'
              ? 'Enter your email address and we will send a secure password recovery link.'
              : mode === 'forgot-sent'
                ? 'Follow the reset link in your email to create a new password.'
                : mode === 'update-password'
                  ? 'Set a strong password of at least 8 characters for your marketplace account.'
                  : 'Access your customer orders, saved wallet balance, vendor portal, and live chats.';

  return (
    <main className="ydh-container auth-page-shell">
      <div className="auth-page-topbar">
        <button type="button" className="auth-back-link" onClick={onBackHome}>
          <ArrowLeft size={16} />
          <span>Back to Marketplace</span>
        </button>
      </div>

      <section className="auth-split-grid" aria-label="Account authentication">
        <aside className="auth-showcase">
          <div className="auth-showcase-brand">
            <span className="auth-showcase-mark">Y.</span>
            <div>
              <strong>Yakaji Digital Hub</strong>
              <small>Verified Global Marketplace</small>
            </div>
          </div>

          <h1>One account for shopping, wallet checkout, and selling.</h1>
          <p className="auth-showcase-copy">
            Sign up with your email to keep all orders, manual payment confirmations, wallet transactions, and vendor chats synced across every session.
          </p>

          <ul className="auth-feature-list">
            <li>
              <ShieldCheck size={18} />
              <div>
                <strong>Protected Accounts &amp; Payments</strong>
                <span>Verified email sign-in with protected Wallet, Paystack, Bank, and USDT checkout.</span>
              </div>
            </li>
            <li>
              <Zap size={18} />
              <div>
                <strong>Real-Time Order &amp; Chat Alerts</strong>
                <span>Track order milestones, payment confirmation, and direct vendor replies instantly.</span>
              </div>
            </li>
            <li>
              <Wallet size={18} />
              <div>
                <strong>Integrated NGN Wallet</strong>
                <span>Fund your wallet, pay faster at checkout, and manage cashback or affiliate earnings.</span>
              </div>
            </li>
            <li>
              <Store size={18} />
              <div>
                <strong>Shop or Apply as a Seller</strong>
                <span>Use the same login to browse storefronts or manage your own approved vendor shop.</span>
              </div>
            </li>
          </ul>
        </aside>

        <div className="auth-card">
          <div className="auth-card-head">
            <span className="eyebrow">ACCOUNT ACCESS</span>
            <h2>{heading}</h2>
            <p>{subtitle}</p>
          </div>

          {showModeTabs && (
            <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
                onClick={() => switchTab('login')}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={mode === 'signup' ? 'auth-tab active' : 'auth-tab'}
                onClick={() => switchTab('signup')}
              >
                Create Account
              </button>
            </div>
          )}

          {showModeTabs && (
            <div className="auth-google-section">
              <button
                type="button"
                className="auth-google-btn"
                disabled={busy || googleBusy}
                onClick={() => void handleGoogleSignIn()}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>{googleBusy ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>
              <div className="auth-divider" aria-hidden="true">
                <span>or continue with email</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="auth-alert auth-alert-error" role="alert">
              <p>{errorMsg}</p>
              {(offerSignIn || offerResendEmail) && (
                <div className="auth-alert-actions">
                  {offerSignIn && (
                    <button
                      type="button"
                      className="secondary-btn auth-alert-btn"
                      onClick={() => switchTab('login')}
                    >
                      Go to Sign In
                    </button>
                  )}
                  {offerResendEmail && (
                    <button
                      type="button"
                      className="secondary-btn auth-alert-btn"
                      disabled={busy || resendCooldown > 0}
                      onClick={() => void handleResendConfirmation(offerResendEmail)}
                    >
                      {resendCooldown > 0
                        ? `Resend again in ${resendCooldown}s`
                        : 'Resend confirmation email'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="auth-alert auth-alert-info" role="status">
              <CheckCircle2 size={17} />
              <p>{infoMsg}</p>
            </div>
          )}

          {mode === 'verify-email' && (
            <div className="auth-status-panel">
              <div className="auth-status-icon">
                <MailCheck size={24} />
              </div>
              <h3>Verification link sent</h3>
              <p>
                We sent a confirmation link to <strong>{pendingVerifyEmail || email}</strong>. Click
                the link in your email (check spam or promotions if needed), then sign in below.
              </p>
              <div className="auth-status-actions">
                <button
                  type="button"
                  className="secondary-btn full-btn"
                  disabled={busy || resendCooldown > 0}
                  onClick={() => void handleResendConfirmation(pendingVerifyEmail || email)}
                >
                  {resendCooldown > 0
                    ? `Resend confirmation email (${resendCooldown}s)`
                    : 'Resend confirmation email'}
                </button>
                <button
                  type="button"
                  className="primary-btn full-btn"
                  onClick={() => {
                    setEmail(pendingVerifyEmail || email);
                    switchTab('login');
                  }}
                >
                  <UserCheck size={16} />
                  <span>I confirmed my email — Sign In</span>
                </button>
              </div>
            </div>
          )}

          {mode === 'forgot-sent' && !canEnterResetCode && (
            <div className="auth-status-panel">
              <div className="auth-status-icon">
                <KeyRound size={24} />
              </div>
              <h3>Password reset email dispatched</h3>
              <p>
                Check <strong>{pendingVerifyEmail || email}</strong> for your password recovery link.
                Opening that link returns you directly to this page to save a new password.
              </p>
              <div className="auth-status-actions">
                <button
                  type="button"
                  className="secondary-btn full-btn"
                  disabled={busy}
                  onClick={() => {
                    setMode('forgot');
                    setInfoMsg('');
                  }}
                >
                  Send to a different email
                </button>
                <button
                  type="button"
                  className="primary-btn full-btn"
                  onClick={() => switchTab('login')}
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          )}

          {mode === 'forgot-sent' && canEnterResetCode && (
            <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
              <div className="auth-field">
                <label htmlFor="auth-reset-code">6-digit verification code *</label>
                <div className="auth-input-wrap">
                  <KeyRound size={16} className="auth-input-icon" />
                  <input
                    id="auth-reset-code"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    autoComplete="one-time-code"
                    placeholder="000000"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  />
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="auth-password">New password (min 8 characters) *</label>
                <div className="auth-input-wrap">
                  <Lock size={16} className="auth-input-icon" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="auth-pw-toggle"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                </div>
              </div>
              <div className="auth-field">
                <label htmlFor="auth-confirm-password">Confirm password *</label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="primary-btn full-btn auth-submit-btn" disabled={busy}>
                {busy ? 'Updating password...' : 'Save New Password'}
              </button>
              <div className="auth-card-footer">
                <button
                  type="button"
                  className="auth-inline-link"
                  onClick={() => {
                    setMode('forgot');
                    setCanEnterResetCode(false);
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                >
                  Use a different email
                </button>
                <button
                  type="button"
                  className="auth-inline-link"
                  onClick={() => switchTab('login')}
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {isRecoveryLoading && (
            <div className="auth-status-panel">
              <div className="auth-status-icon">
                <Lock size={24} />
              </div>
              <h3>Verifying password reset link...</h3>
              <p>Please wait a moment while we prepare your password reset form.</p>
            </div>
          )}

          {isRecoveryMissingSession && (
            <div className="auth-status-panel">
              <div className="auth-status-icon">
                <Lock size={24} />
              </div>
              <h3>Reset link expired or missing</h3>
              <p>
                Open the password reset link directly from your email inbox, or request a fresh reset
                link below.
              </p>
              <div className="auth-status-actions">
                <button
                  type="button"
                  className="primary-btn full-btn"
                  onClick={() => {
                    setMode('forgot');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                >
                  Request a new reset link
                </button>
                <button
                  type="button"
                  className="secondary-btn full-btn"
                  onClick={() => switchTab('login')}
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          )}

          {mode !== 'verify-email' && mode !== 'forgot-sent' && !isRecoveryLoading && !isRecoveryMissingSession && (
            <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
              {mode === 'update-password' && recoveryTokens?.email && (
                <div className="auth-field">
                  <label htmlFor="auth-recovery-email">Account email</label>
                  <div className="auth-input-wrap">
                    <Mail size={16} className="auth-input-icon" />
                    <input
                      id="auth-recovery-email"
                      type="email"
                      readOnly
                      value={recoveryTokens.email}
                    />
                  </div>
                </div>
              )}
              {mode === 'signup' && (
                <div className="auth-field">
                  <label htmlFor="auth-full-name">Full name *</label>
                  <input
                    id="auth-full-name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="e.g. Amina Bello"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
              )}

              {mode !== 'update-password' && mode !== 'admin-2fa' && (
                <div className="auth-field">
                  <label htmlFor="auth-email">Email address *</label>
                  <div className="auth-input-wrap">
                    <Mail size={16} className="auth-input-icon" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      readOnly={mode === 'admin-setup'}
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {mode === 'admin-2fa' && (
                <div className="auth-field">
                  <label htmlFor="auth-2fa-code">
                    {twoFactorChallenge?.method === 'totp' ? 'Authenticator 6-digit code *' : 'Email 6-digit verification code *'}
                  </label>
                  <div className="auth-input-wrap">
                    <KeyRound size={16} className="auth-input-icon" />
                    <input
                      id="auth-2fa-code"
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      autoComplete="one-time-code"
                      placeholder="000000"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                  </div>
                </div>
              )}

              {mode === 'signup' && (
                <div className="auth-two-col">
                  <div className="auth-field">
                    <label htmlFor="auth-phone">Phone number</label>
                    <input
                      id="auth-phone"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+234 800 000 0000"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="auth-field">
                    <label htmlFor="auth-address">Delivery address</label>
                    <input
                      id="auth-address"
                      type="text"
                      autoComplete="street-address"
                      placeholder="Street & city"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {mode !== 'forgot' && mode !== 'admin-2fa' && (
                <div className="auth-field">
                  <div className="auth-label-row">
                    <label htmlFor="auth-password">
                      {mode === 'login'
                        ? 'Password *'
                        : mode === 'update-password'
                          ? 'New password (min 8 characters) *'
                          : 'Create password (min 8 characters) *'}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        className="auth-inline-link"
                        onClick={() => {
                          setMode('forgot');
                          setErrorMsg('');
                          setInfoMsg('');
                        }}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="auth-input-wrap">
                    <Lock size={16} className="auth-input-icon" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      placeholder={
                        mode === 'login' ? 'Enter your password' : 'At least 8 characters'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="auth-pw-toggle"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      <span>{showPassword ? 'Hide' : 'Show'}</span>
                    </button>
                  </div>
                </div>
              )}

              {(mode === 'signup' || mode === 'update-password' || mode === 'admin-setup') && (
                <div className="auth-field">
                  <label htmlFor="auth-confirm-password">Confirm password *</label>
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              )}

              <button type="submit" className="primary-btn full-btn auth-submit-btn" disabled={busy || googleBusy}>
                {busy
                  ? mode === 'signup'
                    ? 'Creating account...'
                    : mode === 'admin-setup'
                      ? 'Saving credentials...'
                      : mode === 'admin-2fa'
                        ? 'Verifying code...'
                        : mode === 'forgot'
                          ? 'Sending reset link...'
                          : mode === 'update-password'
                            ? 'Updating password...'
                            : 'Signing in...'
                  : mode === 'signup'
                    ? 'Create Account'
                    : mode === 'admin-setup'
                      ? 'Save Password & Sign In'
                      : mode === 'admin-2fa'
                        ? 'Verify Code & Sign In'
                        : mode === 'forgot'
                          ? 'Send Password Reset Link'
                          : mode === 'update-password'
                            ? 'Save New Password'
                            : 'Sign In'}
              </button>
            </form>
          )}

          {(mode === 'forgot' || mode === 'admin-setup' || mode === 'admin-2fa') && (
            <div className="auth-card-footer">
              <button
                type="button"
                className="auth-inline-link"
                onClick={() => switchTab('login')}
              >
                Back to Sign In
              </button>
            </div>
          )}

          {showModeTabs && (
            <div className="auth-card-footer">
              <span>
                {mode === 'login' ? 'New to Yakaji Digital Hub?' : 'Already have an account?'}
              </span>
              <button
                type="button"
                className="auth-inline-link"
                onClick={() => switchTab(mode === 'login' ? 'signup' : 'login')}
              >
                {mode === 'login' ? 'Create an account' : 'Sign in instead'}
              </button>
            </div>
          )}

          {(onOpenTerms || onOpenPrivacy) && (
            <div className="auth-card-legal">
              <span>By continuing, you agree to our </span>
              {onOpenTerms && (
                <button type="button" className="auth-inline-link" onClick={onOpenTerms}>
                  Terms of Service
                </button>
              )}
              {onOpenTerms && onOpenPrivacy && <span aria-hidden="true"> · </span>}
              {onOpenPrivacy && (
                <button type="button" className="auth-inline-link" onClick={onOpenPrivacy}>
                  Privacy Policy
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
