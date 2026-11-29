import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, RefreshCw, Send, AlertCircle } from 'lucide-react';
import {
  EMAIL_ACTIVITY_META,
  normalizeEmailActivitySettings,
  type EmailActivityKey,
  type EmailActivitySettings,
} from '../utils/cryptoQrAndEmail';

export interface EmailActivityLog {
  id: string;
  role?: string;
  recipient?: string;
  recipientName?: string;
  subject?: string;
  orderId?: string;
  orderNumber?: string;
  status: 'sent' | 'failed' | 'skipped' | string;
  reason?: string;
  messageId?: string;
  trigger?: string;
  createdAt?: string;
}

export interface AdminEmailStatusData {
  configured: boolean;
  provider?: string;
  hasApiKey?: boolean;
  hasFromAddress?: boolean;
  fromAddress?: string;
  adminRecipient?: string;
  activitySettings?: EmailActivitySettings;
  logs?: EmailActivityLog[];
}

interface AdminSendGridPanelProps {
  emailStatus: AdminEmailStatusData | null;
  onRefresh: () => Promise<void> | void;
  onToggleActivity: (nextSettings: EmailActivitySettings) => Promise<void>;
  onSendTestEmail: (recipient: string) => Promise<{ sent: boolean; message: string }>;
}

function formatTriggerLabel(trigger?: string): string {
  const t = String(trigger || 'system').trim();
  if (!t) return 'System';
  return t
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function AdminSendGridPanel({
  emailStatus,
  onRefresh,
  onToggleActivity,
  onSendTestEmail,
}: AdminSendGridPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'sent' | 'failed' | 'skipped'>('all');
  const [testRecipient, setTestRecipient] = useState(
    () => emailStatus?.adminRecipient || 'salimaminu103@gmail.com'
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [savingKey, setSavingKey] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const settings = useMemo(
    () => normalizeEmailActivitySettings(emailStatus?.activitySettings),
    [emailStatus?.activitySettings]
  );

  const logs = useMemo(
    () => (Array.isArray(emailStatus?.logs) ? emailStatus.logs : []),
    [emailStatus?.logs]
  );

  const counts = useMemo(() => {
    let sent = 0;
    let failed = 0;
    let skipped = 0;
    for (const log of logs) {
      if (log.status === 'sent') sent += 1;
      else if (log.status === 'failed') failed += 1;
      else skipped += 1;
    }
    return { total: logs.length, sent, failed, skipped };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    if (statusFilter === 'all') return logs;
    return logs.filter((log) => log.status === statusFilter);
  }, [logs, statusFilter]);

  async function handleToggle(key: EmailActivityKey) {
    setSavingKey(key);
    try {
      await onToggleActivity({
        ...settings,
        [key]: !settings[key],
      });
    } finally {
      setSavingKey('');
    }
  }

  async function handleTestSubmit(e: FormEvent) {
    e.preventDefault();
    const target = testRecipient.trim() || emailStatus?.adminRecipient || 'salimaminu103@gmail.com';
    setSendingTest(true);
    setTestFeedback(null);
    try {
      const res = await onSendTestEmail(target);
      setTestFeedback({ ok: res.sent, text: res.message });
    } catch (err) {
      setTestFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not send test email.',
      });
    } finally {
      setSendingTest(false);
    }
  }

  async function handleRefreshClick() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  const activeCount = EMAIL_ACTIVITY_META.filter((m) => settings[m.key]).length;

  return (
    <div className="email-delivery-panel" id="admin-sendgrid-panel">
      <div className="email-delivery-head">
        <div>
          <b>Transactional Emails &amp; Live Activity (SendGrid)</b>
          <small>
            {emailStatus?.configured
              ? `Active · Sender: ${emailStatus.fromAddress} · Admin alerts: ${emailStatus.adminRecipient || 'salimaminu103@gmail.com'} · ${activeCount}/${EMAIL_ACTIVITY_META.length} triggers active`
              : `Configure SENDGRID_API_KEY and EMAIL_FROM in Settings -> Secrets to deliver live emails. ${activeCount}/${EMAIL_ACTIVITY_META.length} marketplace email triggers are armed.`}
          </small>
        </div>
        <div className="sendgrid-head-actions">
          <button
            type="button"
            className="secondary-btn compact-btn"
            disabled={refreshing}
            onClick={() => void handleRefreshClick()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>{refreshing ? 'Refreshing...' : 'Refresh logs'}</span>
          </button>
          <span className={'status ' + (emailStatus?.configured ? 'approved' : 'pending')}>
            {emailStatus?.configured ? 'SendGrid Connected' : 'Awaiting Secrets'}
          </span>
        </div>
      </div>

      <div className="sendgrid-metrics-strip tabular-nums">
        <div>
          <small>Logged emails</small>
          <b>{counts.total}</b>
        </div>
        <div>
          <small>Delivered (Sent)</small>
          <b>{counts.sent}</b>
        </div>
        <div>
          <small>Failed</small>
          <b>{counts.failed}</b>
        </div>
        <div>
          <small>Skipped</small>
          <b>{counts.skipped}</b>
        </div>
      </div>

      <div className="sendgrid-triggers-grid" role="group" aria-label="SendGrid email activity triggers">
        {EMAIL_ACTIVITY_META.map((item) => {
          const enabled = settings[item.key];
          const busy = savingKey === item.key;
          return (
            <div className="sendgrid-trigger-card" key={item.key}>
              <div className="sendgrid-trigger-copy">
                <b>{item.label}</b>
                <small>{item.description}</small>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={`Toggle ${item.label}`}
                disabled={busy}
                className={'crypto-switch-btn' + (enabled ? ' is-on' : '')}
                onClick={() => void handleToggle(item.key)}
              >
                <span className="crypto-switch-track">
                  <span className="crypto-switch-thumb" />
                </span>
                <span>{busy ? 'Saving...' : enabled ? 'Active' : 'Paused'}</span>
              </button>
            </div>
          );
        })}
      </div>

      <form className="sendgrid-test-form" onSubmit={handleTestSubmit}>
        <label className="sendgrid-test-label">
          <span>Send live SendGrid test email</span>
          <div className="sendgrid-test-row">
            <input
              type="email"
              required
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              placeholder="recipient@example.com"
            />
            <button type="submit" className="primary-btn compact-btn" disabled={sendingTest}>
              <Send size={14} aria-hidden="true" />
              <span>{sendingTest ? 'Sending...' : 'Send test email'}</span>
            </button>
          </div>
        </label>
        {testFeedback && (
          <p className={'sendgrid-test-feedback ' + (testFeedback.ok ? 'is-ok' : 'is-warn')}>
            {testFeedback.ok ? (
              <CheckCircle2 size={15} aria-hidden="true" />
            ) : (
              <AlertCircle size={15} aria-hidden="true" />
            )}
            <span>{testFeedback.text}</span>
          </p>
        )}
      </form>

      <div className="sendgrid-log-toolbar">
        <b>Recent SendGrid email activity</b>
        <div className="sendgrid-filter-tabs" role="tablist" aria-label="Filter email logs">
          {(['all', 'sent', 'failed', 'skipped'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab}
              className={'sendgrid-filter-tab' + (statusFilter === tab ? ' is-active' : '')}
              onClick={() => setStatusFilter(tab)}
            >
              {tab === 'all'
                ? `All (${counts.total})`
                : tab === 'sent'
                  ? `Sent (${counts.sent})`
                  : tab === 'failed'
                    ? `Failed (${counts.failed})`
                    : `Skipped (${counts.skipped})`}
            </button>
          ))}
        </div>
      </div>

      {filteredLogs.length > 0 ? (
        <div className="admin-scroll-list email-log-list">
          {filteredLogs.slice(0, 40).map((log) => (
            <div className="manage-row email-log-row" key={log.id}>
              <div className="manage-main">
                <b>
                  {log.orderNumber || formatTriggerLabel(log.trigger)} ·{' '}
                  {String(log.role || 'recipient').toUpperCase()} ({log.recipient || 'No email'})
                </b>
                <small>
                  {log.subject}
                  {log.trigger ? ` · ${formatTriggerLabel(log.trigger)}` : ''}
                  {log.createdAt ? ` · ${new Date(log.createdAt).toLocaleString()}` : ''}
                </small>
                {log.messageId && (
                  <small className="muted">SendGrid ID: {log.messageId}</small>
                )}
                {log.reason && <small className="muted">{log.reason}</small>}
              </div>
              <span
                className={
                  'status ' +
                  (log.status === 'sent'
                    ? 'approved'
                    : log.status === 'failed'
                      ? 'rejected'
                      : 'pending')
                }
              >
                {log.status}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="chart-empty compact">
          <Mail size={26} />
          <b>No matching SendGrid activity logs</b>
          <small>
            Orders, payment confirmations, status updates, and password reset codes will be logged here automatically.
          </small>
        </div>
      )}
    </div>
  );
}
