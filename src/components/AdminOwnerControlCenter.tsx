import { useEffect, useState } from 'react';
import {
  Activity,
  FileCheck2,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { multiAdminApi, type OwnerOverviewResponse } from '../lib/appdeploy-client';

export type MultiAdminTab =
  | 'all'
  | 'add'
  | 'roles'
  | 'permissions'
  | 'logs'
  | 'suspended'
  | 'invitations'
  | 'notifications'
  | 'security';

type AdminOwnerControlCenterProps = {
  refreshKey?: number;
  onJumpToManagement: (tab: MultiAdminTab) => void;
};

export function AdminOwnerControlCenter({
  refreshKey = 0,
  onJumpToManagement,
}: AdminOwnerControlCenterProps) {
  const [overview, setOverview] = useState<OwnerOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  async function loadOverview() {
    setLoading(true);
    setLoadError('');
    try {
      const res = await multiAdminApi.getOverview();
      setOverview(res.data || null);
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.error || err?.message || 'Could not load Owner Control Center overview.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadOverview();
  }, [refreshKey]);

  const metrics = overview?.metrics || {
    totalAdministrators: 1,
    activeAdministrators: 1,
    suspendedAdministrators: 0,
    pendingInvitations: 0,
    totalRoles: 8,
    customRoles: 0,
  };

  function jump(tab: MultiAdminTab) {
    onJumpToManagement(tab);
    window.setTimeout(() => {
      document.getElementById('admin-management')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  return (
    <section className="panel owner-control-panel" id="admin-owner-control">
      <div className="panel-title">
        <div>
          <span className="eyebrow">PRIMARY OWNER AUTHORITY · IMMUTABLE SUPER ADMIN</span>
          <h2>Owner Control Center</h2>
          <p className="muted">
            Oversee appointed marketplace administrators, role permissions, login telemetry, and protected operational governance.
          </p>
        </div>
        <div className="admin-support-header-actions">
          <span className="status approved">
            <Lock size={13} /> Owner Protection Locked
          </span>
          <button
            type="button"
            className="secondary-btn"
            disabled={loading}
            onClick={() => void loadOverview()}
          >
            <RefreshCw size={15} /> {loading ? 'Syncing...' : 'Sync Governance'}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="auth-alert auth-alert-error" role="alert">
          <p>{loadError}</p>
        </div>
      )}

      <div className="multi-admin-kpi-grid tabular-nums">
        <article className="admin-kpi kpi-green">
          <span><Users size={18} /></span>
          <small>Total administrators</small>
          <b>{metrics.totalAdministrators}</b>
          <em>Includes Primary Owner</em>
        </article>
        <article className="admin-kpi">
          <span><UserCheck size={18} /></span>
          <small>Active admins</small>
          <b>{metrics.activeAdministrators}</b>
          <em>Verified console access</em>
        </article>
        <article className="admin-kpi">
          <span><UserX size={18} /></span>
          <small>Suspended admins</small>
          <b>{metrics.suspendedAdministrators}</b>
          <em>Sessions revoked immediately</em>
        </article>
        <article className="admin-kpi">
          <span><UserPlus size={18} /></span>
          <small>Pending invitations</small>
          <b>{metrics.pendingInvitations}</b>
          <em>Awaiting password activation</em>
        </article>
        <article className="admin-kpi">
          <span><KeyRound size={18} /></span>
          <small>Administrator roles</small>
          <b>{metrics.totalRoles}</b>
          <em>{metrics.customRoles} custom role{metrics.customRoles === 1 ? '' : 's'}</em>
        </article>
      </div>

      <div className="owner-quick-actions-row">
        <button type="button" className="primary-btn" onClick={() => jump('add')}>
          <Plus size={15} /> Add New Administrator
        </button>
        <button type="button" className="secondary-btn" onClick={() => jump('roles')}>
          <KeyRound size={15} /> Create Custom Role
        </button>
        <button type="button" className="secondary-btn" onClick={() => jump('logs')}>
          <FileCheck2 size={15} /> Immutable Activity Logs
        </button>
        <button type="button" className="secondary-btn" onClick={() => jump('notifications')}>
          <ShieldCheck size={15} /> Admin Notification Routing
        </button>
        <button type="button" className="secondary-btn" onClick={() => jump('security')}>
          <ShieldAlert size={15} /> Login Monitor &amp; 2FA
        </button>
      </div>

      <div className="owner-audit-feeds-grid">
        <article className="owner-feed-card">
          <div className="owner-feed-head">
            <b><ShieldCheck size={15} /> Recent Admin Logins</b>
            <button type="button" className="view-all-link" onClick={() => jump('security')}>
              View all
            </button>
          </div>
          {overview?.recentLogins?.length ? (
            <div className="owner-feed-list">
              {overview.recentLogins.slice(0, 5).map((ev) => (
                <div className="owner-feed-row" key={ev.id}>
                  <div>
                    <strong>{ev.adminName || ev.email}</strong>
                    <small>
                      {ev.roleName} · {ev.ipAddress || 'unknown IP'} ·{' '}
                      {new Date(ev.createdAt).toLocaleString()}
                    </small>
                  </div>
                  <span
                    className={
                      'status ' +
                      (ev.outcome === 'success'
                        ? 'approved'
                        : ev.outcome === '2fa_challenge' || ev.outcome === 'logout'
                          ? 'pending'
                          : 'rejected')
                    }
                  >
                    {ev.outcome.replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No administrator login events recorded yet.</p>
          )}
        </article>

        <article className="owner-feed-card">
          <div className="owner-feed-head">
            <b><KeyRound size={15} /> Recent Permission &amp; Role Changes</b>
            <button type="button" className="view-all-link" onClick={() => jump('logs')}>
              Audit logs
            </button>
          </div>
          {overview?.recentPermissionChanges?.length ? (
            <div className="owner-feed-list">
              {overview.recentPermissionChanges.slice(0, 5).map((log) => (
                <div className="owner-feed-row" key={log.id}>
                  <div>
                    <strong>{log.summary || log.actionPerformed}</strong>
                    <small>
                      By {log.adminName} · {new Date(log.createdAt).toLocaleString()}
                    </small>
                  </div>
                  <span className="status">{log.actionPerformed.replace(/_/g, ' ')}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No role or permission changes recorded yet.</p>
          )}
        </article>

        <article className="owner-feed-card">
          <div className="owner-feed-head">
            <b><Activity size={15} /> Recent Sensitive Actions</b>
            <button type="button" className="view-all-link" onClick={() => jump('logs')}>
              Full ledger
            </button>
          </div>
          {overview?.recentSensitiveActivities?.length ? (
            <div className="owner-feed-list">
              {overview.recentSensitiveActivities.slice(0, 5).map((log) => (
                <div className="owner-feed-row" key={log.id}>
                  <div>
                    <strong>{log.summary || log.actionPerformed}</strong>
                    <small>
                      {log.adminName} ({log.roleName}) · {new Date(log.createdAt).toLocaleString()}
                    </small>
                  </div>
                  <span className="status pending">{log.category}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">No sensitive financial or security operations recorded yet.</p>
          )}
        </article>
      </div>
    </section>
  );
}
