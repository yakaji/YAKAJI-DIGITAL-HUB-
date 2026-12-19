import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Landmark,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Rocket,
  XCircle,
} from 'lucide-react';
import {
  formatBoostRemaining,
  resolveEffectiveBoostStatus,
  type ProductBoostRecord,
} from '../utils/productBoost';
import { formatUsdt } from '../utils/cryptoPayments';

export interface AdminBoostRow extends ProductBoostRecord {
  vendorEmail?: string;
  vendorPhone?: string;
  productStatus?: string;
}

export function AdminBoostQueue({
  boosts,
  money,
  busy,
  onConfirmPayment,
  onUpdateStatus,
  onRefresh,
}: {
  boosts: AdminBoostRow[];
  money: (n: number) => string;
  busy: boolean;
  onConfirmPayment: (boostId: string) => Promise<void>;
  onUpdateStatus: (
    boostId: string,
    status: 'active' | 'paused' | 'rejected' | 'expired',
    reason?: string
  ) => Promise<void>;
  onRefresh: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<'all' | 'awaiting_payment' | 'active' | 'paused' | 'ended'>('all');
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});

  const counts = useMemo(() => {
    let awaiting = 0;
    let active = 0;
    let paused = 0;
    let ended = 0;
    for (const b of boosts) {
      const eff = resolveEffectiveBoostStatus(b);
      if (eff === 'awaiting_payment' || b.paymentStatus === 'pending_confirmation') awaiting += 1;
      else if (eff === 'active') active += 1;
      else if (eff === 'paused') paused += 1;
      else ended += 1;
    }
    return { all: boosts.length, awaiting, active, paused, ended };
  }, [boosts]);

  const filtered = useMemo(() => {
    return boosts.filter((b) => {
      const eff = resolveEffectiveBoostStatus(b);
      if (filter === 'all') return true;
      if (filter === 'awaiting_payment') {
        return eff === 'awaiting_payment' || b.paymentStatus === 'pending_confirmation';
      }
      if (filter === 'ended') {
        return ['expired', 'cancelled', 'rejected'].includes(eff);
      }
      return eff === filter;
    });
  }, [boosts, filter]);

  return (
    <section className="panel" id="admin-boosts">
      <div className="panel-title">
        <div>
          <span className="eyebrow">MARKETPLACE PROMOTIONS &amp; SPONSORED LISTINGS</span>
          <h2>Vendor Product Boosts ({boosts.length})</h2>
          <p className="muted">
            Verify manual Bank Transfer and USDT Crypto boost payments, monitor active promoted listings, and pause or reject campaigns.
          </p>
        </div>
        <button type="button" className="secondary-btn" onClick={() => void onRefresh()} disabled={busy}>
          <RefreshCw size={14} /> Refresh boosts
        </button>
      </div>

      <div className="profit-cal-tabs verify-filter-tabs" role="tablist" aria-label="Filter product boost campaigns">
        {([
          ['all', `All (${counts.all})`],
          ['awaiting_payment', `Awaiting confirmation (${counts.awaiting})`],
          ['active', `Active (${counts.active})`],
          ['paused', `Paused (${counts.paused})`],
          ['ended', `Ended / Rejected (${counts.ended})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={filter === key ? 'active' : ''}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {!filtered.length ? (
        <div className="chart-empty compact">
          <Rocket size={26} />
          <b>{boosts.length ? 'No boost campaigns in this filter' : 'No vendor product boost campaigns yet'}</b>
          <small>Promoted campaigns launched by approved vendors appear here.</small>
        </div>
      ) : (
        <div className="compact-order-list">
          {filtered.map((item) => {
            const effStatus = resolveEffectiveBoostStatus(item);
            const reasonDraft = reasonDrafts[item.id] || '';
            const statusClass =
              effStatus === 'active'
                ? 'approved'
                : effStatus === 'rejected' || effStatus === 'cancelled'
                  ? 'rejected'
                  : 'pending';
            const needsManualConfirm =
              ['Bank transfer', 'Crypto'].includes(item.paymentMethod) &&
              item.paymentStatus === 'pending_confirmation';

            return (
              <article className="admin-verify-card tabular-nums" key={item.id}>
                <div className="admin-verify-card-top">
                  <div className="admin-verify-card-title">
                    <div className="admin-verify-name-line">
                      <b>{item.productName}</b>
                      <span className={`status ${statusClass}`}>{effStatus.replace(/_/g, ' ')}</span>
                    </div>
                    <small>
                      Shop: <b>{item.shopName || 'Vendor'}</b>
                      {item.vendorEmail ? ` · ${item.vendorEmail}` : ''}
                      {item.vendorPhone ? ` · ${item.vendorPhone}` : ''}
                    </small>
                    <small>
                      Package: <b>{item.tierName}</b> ({item.durationDays} days · Priority #{item.priorityRank}) · Fee:{' '}
                      <b>{money(item.feeAmount)}</b> via <b>{item.paymentMethod}</b> ({item.paymentStatus.replace(/_/g, ' ')}) · Ref{' '}
                      <b>{item.paymentReference}</b>
                    </small>
                    {item.paymentMethod === 'Crypto' && (
                      <small>
                        Crypto due: <b>{formatUsdt(Number(item.cryptoTotalUsdt || 0))}</b> ({item.cryptoSymbol || 'USDT'} · {item.cryptoNetwork || ''})
                        {item.cryptoTxHash ? (
                          <>
                            {' '}
                            · TX: <code className="word-break-all">{item.cryptoTxHash}</code>
                          </>
                        ) : (
                          ' · TX hash not attached yet'
                        )}
                      </small>
                    )}
                    <small>
                      Performance: <b>{Number(item.impressions || 0).toLocaleString()}</b> views ·{' '}
                      <b>{Number(item.clicks || 0).toLocaleString()}</b> clicks
                      {item.expiresAt ? ` · ${formatBoostRemaining(item.expiresAt)}` : ''}
                      {item.rejectionReason ? ` · Note: ${item.rejectionReason}` : ''}
                    </small>
                  </div>

                  <div className="admin-verify-card-controls">
                    {needsManualConfirm && (
                      <button
                        type="button"
                        className="primary-btn compact-btn"
                        disabled={busy}
                        onClick={() => void onConfirmPayment(item.id)}
                      >
                        {item.paymentMethod === 'Crypto' ? <Coins size={14} /> : <Landmark size={14} />}
                        {item.paymentMethod === 'Crypto' ? 'Confirm Crypto & Activate' : 'Confirm Transfer & Activate'}
                      </button>
                    )}
                    {effStatus === 'active' && (
                      <button
                        type="button"
                        className="secondary-btn compact-btn"
                        disabled={busy}
                        onClick={() => void onUpdateStatus(item.id, 'paused', reasonDraft.trim() || undefined)}
                      >
                        <PauseCircle size={14} /> Pause
                      </button>
                    )}
                    {effStatus === 'paused' && item.paymentStatus === 'paid' && (
                      <button
                        type="button"
                        className="primary-btn compact-btn"
                        disabled={busy}
                        onClick={() => void onUpdateStatus(item.id, 'active')}
                      >
                        <PlayCircle size={14} /> Resume
                      </button>
                    )}
                  </div>
                </div>

                {effStatus !== 'rejected' && effStatus !== 'cancelled' && (
                  <div className="admin-verify-decision-bar">
                    <input
                      type="text"
                      value={reasonDraft}
                      onChange={(e) => setReasonDrafts((curr) => ({ ...curr, [item.id]: e.target.value }))}
                      placeholder="Optional note or rejection reason..."
                    />
                    <div className="admin-verify-decision-btns">
                      {effStatus !== 'active' && item.paymentStatus === 'paid' && (
                        <button
                          type="button"
                          className="primary-btn compact-btn"
                          disabled={busy}
                          onClick={() => void onUpdateStatus(item.id, 'active', reasonDraft.trim() || undefined)}
                        >
                          <CheckCircle2 size={14} /> Activate
                        </button>
                      )}
                      <button
                        type="button"
                        className="secondary-btn compact-btn danger-outline-btn"
                        disabled={busy}
                        onClick={() =>
                          void onUpdateStatus(
                            item.id,
                            'rejected',
                            reasonDraft.trim() || 'Promotion rejected by marketplace moderation.'
                          )
                        }
                      >
                        <XCircle size={14} /> Reject
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
