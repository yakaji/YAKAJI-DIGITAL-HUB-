import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { adminInviteApi, type AuthUser } from '../lib/appdeploy-client';

type InviteSummary = {
  id: string;
  fullName: string;
  email: string;
  username: string;
  roleName: string;
  expiresAt: string;
  invitedByName: string;
};

type AdminInviteAcceptViewProps = {
  token: string;
  onAccepted: (user: AuthUser, noticeMessage?: string) => Promise<void> | void;
  onBackHome: () => void;
};

export function AdminInviteAcceptView({
  token,
  onAccepted,
  onBackHome,
}: AdminInviteAcceptViewProps) {
  const [loading, setLoading] = useState(true);
  const [invitation, setInvitation] = useState<InviteSummary | null>(null);
  const [verifyError, setVerifyError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;
    const clean = String(token || '').trim();
    if (!clean) {
      setLoading(false);
      setVerifyError('No administrator invitation token was provided in this link.');
      return;
    }
    setLoading(true);
    setVerifyError('');
    adminInviteApi
      .verify(clean)
      .then((res) => {
        if (!active) return;
        setInvitation(res.data?.invitation || null);
      })
      .catch((err: any) => {
        if (!active) return;
        setVerifyError(
          err?.response?.data?.error ||
            err?.message ||
            'This administrator invitation link is invalid or has expired.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleAccept(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitError('');
    if (password.length < 8 || password.length > 128) {
      setSubmitError('Password must be between 8 and 128 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const signedAdmin = await adminInviteApi.accept({
        token,
        password,
        confirmPassword,
      });
      await onAccepted(
        signedAdmin,
        `Administrator account activated! Signed in as ${invitation?.roleName || 'Administrator'}.`
      );
    } catch (err: any) {
      setSubmitError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not activate your administrator account.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="ydh-container auth-page-shell">
      <div className="auth-page-topbar">
        <button type="button" className="auth-back-link" onClick={onBackHome}>
          <ArrowLeft size={16} />
          <span>Back to Marketplace</span>
        </button>
      </div>

      <section className="auth-split-grid" aria-label="Administrator invitation acceptance">
        <aside className="auth-showcase">
          <div className="auth-showcase-brand">
            <span className="auth-showcase-mark">Y.</span>
            <div>
              <strong>Yakaji Digital Hub</strong>
              <small>Enterprise Administration Portal</small>
            </div>
          </div>

          <h1>Accept your appointed administrator role.</h1>
          <p className="auth-showcase-copy">
            You have been invited by the Primary Owner to help manage Yakaji Digital Hub. Create your
            private password below — no other administrator can see or access your credentials.
          </p>

          <ul className="auth-feature-list">
            <li>
              <ShieldCheck size={18} />
              <div>
                <strong>Role-Scoped Access</strong>
                <span>
                  Your dashboard automatically opens with the exact modules and actions assigned to your role.
                </span>
              </div>
            </li>
            <li>
              <KeyRound size={18} />
              <div>
                <strong>Private Password Setup</strong>
                <span>
                  Encrypted with salted scrypt hashing. Optional two-factor authentication is available inside your console.
                </span>
              </div>
            </li>
            <li>
              <UserCheck size={18} />
              <div>
                <strong>Protected Audit Accountability</strong>
                <span>
                  Every administrative action is logged transparently to safeguard marketplace operations.
                </span>
              </div>
            </li>
          </ul>
        </aside>

        <div className="auth-card">
          <div className="auth-card-head">
            <span className="eyebrow">ADMINISTRATOR INVITATION</span>
            <h2>Activate your admin account</h2>
            <p>
              Verify your appointment details and set a private password of at least 8 characters.
            </p>
          </div>

          {loading ? (
            <div className="auth-status-panel">
              <div className="auth-status-icon">
                <ShieldCheck size={24} />
              </div>
              <h3>Validating secure invitation...</h3>
              <p>Checking invitation token and assigned role permissions.</p>
            </div>
          ) : verifyError || !invitation ? (
            <div className="auth-status-panel">
              <div className="auth-status-icon is-warn">
                <AlertTriangle size={24} />
              </div>
              <h3>Invitation unavailable</h3>
              <p>{verifyError || 'This invitation link is no longer valid.'}</p>
              <div className="auth-status-actions">
                <button type="button" className="primary-btn full-btn" onClick={onBackHome}>
                  Return to Marketplace
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="invite-summary-card">
                <div className="invite-summary-row">
                  <span>Appointed Administrator</span>
                  <strong>{invitation.fullName}</strong>
                </div>
                <div className="invite-summary-row">
                  <span>Email</span>
                  <strong>{invitation.email}</strong>
                </div>
                <div className="invite-summary-row">
                  <span>Username</span>
                  <strong>@{invitation.username}</strong>
                </div>
                <div className="invite-summary-row">
                  <span>Assigned Role</span>
                  <strong className="invite-role-highlight">{invitation.roleName}</strong>
                </div>
                <div className="invite-summary-row">
                  <span>Invited By</span>
                  <strong>{invitation.invitedByName}</strong>
                </div>
                <div className="invite-summary-row">
                  <span>Expires</span>
                  <strong>{new Date(invitation.expiresAt).toLocaleString()}</strong>
                </div>
              </div>

              {submitError && (
                <div className="auth-alert auth-alert-error" role="alert">
                  <p>{submitError}</p>
                </div>
              )}

              <form className="auth-form" onSubmit={(e) => void handleAccept(e)}>
                <div className="auth-field">
                  <label htmlFor="invite-password">Create your private password (min 8 characters) *</label>
                  <div className="auth-input-wrap">
                    <Lock size={16} className="auth-input-icon" />
                    <input
                      id="invite-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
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
                  <label htmlFor="invite-confirm-password">Confirm password *</label>
                  <input
                    id="invite-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                <button type="submit" className="primary-btn full-btn auth-submit-btn" disabled={submitting}>
                  <CheckCircle2 size={16} />
                  <span>{submitting ? 'Activating account...' : 'Accept Invitation & Open Admin Console'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
