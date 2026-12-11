import { useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Lock,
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
  const [showFeeds, setShowFeeds] = useState(false);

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
          <span className="eyebrow">PRIMARY OWNER · TEAM GOVERNANCE</span>
          <h2>Owner &amp; Team Summary</h2>
          <p className="muted">
            Add trusted team admins, assign exact roles, or remove an administrator anytime. Only you hold Primary Owner authority.
          </p>
        </div>
        <span className="owner-lock-label">
          <Lock size={14} /> Primary Owner Protected
        </span>
      </div>

      {loadError && (
        <div className="auth-alert auth-alert-error" role="alert">
          <p>{loadError}</p>
        </div>
      )}

      <div className="owner-summary-strip tabular-nums" aria-busy={loading}>
        <button type="button" className="owner-stat-btn" onClick={() => jump('all')}>
          <span className="owner-stat-icon"><UserCheck size={17} /></span>
          <div>
            <small>Active team</small>
            <b>{metrics.activeAdministrators}</b>
            <em>Of {metrics.totalAdministrators} total admins</em>
          </div>
        </button>

        <button type="button" className="owner-stat-btn" onClick={() => jump('invitations')}>
          <span className="owner-stat-icon"><UserPlus size={17} /></span>
          <div>
            <small>Pending invites</small>
            <b>{metrics.pendingInvitations}</b>
            <em>Waiting to accept</em>
          </div>
        </button>

        <button type="button" className="owner-stat-btn" onClick={() => jump('suspended')}>
          <span className="owner-stat-icon"><UserX size={17} /></span>
          <div>
            <small>Suspended</small>
            <b>{metrics.suspendedAdministrators}</b>
            <em>Access paused</em>
          </div>
        </button>

        <button type="button" className="owner-stat-btn" onClick={() => jump('roles')}>
          <span className="owner-stat-icon"><KeyRound size={17} /></span>
          <div>
            <small>Roles &amp; access</small>
            <b>{metrics.totalRoles}</b>
            <em>{metrics.customRoles} custom role{metrics.customRoles === 1 ? '' : 's'}</em>
          </div>
        </button>
      </div>

      <div className="owner-feed-toggle-bar">
        <button
          type="button"
          className="secondary-btn compact-btn"
          aria-expanded={showFeeds}
          onClick={() => setShowFeeds((v) => !v)}
        >
          <Activity size={14} />
          {showFeeds ? 'Hide recent security feeds' : 'Show recent logins & audit activity'}
          {showFeeds ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        <div className="owner-quick-links">
          <button type="button" className="view-all-link" onClick={() => jump('all')}>
            <Users size={14} /> View Team List
          </button>
          <button type="button" className="view-all-link" onClick={() => jump('logs')}>
            Activity Logs
          </button>
          <button type="button" className="view-all-link" onClick={() => jump('security')}>
            Alerts &amp; 2FA
          </button>
        </div>
      </div>

      {showFeeds && (
        <div className="owner-audit-feeds-grid">
          <article className="owner-feed-card">
            <div className="owner-feed-head">
              <b><ShieldCheck size={15} /> Recent Admin Logins</b>
              <button type="button" className="view-all-link" onClick={() => jump('security')}>
                View all
              </button>
            </div>
            {overview?.recentLogins?.length ? (
              <div className="owner-feed-list tabular-nums">
                {overview.recentLogins.slice(0, 4).map((ev) => (
                  <div className="owner-feed-row" key={ev.id}>
                    <div>
                      <strong>{ev.adminName || ev.email}</strong>
                      <small>
                        {ev.roleName} · {new Date(ev.createdAt).toLocaleString()}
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
              <b><KeyRound size={15} /> Team &amp; Role Updates</b>
              <button type="button" className="view-all-link" onClick={() => jump('logs')}>
                Audit logs
              </button>
            </div>
            {overview?.recentPermissionChanges?.length ? (
              <div className="owner-feed-list tabular-nums">
                {overview.recentPermissionChanges.slice(0, 4).map((log) => (
                  <div className="owner-feed-row" key={log.id}>
                    <div>
                      <strong>{log.summary || log.actionPerformed}</strong>
                      <small>
                        By {log.adminName} · {new Date(log.createdAt).toLocaleString()}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No role or permission changes recorded yet.</p>
            )}
          </article>

          <article className="owner-feed-card">
            <div className="owner-feed-head">
              <b><Activity size={15} /> Sensitive Actions</b>
              <button type="button" className="view-all-link" onClick={() => jump('logs')}>
                Full log
              </button>
            </div>
            {overview?.recentSensitiveActivities?.length ? (
              <div className="owner-feed-list tabular-nums">
                {overview.recentSensitiveActivities.slice(0, 4).map((log) => (
                  <div className="owner-feed-row" key={log.id}>
                    <div>
                      <strong>{log.summary || log.actionPerformed}</strong>
                      <small>
                        {log.adminName} · {new Date(log.createdAt).toLocaleString()}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">No sensitive financial or security operations recorded yet.</p>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
