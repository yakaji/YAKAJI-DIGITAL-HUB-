import { useEffect, useState, type FormEvent } from 'react';
import { Bell, Copy, KeyRound, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { multiAdminApi } from '../lib/appdeploy-client';
import type { ResolvedAdminContext } from '../utils/multiAdmin';

type AdminNotificationsCenterProps = {
  adminProfile: ResolvedAdminContext;
  onProfileRefresh?: () => Promise<void> | void;
  onFlash: (msg: string) => void;
  onError: (msg: string) => void;
};

export function AdminNotificationsCenter({
  adminProfile,
  onProfileRefresh,
  onFlash,
  onError,
}: AdminNotificationsCenterProps) {
  const [notificationsList, setNotificationsList] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState(false);
  const [twoFaMethod, setTwoFaMethod] = useState<'totp' | 'email_otp'>('totp');
  const [twoFaSecret, setTwoFaSecret] = useState('');
  const [twoFaVerifyCode, setTwoFaVerifyCode] = useState('');

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  async function loadNotifications() {
    setLoading(true);
    try {
      const res = await multiAdminApi.getMyNotifications();
      setNotificationsList(res.data?.notifications || []);
      setUnreadCount(Number(res.data?.unreadCount || 0));
    } catch {
      // ignore transient notification failure
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadNotifications();
  }, [adminProfile.adminId]);

  async function handleSetup2FA() {
    setBusy(true);
    try {
      const res = await multiAdminApi.setup2FA(twoFaMethod);
      setTwoFaSecret(res.data?.secret || '');
      if (twoFaMethod === 'email_otp') {
        await multiAdminApi.enable2FA({ method: 'email_otp' });
        onFlash('Email OTP 2FA enabled on your administrator account.');
        await onProfileRefresh?.();
      } else {
        onFlash('Authenticator secret generated. Enter the 6-digit code below to finish setup.');
      }
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not configure 2FA.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmTotp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await multiAdminApi.enable2FA({ method: 'totp', code: twoFaVerifyCode.trim() });
      setTwoFaSecret('');
      setTwoFaVerifyCode('');
      onFlash('TOTP authenticator two-factor security is now active.');
      await onProfileRefresh?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Invalid 6-digit verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDisable2FA() {
    setBusy(true);
    try {
      await multiAdminApi.disable2FA();
      setTwoFaSecret('');
      onFlash('Two-factor authentication disabled.');
      await onProfileRefresh?.();
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not disable 2FA.');
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) {
      onError('New password must be at least 8 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      onError('New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await multiAdminApi.changeMyPassword(pwForm);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onFlash(res.data?.message || 'Your administrator password has been updated.');
    } catch (err: any) {
      onError(err?.response?.data?.error || err?.message || 'Could not change password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel" id="admin-my-notifications">
      <div className="panel-title">
        <div>
          <span className="eyebrow">ROLE-ROUTED ALERTS · PERSONAL SECURITY</span>
          <h2>
            My Admin Notifications &amp; Alerts{' '}
            {unreadCount > 0 && <span className="status pending">{unreadCount} unread</span>}
          </h2>
          <p className="muted">
            Operational marketplace notifications routed specifically to your <b>{adminProfile.roleName}</b> responsibilities.
          </p>
        </div>
        <button type="button" className="secondary-btn" disabled={loading} onClick={() => void loadNotifications()}>
          <RefreshCw size={15} /> {loading ? 'Refreshing...' : 'Refresh alerts'}
        </button>
      </div>

      {notificationsList.length ? (
        <div className="admin-scroll-list">
          {notificationsList.slice(0, 12).map((item: any) => (
            <div className="manage-row" key={item.id}>
              <div className="manage-main">
                <b>
                  <Bell size={13} /> {item.title || 'Marketplace Alert'}
                </b>
                <small>{item.message}</small>
                <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</small>
              </div>
              <span className={'status ' + (item.read ? '' : 'pending')}>
                {item.read ? 'Read' : 'Unread'}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">No role-routed alerts yet.</p>
      )}

      {!adminProfile.isPrimaryOwner && (
        <div className="subadmin-security-grid">
          <div className="security-2fa-box">
            <div className="panel-title">
              <div>
                <h3><KeyRound size={16} /> My Two-Factor Security (2FA)</h3>
                <p className="muted">Protect your administrator login with an authenticator app or email OTP.</p>
              </div>
              <span className={'status ' + (adminProfile.twoFactorEnabled ? 'approved' : '')}>
                {adminProfile.twoFactorEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            {adminProfile.twoFactorEnabled ? (
              <div className="owner-2fa-active-bar">
                <p className="muted">Two-factor authentication is active on your account.</p>
                <button
                  type="button"
                  className="secondary-btn danger-outline-btn"
                  disabled={busy}
                  onClick={() => void handleDisable2FA()}
                >
                  Disable 2FA
                </button>
              </div>
            ) : (
              <div className="owner-2fa-setup-box">
                <div className="owner-2fa-controls">
                  <select
                    value={twoFaMethod}
                    onChange={(e) => setTwoFaMethod(e.target.value as 'totp' | 'email_otp')}
                  >
                    <option value="totp">Authenticator App (TOTP)</option>
                    <option value="email_otp">Email One-Time Code</option>
                  </select>
                  <button
                    type="button"
                    className="primary-btn compact-btn"
                    disabled={busy}
                    onClick={() => void handleSetup2FA()}
                  >
                    {twoFaMethod === 'totp' ? 'Generate Secret' : 'Enable Email OTP'}
                  </button>
                </div>

                {twoFaSecret && (
                  <form className="totp-verify-card" onSubmit={(e) => void handleConfirmTotp(e)}>
                    <div className="totp-secret-row">
                      <code>{twoFaSecret}</code>
                      <button
                        type="button"
                        className="secondary-btn compact-btn"
                        onClick={() =>
                          navigator.clipboard?.writeText(twoFaSecret).then(() => onFlash('Secret copied.'))
                        }
                      >
                        <Copy size={13} /> Copy
                      </button>
                    </div>
                    <div className="totp-code-confirm-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={twoFaVerifyCode}
                        onChange={(e) => setTwoFaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6-digit code"
                      />
                      <button type="submit" className="primary-btn compact-btn" disabled={busy || twoFaVerifyCode.length !== 6}>
                        Confirm TOTP
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          <form className="security-2fa-box" onSubmit={(e) => void handleChangePassword(e)}>
            <div className="panel-title">
              <div>
                <h3><Lock size={16} /> Update My Password</h3>
                <p className="muted">Your password is private and encrypted. Other admins cannot view it.</p>
              </div>
              <span className="status approved"><ShieldCheck size={12} /> Private</span>
            </div>
            <div className="product-form">
              <label className="full-field">
                Current password
                <input
                  type="password"
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                />
              </label>
              <label>
                New password (min 8 chars)
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                />
              </label>
              <label>
                Confirm new password
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                />
              </label>
              <button type="submit" className="primary-btn compact-btn" disabled={busy}>
                {busy ? 'Updating...' : 'Save New Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
