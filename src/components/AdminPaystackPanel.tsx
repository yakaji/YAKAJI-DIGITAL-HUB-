import { useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, CreditCard, RefreshCw } from 'lucide-react';
import type { PaystackStatusSummary } from '../utils/paystack';

interface AdminPaystackPanelProps {
  paystackStatus: PaystackStatusSummary | null;
  onRefresh: () => Promise<void> | void;
  onCopied?: (msg: string) => void;
}

export function AdminPaystackPanel({
  paystackStatus,
  onRefresh,
  onCopied,
}: AdminPaystackPanelProps) {
  const [refreshing, setRefreshing] = useState(false);

  const configured = Boolean(paystackStatus?.paystackConfigured);
  const valid = Boolean(paystackStatus?.paystackValid);
  const mode = paystackStatus?.mode || 'missing';
  const callbackOrigin =
    paystackStatus?.callbackOrigin ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const webhookPath = paystackStatus?.webhookPath || '/api/payments/paystack/webhook';
  const fullWebhookUrl = `${callbackOrigin.replace(/\/+$/, '')}${webhookPath}`;

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  function copyWebhookUrl() {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(fullWebhookUrl).then(() => {
      onCopied?.('Paystack webhook URL copied to clipboard.');
    });
  }

  const badgeText = valid
    ? mode === 'live'
      ? 'Paystack Live Connected'
      : 'Paystack Test Connected'
    : configured
      ? 'Check Secret Key'
      : 'Awaiting Secret Key';

  const modeLabel = valid
    ? mode === 'live'
      ? 'Live mode'
      : 'Test mode'
    : configured
      ? mode === 'unknown'
        ? 'Invalid prefix'
        : 'Key check failed'
      : 'Not connected';

  return (
    <div className="email-delivery-panel" id="admin-paystack-panel">
      <div className="email-delivery-head">
        <div>
          <b>Paystack Payment Gateway</b>
          <small>
            {paystackStatus?.message ||
              'Checking Paystack Secret Key connection status on the server.'}
          </small>
        </div>
        <div className="sendgrid-head-actions">
          <button
            type="button"
            className="secondary-btn compact-btn"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>{refreshing ? 'Checking...' : 'Check Paystack connection'}</span>
          </button>
          <span className={'status ' + (valid ? 'approved' : configured ? 'rejected' : 'pending')}>
            {badgeText}
          </span>
        </div>
      </div>

      <div className="sendgrid-metrics-strip tabular-nums">
        <div>
          <small>Gateway status</small>
          <b>{valid ? 'Connected' : 'Disconnected'}</b>
        </div>
        <div>
          <small>Active mode</small>
          <b>{modeLabel}</b>
        </div>
        <div>
          <small>Checkout &amp; Wallet</small>
          <b>{valid ? 'Live across 4 flows' : 'Awaiting key'}</b>
        </div>
        <div>
          <small>Return callback origin</small>
          <b className="word-break-all">{callbackOrigin}</b>
        </div>
      </div>

      <div className="checkout-note paystack-admin-note">
        <div className="paystack-admin-note-head">
          {valid ? (
            <CheckCircle2 size={16} aria-hidden="true" />
          ) : (
            <AlertCircle size={16} aria-hidden="true" />
          )}
          <b>
            {valid
              ? 'Paystack is active for Orders, Wallet Top-ups, Affiliate Registration & Shop Verification.'
              : 'Add PAYSTACK_SECRET_KEY in your environment Secrets to enable Paystack.'}
          </b>
        </div>
        <small>
          {valid
            ? 'All Paystack transactions initialize on the server with dynamic origin callbacks and verify via Paystack before crediting wallets or marking orders paid.'
            : 'Set PAYSTACK_SECRET_KEY (starting with sk_live_ or sk_test_) in hosting/environment Secrets, then click Check Paystack connection. Manual Bank Transfer and Crypto remain active.'}
        </small>
        <div className="paystack-webhook-row">
          <span>
            <CreditCard size={14} aria-hidden="true" /> Webhook endpoint:{' '}
            <code>{fullWebhookUrl}</code>
          </span>
          <button
            type="button"
            className="secondary-btn compact-btn"
            onClick={copyWebhookUrl}
          >
            <Copy size={13} aria-hidden="true" /> Copy webhook URL
          </button>
        </div>
      </div>
    </div>
  );
}
