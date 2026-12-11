import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Coins,
  CreditCard,
  History,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { CryptoWalletQrPanel } from './CryptoWalletQrPanel';
import {
  CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT,
  calculateCryptoWalletTopupBreakdown,
  formatUsdt,
  type CryptoWalletConfig,
  type CryptoWithdrawalNetworkConfig,
} from '../utils/cryptoPayments';
import {
  CRYPTO_WITHDRAWAL_MAX_USDT,
  CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT,
  CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT,
  CUSTOMER_NGN_WITHDRAWAL_FEE,
  CUSTOMER_NGN_WITHDRAWAL_MAX,
  CUSTOMER_NGN_WITHDRAWAL_MIN,
  resolveCustomerWithdrawalQuote,
} from '../utils/withdrawalRules';
import {
  WALLET_QUICK_FUND_AMOUNTS,
  WALLET_WORKSPACES,
  buildUnifiedWalletFeed,
  computeWalletMetrics,
  filterUnifiedWalletFeed,
  type CustomerWithdrawalLike,
  type UnifiedWalletActivityItem,
  type WalletActivityFilter,
  type WalletSummaryLike,
  type WalletWorkspaceTab,
} from '../utils/walletWorkspace';

export type CustomerWithdrawalFormState = {
  withdrawMethod: 'bank' | 'crypto';
  amount: string;
  amountUsdt: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  cryptoCoin: string;
  cryptoSymbol: string;
  cryptoNetwork: string;
  cryptoAddress: string;
  cryptoMemo: string;
};

type CustomerWalletWorkspaceProps = {
  user: { userId?: string; id?: string; name?: string; email?: string; role?: string } | null;
  activeTab: WalletWorkspaceTab;
  onTabChange: (tab: WalletWorkspaceTab) => void;
  walletSummary: WalletSummaryLike;
  customerWithdrawals: CustomerWithdrawalLike[];
  activeUsdtRate: number;
  paystackReady: boolean;
  activeCryptoWallets: CryptoWalletConfig[];
  enabledWithdrawalUsdtNetworks: CryptoWithdrawalNetworkConfig[];
  walletTopupAmount: string;
  setWalletTopupAmount: (value: string) => void;
  walletTopupMethod: string;
  setWalletTopupMethod: (value: string) => void;
  walletTopupEmail: string;
  setWalletTopupEmail: (value: string) => void;
  walletTopupCryptoWalletId: string;
  setWalletTopupCryptoWalletId: (value: string) => void;
  walletTopupCryptoTxHash: string;
  setWalletTopupCryptoTxHash: (value: string) => void;
  walletCryptoTxDrafts: Record<string, string>;
  setWalletCryptoTxDrafts: (
    updater:
      | Record<string, string>
      | ((prev: Record<string, string>) => Record<string, string>)
  ) => void;
  walletCryptoTxBusyId: string;
  walletTopupBusy: boolean;
  customerWithdrawalForm: CustomerWithdrawalFormState;
  setCustomerWithdrawalForm: (form: CustomerWithdrawalFormState) => void;
  customerWithdrawalBusy: boolean;
  onBackHome: () => void;
  onSignIn: () => void;
  onRefreshWallet: () => void;
  onStartWalletTopup: (e: FormEvent) => void;
  onSubmitWalletTopupCryptoTx: (topupId: string, overrideHash?: string) => void;
  onRequestCustomerWithdrawal: (e: FormEvent) => void;
  money: (amount: number) => string;
  usdtText: (ngnAmount: number) => string;
  flash: (msg: string) => void;
};

function renderWorkspaceIcon(tab: WalletWorkspaceTab) {
  if (tab === 'overview') return <LayoutDashboard size={17} />;
  if (tab === 'fund') return <ArrowDownLeft size={17} />;
  if (tab === 'withdraw') return <ArrowUpRight size={17} />;
  return <History size={17} />;
}

function getStatusBadgeClass(status: string): string {
  const s = String(status || '').toLowerCase();
  if (s === 'completed' || s === 'approved' || s === 'paid') return 'approved';
  if (s === 'rejected' || s === 'failed' || s === 'cancelled') return 'rejected';
  return 'pending';
}

function formatActivityDate(iso?: string): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Just now';
  return d.toLocaleString();
}

export function CustomerWalletWorkspace({
  user,
  activeTab,
  onTabChange,
  walletSummary,
  customerWithdrawals,
  activeUsdtRate,
  paystackReady,
  activeCryptoWallets,
  enabledWithdrawalUsdtNetworks,
  walletTopupAmount,
  setWalletTopupAmount,
  walletTopupMethod,
  setWalletTopupMethod,
  walletTopupEmail,
  setWalletTopupEmail,
  walletTopupCryptoWalletId,
  setWalletTopupCryptoWalletId,
  walletTopupCryptoTxHash,
  setWalletTopupCryptoTxHash,
  walletCryptoTxDrafts,
  setWalletCryptoTxDrafts,
  walletCryptoTxBusyId,
  walletTopupBusy,
  customerWithdrawalForm,
  setCustomerWithdrawalForm,
  customerWithdrawalBusy,
  onBackHome,
  onSignIn,
  onRefreshWallet,
  onStartWalletTopup,
  onSubmitWalletTopupCryptoTx,
  onRequestCustomerWithdrawal,
  money,
  usdtText,
  flash,
}: CustomerWalletWorkspaceProps) {
  const [activityFilter, setActivityFilter] = useState<WalletActivityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const activeTabDef = WALLET_WORKSPACES.find((t) => t.id === activeTab) || WALLET_WORKSPACES[0];

  const metrics = useMemo(
    () => computeWalletMetrics(walletSummary, customerWithdrawals),
    [walletSummary, customerWithdrawals]
  );

  const unifiedFeed = useMemo(
    () => buildUnifiedWalletFeed(walletSummary, customerWithdrawals),
    [walletSummary, customerWithdrawals]
  );

  const filteredFeed = useMemo(
    () => filterUnifiedWalletFeed(unifiedFeed, activityFilter, searchQuery),
    [unifiedFeed, activityFilter, searchQuery]
  );

  const pendingTopups = useMemo(
    () =>
      (Array.isArray(walletSummary?.topups) ? walletSummary.topups : []).filter(
        (t) => String(t?.status || '') === 'pending'
      ),
    [walletSummary?.topups]
  );

  const selectedTopupWallet =
    activeCryptoWallets.find((w) => w.id === walletTopupCryptoWalletId) ||
    activeCryptoWallets[0] ||
    null;

  const topupBreakdown = calculateCryptoWalletTopupBreakdown({
    ngnAmount: Number(walletTopupAmount) || 0,
    usdtNgnRate: activeUsdtRate,
    feeUsdt: CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT,
  });

  const custWithdrawMethod = customerWithdrawalForm.withdrawMethod === 'crypto' ? 'crypto' : 'bank';
  const custQuote = resolveCustomerWithdrawalQuote({
    method: custWithdrawMethod,
    amountNgn: customerWithdrawalForm.amount,
    amountUsdt: customerWithdrawalForm.amountUsdt,
    usdtNgnRate: activeUsdtRate,
  });

  const custCryptoNetworks = enabledWithdrawalUsdtNetworks;
  const selectedCustNet =
    custCryptoNetworks.find(
      (n) =>
        n.symbol.toUpperCase() === String(customerWithdrawalForm.cryptoSymbol || 'USDT').toUpperCase() &&
        n.network.toLowerCase() === String(customerWithdrawalForm.cryptoNetwork || '').toLowerCase()
    ) ||
    custCryptoNetworks[0] ||
    null;

  const fixedBankFee = Number(walletSummary?.topupFee ?? 100);
  const parsedFundAmount = Number(walletTopupAmount) || 0;

  const renderActivityRow = (item: UnifiedWalletActivityItem) => (
    <div className="wallet-activity-row-wrap" key={item.key}>
      <div className="wallet-activity-row tabular-nums">
        <div className="wallet-activity-main">
          <div className={'wallet-activity-icon ' + (item.isCredit ? 'is-credit' : 'is-debit')}>
            {item.isCredit ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
          </div>
          <div className="wallet-activity-text">
            <b>{item.title}</b>
            <small>{item.subtitle}</small>
            <small className="wallet-activity-time">{formatActivityDate(item.createdAt)}</small>
          </div>
        </div>
        <div className="wallet-activity-right">
          <div className="wallet-activity-amount">
            <strong className={item.isCredit ? 'is-credit' : 'is-debit'}>
              {item.isCredit ? '+' : '-'}
              {money(item.amountNgn)}
            </strong>
            {typeof item.amountUsdt === 'number' && item.amountUsdt > 0 && (
              <small>{formatUsdt(item.amountUsdt)}</small>
            )}
          </div>
          <span className={'status ' + getStatusBadgeClass(item.status)}>{item.status}</span>
        </div>
      </div>

      {item.needsCryptoTxHash && (
        <div className="wallet-crypto-tx-inline">
          <input
            type="text"
            maxLength={140}
            aria-label={`Transaction hash for top-up ${item.id}`}
            value={walletCryptoTxDrafts[item.id] ?? ''}
            onChange={(e) =>
              setWalletCryptoTxDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
            }
            placeholder={
              item.cryptoTxHash
                ? `Update TX hash (current: ${item.cryptoTxHash})`
                : 'Paste your blockchain TX hash / TXID'
            }
          />
          <button
            type="button"
            className="secondary-btn"
            disabled={walletCryptoTxBusyId === item.id}
            onClick={() => onSubmitWalletTopupCryptoTx(item.id)}
          >
            {walletCryptoTxBusyId === item.id
              ? 'Saving...'
              : item.cryptoTxHash
                ? 'Update TX hash'
                : 'Submit TX hash'}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <main className="workspace wallet-workspace-shell">
      <button type="button" className="back-link" onClick={onBackHome}>
        <ArrowLeft size={16} /> Back to marketplace
      </button>

      <div className="workspace-heading wallet-heading">
        <div>
          <span className="eyebrow">YOUR MONEY</span>
          <h1>My wallet</h1>
          <p>{activeTabDef.description}</p>
        </div>
        {user && (
          <button
            type="button"
            className="secondary-btn wallet-refresh-btn"
            onClick={onRefreshWallet}
          >
            <RefreshCw size={15} /> Refresh balance
          </button>
        )}
      </div>

      {!user ? (
        <div className="panel centered wallet-auth-gate">
          <Wallet size={32} />
          <h2>Sign in to access your wallet</h2>
          <p className="muted">
            View your available balance, fund with Paystack, Bank Transfer, or USDT Crypto, and track payouts.
          </p>
          <button type="button" className="primary-btn" onClick={onSignIn}>
            Sign in
          </button>
        </div>
      ) : (
        <div className="wallet-saas-layout">
          <aside className="wallet-sidebar" aria-label="Wallet sections">
            <div className="wallet-sidebar-section-label">WALLET SECTIONS</div>
            <nav className="wallet-sidebar-nav" aria-label="Wallet navigation">
              {WALLET_WORKSPACES.map((tab) => {
                const isActive = activeTab === tab.id;
                const badgeCount = tab.id === 'history' ? metrics.totalPendingCount : 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={'wallet-sidebar-btn' + (isActive ? ' active' : '')}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => onTabChange(tab.id)}
                  >
                    <span className="wallet-sidebar-btn-left">
                      {renderWorkspaceIcon(tab.id)}
                      <span>{tab.label}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span className="wallet-sidebar-count" title="Pending verification">
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="wallet-sidebar-footer">
              <div className="wallet-rate-note tabular-nums">
                <Coins size={14} />
                <span>1 USDT = ₦{activeUsdtRate.toLocaleString('en-NG')}</span>
              </div>
              <button
                type="button"
                className="wallet-sidebar-util-btn"
                onClick={onRefreshWallet}
              >
                <RefreshCw size={14} />
                <span>Sync live status</span>
              </button>
            </div>
          </aside>

          <div className="wallet-workspace-main">
            {activeTab === 'overview' && (
              <>
                <div className="wallet-hero-grid">
                  <section className="wallet-balance-card tabular-nums" aria-label="Wallet balance">
                    <div className="wallet-balance-top">
                      <span>Available wallet balance</span>
                      <ShieldCheck size={17} />
                    </div>
                    <strong className="wallet-balance-figure">{money(metrics.balance)}</strong>
                    <p className="wallet-balance-sub">
                      ≈ {usdtText(metrics.balance)} · Live rate 1 USDT = ₦{activeUsdtRate.toLocaleString('en-NG')}
                    </p>
                    <div className="wallet-hero-actions">
                      <button
                        type="button"
                        className="wallet-hero-primary"
                        onClick={() => onTabChange('fund')}
                      >
                        <Plus size={16} /> Add Money
                      </button>
                      <button
                        type="button"
                        className="wallet-hero-secondary"
                        onClick={() => onTabChange('withdraw')}
                      >
                        <ArrowUpRight size={16} /> Withdraw Money
                      </button>
                    </div>
                  </section>

                  <div className="wallet-kpi-stack tabular-nums">
                    <div className="wallet-stat-card">
                      <small>Total Credited</small>
                      <b>+{money(metrics.totalCredited)}</b>
                      <span>
                        {metrics.topupsCount} funding request{metrics.topupsCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="wallet-stat-card">
                      <small>Used &amp; Withdrawn</small>
                      <b>{money(metrics.totalDebited)}</b>
                      <span>
                        {metrics.withdrawalsCount} withdrawal{metrics.withdrawalsCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="wallet-stat-card">
                      <small>Pending Requests</small>
                      <b>{metrics.totalPendingCount}</b>
                      <span>
                        {metrics.totalPendingCount > 0
                          ? `${metrics.pendingTopupsCount} deposit · ${metrics.pendingWithdrawalsCount} payout`
                          : 'All requests settled'}
                      </span>
                    </div>
                  </div>
                </div>

                <section className="panel wallet-limits-panel">
                  <div className="panel-title">
                    <div>
                      <h2>Fees &amp; transaction limits</h2>
                      <p>Transparent fixed fees across Paystack, Naira bank transfer, and USDT networks.</p>
                    </div>
                  </div>
                  <div className="wallet-limits-grid tabular-nums">
                    <div className="wallet-limit-cell">
                      <small>Bank / Paystack Top-Up</small>
                      <b>{money(fixedBankFee)} fee</b>
                      <span>₦100 – ₦5,000,000 per request</span>
                    </div>
                    <div className="wallet-limit-cell">
                      <small>USDT Crypto Top-Up</small>
                      <b>{CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT} USDT fee</b>
                      <span>
                        {activeCryptoWallets.length > 0
                          ? `${activeCryptoWallets.length} active deposit network${activeCryptoWallets.length === 1 ? '' : 's'}`
                          : 'Currently unavailable'}
                      </span>
                    </div>
                    <div className="wallet-limit-cell">
                      <small>Naira Bank Withdrawal</small>
                      <b>{money(CUSTOMER_NGN_WITHDRAWAL_FEE)} fee</b>
                      <span>
                        Min {money(CUSTOMER_NGN_WITHDRAWAL_MIN)} · Max {money(CUSTOMER_NGN_WITHDRAWAL_MAX)}
                      </span>
                    </div>
                    <div className="wallet-limit-cell">
                      <small>USDT Crypto Withdrawal</small>
                      <b>{CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT} USDT fee</b>
                      <span>
                        {custCryptoNetworks.length > 0
                          ? `Min ${CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT} · Max ${CRYPTO_WITHDRAWAL_MAX_USDT} USDT`
                          : 'Currently paused'}
                      </span>
                    </div>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-title">
                    <div>
                      <h2>Recent wallet activity</h2>
                      <p>Latest wallet credits, order payments, top-ups, and withdrawal payouts.</p>
                    </div>
                    <button
                      type="button"
                      className="view-all-link"
                      onClick={() => onTabChange('history')}
                    >
                      View all ({unifiedFeed.length}) <ArrowRight size={14} />
                    </button>
                  </div>
                  {unifiedFeed.length ? (
                    <div className="wallet-activity-list">
                      {unifiedFeed.slice(0, 5).map(renderActivityRow)}
                    </div>
                  ) : (
                    <div className="wallet-empty-state">
                      <p className="muted">No wallet transactions or requests yet.</p>
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => onTabChange('fund')}
                      >
                        Add money to get started
                      </button>
                    </div>
                  )}
                </section>
              </>
            )}

            {activeTab === 'fund' && (
              <>
                <section className="panel" id="wallet-fund">
                  <div className="panel-title">
                    <div>
                      <h2>Add money to wallet</h2>
                      <p>
                        Fund instantly with Paystack, or submit a Bank Transfer ({money(fixedBankFee)} fee) or USDT Crypto ({CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT}.00 USDT fee).
                      </p>
                    </div>
                    <div className="wallet-inline-balance tabular-nums">
                      <small>Balance</small>
                      <b>{money(metrics.balance)}</b>
                    </div>
                  </div>

                  <form className="wallet-form" onSubmit={onStartWalletTopup}>
                    <div className="wallet-field-block">
                      <span className="wallet-field-label">Quick amount</span>
                      <div className="wallet-quick-amounts" role="group" aria-label="Quick top-up amounts">
                        {WALLET_QUICK_FUND_AMOUNTS.map((preset) => {
                          const isSelected = Number(walletTopupAmount) === preset;
                          return (
                            <button
                              key={preset}
                              type="button"
                              className={'wallet-amount-chip tabular-nums' + (isSelected ? ' is-selected' : '')}
                              aria-pressed={isSelected}
                              onClick={() => setWalletTopupAmount(String(preset))}
                            >
                              {money(preset)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="wallet-field-block">
                      Amount to credit (₦)
                      <input
                        type="number"
                        min="100"
                        max="5000000"
                        step="1"
                        required
                        value={walletTopupAmount}
                        onChange={(e) => setWalletTopupAmount(e.target.value)}
                        placeholder="e.g. 5000"
                      />
                      <small>Minimum ₦100 · Maximum ₦5,000,000 per deposit</small>
                    </label>

                    <div className="wallet-field-block">
                      <span className="wallet-field-label">Payment method</span>
                      <div className="wallet-method-grid" role="group" aria-label="Funding payment method">
                        <button
                          type="button"
                          disabled={!paystackReady}
                          aria-pressed={walletTopupMethod === 'Paystack'}
                          className={
                            'wallet-method-card' +
                            (walletTopupMethod === 'Paystack' ? ' is-selected' : '')
                          }
                          onClick={() => setWalletTopupMethod('Paystack')}
                        >
                          <div className="wallet-method-head">
                            <CreditCard size={17} />
                            <b>Paystack</b>
                          </div>
                          <small>
                            {paystackReady
                              ? `Card / Bank / USSD · ${money(fixedBankFee)} fee`
                              : 'Paystack not connected'}
                          </small>
                        </button>

                        <button
                          type="button"
                          aria-pressed={walletTopupMethod === 'Bank transfer'}
                          className={
                            'wallet-method-card' +
                            (walletTopupMethod === 'Bank transfer' ? ' is-selected' : '')
                          }
                          onClick={() => setWalletTopupMethod('Bank transfer')}
                        >
                          <div className="wallet-method-head">
                            <Building2 size={17} />
                            <b>Bank transfer</b>
                          </div>
                          <small>Manual transfer · {money(fixedBankFee)} fee</small>
                        </button>

                        <button
                          type="button"
                          disabled={activeCryptoWallets.length === 0}
                          aria-pressed={walletTopupMethod === 'Crypto'}
                          className={
                            'wallet-method-card' +
                            (walletTopupMethod === 'Crypto' ? ' is-selected' : '')
                          }
                          onClick={() => setWalletTopupMethod('Crypto')}
                        >
                          <div className="wallet-method-head">
                            <Coins size={17} />
                            <b>Crypto (USDT)</b>
                          </div>
                          <small>
                            {activeCryptoWallets.length > 0
                              ? `${[...new Set(activeCryptoWallets.map((w) => w.symbol))].join(' / ')} · ${CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT}.00 USDT fee`
                              : 'Currently unavailable'}
                          </small>
                        </button>
                      </div>
                    </div>

                    {walletTopupMethod === 'Paystack' && (
                      <label className="wallet-field-block">
                        Email address for Paystack
                        <input
                          type="email"
                          required
                          value={walletTopupEmail || user?.email || ''}
                          onChange={(e) => setWalletTopupEmail(e.target.value)}
                          placeholder="name@example.com"
                        />
                      </label>
                    )}

                    {walletTopupMethod === 'Crypto' && activeCryptoWallets.length > 0 && (
                      <div className="checkout-crypto-box">
                        <div className="checkout-crypto-rate-summary tabular-nums">
                          <div>
                            <span>Exchange rate: 1 USDT = ₦{topupBreakdown.usdtNgnRate.toLocaleString('en-NG')}</span>
                            <span>
                              Wallet credit: {formatUsdt(topupBreakdown.depositUsdt)} + Crypto fee:{' '}
                              {formatUsdt(topupBreakdown.feeUsdt)}
                            </span>
                          </div>
                          <div className="checkout-crypto-due-row">
                            <strong>Exact total to send: {formatUsdt(topupBreakdown.totalUsdt)}</strong>
                          </div>
                        </div>
                        <div className="checkout-crypto-head">
                          <b>
                            <Coins size={15} /> Choose receiving network
                          </b>
                        </div>
                        <div className="checkout-crypto-grid">
                          {activeCryptoWallets.map((w) => (
                            <button
                              type="button"
                              key={w.id}
                              className={
                                'checkout-crypto-option' +
                                (selectedTopupWallet?.id === w.id ? ' selected' : '')
                              }
                              onClick={() => setWalletTopupCryptoWalletId(w.id)}
                            >
                              <b>{w.symbol}</b>
                              <span>{w.network}</span>
                            </button>
                          ))}
                        </div>
                        {selectedTopupWallet && (
                          <CryptoWalletQrPanel
                            address={selectedTopupWallet.address}
                            coin={selectedTopupWallet.coin}
                            symbol={selectedTopupWallet.symbol}
                            network={selectedTopupWallet.network}
                            amountUsdt={
                              topupBreakdown.totalUsdt > 0 ? topupBreakdown.totalUsdt : undefined
                            }
                            instructions={selectedTopupWallet.instructions}
                            defaultMode="qr"
                            compact
                            onCopied={flash}
                          />
                        )}
                        <label className="checkout-crypto-hash-field">
                          Transaction hash / TXID (optional — you can paste after sending)
                          <input
                            maxLength={140}
                            value={walletTopupCryptoTxHash}
                            onChange={(e) => setWalletTopupCryptoTxHash(e.target.value)}
                            placeholder="Paste TXID if you have already transferred"
                          />
                        </label>
                      </div>
                    )}

                    <div className="checkout-note tabular-nums">
                      {walletTopupMethod === 'Crypto' ? (
                        <>
                          Wallet credit: <b>{money(parsedFundAmount)}</b> ({formatUsdt(topupBreakdown.depositUsdt)}) · Fixed crypto fee: <b>{formatUsdt(CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT)}</b> · Total to send: <strong>{formatUsdt(topupBreakdown.totalUsdt)}</strong>
                        </>
                      ) : (
                        <>
                          Wallet credit: <b>{money(parsedFundAmount)}</b> · Fixed fee: <b>{money(fixedBankFee)}</b> · Total payment: <strong>{money(parsedFundAmount + fixedBankFee)}</strong>
                        </>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="primary-btn"
                      disabled={
                        walletTopupBusy ||
                        !walletTopupAmount ||
                        (walletTopupMethod === 'Paystack' && !paystackReady)
                      }
                    >
                      {walletTopupBusy
                        ? 'Preparing wallet funding...'
                        : walletTopupMethod === 'Paystack'
                          ? 'Continue to Paystack funding'
                          : walletTopupMethod === 'Crypto'
                            ? 'Continue to crypto wallet funding'
                            : 'Continue to manual bank funding'}
                    </button>
                  </form>
                </section>

                {pendingTopups.length > 0 && (
                  <section className="panel">
                    <div className="panel-title">
                      <div>
                        <h2>Pending deposits awaiting confirmation ({pendingTopups.length})</h2>
                        <p>Attach your blockchain TX hash for crypto deposits or refresh status.</p>
                      </div>
                      <button type="button" className="secondary-btn" onClick={onRefreshWallet}>
                        Refresh status
                      </button>
                    </div>
                    <div className="wallet-activity-list">
                      {pendingTopups.map((t) => {
                        const item = unifiedFeed.find((u) => u.kind === 'topup' && u.id === t.id);
                        return item ? renderActivityRow(item) : null;
                      })}
                    </div>
                  </section>
                )}
              </>
            )}

            {activeTab === 'withdraw' && (
              <>
                <section className="panel" id="wallet-withdraw">
                  <div className="panel-title">
                    <div>
                      <h2>Withdraw money from wallet</h2>
                      <p>
                        Choose Naira bank transfer ({money(CUSTOMER_NGN_WITHDRAWAL_FEE)} fee, max {money(CUSTOMER_NGN_WITHDRAWAL_MAX)}) or USDT cryptocurrency ({CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT} USDT fee, max {CRYPTO_WITHDRAWAL_MAX_USDT} USDT). Reserved funds return if rejected.
                      </p>
                    </div>
                    <div className="wallet-inline-balance tabular-nums">
                      <small>Available</small>
                      <b>{money(metrics.balance)}</b>
                    </div>
                  </div>

                  <div className="withdraw-method-tabs" role="tablist" aria-label="Customer withdrawal method">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={custWithdrawMethod === 'bank'}
                      className={'withdraw-method-tab' + (custWithdrawMethod === 'bank' ? ' is-active' : '')}
                      onClick={() =>
                        setCustomerWithdrawalForm({
                          ...customerWithdrawalForm,
                          withdrawMethod: 'bank',
                        })
                      }
                    >
                      <b>Naira Bank Transfer</b>
                      <small>
                        Fee {money(CUSTOMER_NGN_WITHDRAWAL_FEE)} · Max {money(CUSTOMER_NGN_WITHDRAWAL_MAX)}
                      </small>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={custWithdrawMethod === 'crypto'}
                      className={'withdraw-method-tab' + (custWithdrawMethod === 'crypto' ? ' is-active' : '')}
                      onClick={() =>
                        setCustomerWithdrawalForm({
                          ...customerWithdrawalForm,
                          withdrawMethod: 'crypto',
                          ...(selectedCustNet
                            ? {
                                cryptoCoin: selectedCustNet.coin,
                                cryptoSymbol: selectedCustNet.symbol,
                                cryptoNetwork: selectedCustNet.network,
                              }
                            : {}),
                        })
                      }
                    >
                      <b>USDT Cryptocurrency</b>
                      <small>
                        {custCryptoNetworks.length > 0
                          ? `Fee ${CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT} USDT · Max ${CRYPTO_WITHDRAWAL_MAX_USDT} USDT`
                          : 'Currently paused'}
                      </small>
                    </button>
                  </div>

                  <form className="product-form" onSubmit={onRequestCustomerWithdrawal}>
                    {custWithdrawMethod === 'bank' ? (
                      <>
                        <label>
                          Amount to receive (₦)
                          <input
                            type="number"
                            min={CUSTOMER_NGN_WITHDRAWAL_MIN}
                            max={CUSTOMER_NGN_WITHDRAWAL_MAX}
                            step="1"
                            required
                            value={customerWithdrawalForm.amount}
                            onChange={(e) =>
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                amount: e.target.value,
                              })
                            }
                            placeholder={`${CUSTOMER_NGN_WITHDRAWAL_MIN} – ${CUSTOMER_NGN_WITHDRAWAL_MAX}`}
                          />
                          <small>
                            Min {money(CUSTOMER_NGN_WITHDRAWAL_MIN)} · Max {money(CUSTOMER_NGN_WITHDRAWAL_MAX)} per request
                          </small>
                        </label>
                        <label>
                          Bank name
                          <input
                            required
                            value={customerWithdrawalForm.bankName}
                            onChange={(e) =>
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                bankName: e.target.value,
                              })
                            }
                            placeholder="e.g. Moniepoint"
                          />
                        </label>
                        <label>
                          10-digit account number
                          <input
                            required
                            inputMode="numeric"
                            pattern="[0-9]{10}"
                            maxLength={10}
                            value={customerWithdrawalForm.accountNumber}
                            onChange={(e) =>
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                accountNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                              })
                            }
                            placeholder="0123456789"
                          />
                        </label>
                        <label>
                          Account name
                          <input
                            required
                            value={customerWithdrawalForm.accountName}
                            onChange={(e) =>
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                accountName: e.target.value,
                              })
                            }
                            placeholder="Account holder name"
                          />
                        </label>
                        <div className="full-field checkout-note tabular-nums">
                          {custQuote.ok ? (
                            <>
                              Amount to receive: <b>{money(custQuote.quote.amountNgn)}</b> · Customer Naira fee:{' '}
                              <b>{money(CUSTOMER_NGN_WITHDRAWAL_FEE)}</b> · Total wallet debit:{' '}
                              <strong>{money(custQuote.quote.totalDebitedNgn)}</strong>
                            </>
                          ) : (
                            <>
                              Enter between {money(CUSTOMER_NGN_WITHDRAWAL_MIN)} and{' '}
                              {money(CUSTOMER_NGN_WITHDRAWAL_MAX)}. Customer Naira withdrawal fee:{' '}
                              <b>{money(CUSTOMER_NGN_WITHDRAWAL_FEE)}</b>.
                            </>
                          )}
                        </div>
                      </>
                    ) : custCryptoNetworks.length === 0 ? (
                      <div className="full-field checkout-note" role="status">
                        <b>USDT crypto withdrawals are currently paused on Yakaji Digital Hub.</b> Please switch to{' '}
                        <b>Naira Bank Transfer</b> above to withdraw from your wallet.
                      </div>
                    ) : (
                      <>
                        <label>
                          Amount to receive (USDT)
                          <input
                            type="number"
                            min={CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT}
                            max={CRYPTO_WITHDRAWAL_MAX_USDT}
                            step="0.01"
                            required
                            value={customerWithdrawalForm.amountUsdt}
                            onChange={(e) =>
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                amountUsdt: e.target.value,
                              })
                            }
                            placeholder={`${CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT}.00 – ${CRYPTO_WITHDRAWAL_MAX_USDT}.00`}
                          />
                          <small>
                            Min {CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT} USDT · Max {CRYPTO_WITHDRAWAL_MAX_USDT} USDT per request
                          </small>
                        </label>
                        <label>
                          Receiving USDT network
                          <select
                            required
                            value={
                              selectedCustNet
                                ? `${selectedCustNet.symbol}::${selectedCustNet.network}`
                                : ''
                            }
                            onChange={(e) => {
                              const [sym, net] = e.target.value.split('::');
                              const preset = custCryptoNetworks.find(
                                (p) => p.symbol === sym && p.network === net
                              );
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                cryptoCoin: preset?.coin || 'Tether USD',
                                cryptoSymbol: sym || 'USDT',
                                cryptoNetwork: net || (selectedCustNet?.network ?? ''),
                              });
                            }}
                          >
                            {custCryptoNetworks.map((opt) => (
                              <option
                                key={opt.id || `${opt.symbol}-${opt.network}`}
                                value={`${opt.symbol}::${opt.network}`}
                              >
                                {opt.symbol} · {opt.network}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="full-field">
                          Destination wallet address ({selectedCustNet?.symbol || 'USDT'} ·{' '}
                          {selectedCustNet?.network || 'USDT'})
                          <input
                            required
                            minLength={16}
                            maxLength={160}
                            value={customerWithdrawalForm.cryptoAddress}
                            onChange={(e) =>
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                cryptoAddress: e.target.value.trim(),
                              })
                            }
                            placeholder="Paste your receiving USDT wallet address carefully"
                          />
                        </label>
                        <label className="full-field">
                          Tag / Memo (optional)
                          <input
                            maxLength={64}
                            value={customerWithdrawalForm.cryptoMemo}
                            onChange={(e) =>
                              setCustomerWithdrawalForm({
                                ...customerWithdrawalForm,
                                cryptoMemo: e.target.value,
                              })
                            }
                            placeholder="Optional network tag"
                          />
                        </label>
                        <div className="full-field crypto-withdraw-summary tabular-nums">
                          {custQuote.ok ? (
                            <>
                              <div>
                                <span>Amount you receive</span>
                                <b>
                                  {formatUsdt(custQuote.quote.amountUsdt)} (≈ {money(custQuote.quote.amountNgn)})
                                </b>
                              </div>
                              <div>
                                <span>Customer crypto withdrawal fee</span>
                                <b>
                                  +{formatUsdt(custQuote.quote.feeUsdt)} (≈ {money(custQuote.quote.feeNgn)})
                                </b>
                              </div>
                              <div className="crypto-withdraw-net">
                                <span>Total wallet debit</span>
                                <strong>
                                  {formatUsdt(custQuote.quote.totalDebitedUsdt)} (
                                  {money(custQuote.quote.totalDebitedNgn)})
                                </strong>
                              </div>
                              <small>
                                Rate: 1 USDT = ₦{activeUsdtRate.toLocaleString('en-NG')} · Max {CRYPTO_WITHDRAWAL_MAX_USDT} USDT per request.
                              </small>
                            </>
                          ) : (
                            <small>
                              Enter between {CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT} and {CRYPTO_WITHDRAWAL_MAX_USDT} USDT. Customer crypto withdrawal fee is {CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT} USDT.
                            </small>
                          )}
                        </div>
                      </>
                    )}
                    <button
                      type="submit"
                      className="primary-btn"
                      disabled={
                        customerWithdrawalBusy ||
                        (custWithdrawMethod === 'bank'
                          ? !customerWithdrawalForm.amount
                          : custCryptoNetworks.length === 0 || !customerWithdrawalForm.amountUsdt)
                      }
                    >
                      {customerWithdrawalBusy
                        ? 'Submitting withdrawal request...'
                        : custWithdrawMethod === 'crypto'
                          ? 'Submit crypto withdrawal'
                          : 'Submit bank withdrawal'}
                    </button>
                  </form>
                </section>

                <section className="panel">
                  <div className="panel-title">
                    <div>
                      <h2>My withdrawal requests ({customerWithdrawals.length})</h2>
                      <p>Track payout approvals to your Nigerian bank account or USDT wallet.</p>
                    </div>
                    {customerWithdrawals.length > 0 && (
                      <button
                        type="button"
                        className="view-all-link"
                        onClick={() => {
                          setActivityFilter('withdrawals');
                          onTabChange('history');
                        }}
                      >
                        Open in history <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                  {customerWithdrawals.length ? (
                    <div className="wallet-activity-list">
                      {unifiedFeed
                        .filter((item) => item.kind === 'withdrawal')
                        .slice(0, 6)
                        .map(renderActivityRow)}
                    </div>
                  ) : (
                    <p className="muted">No withdrawal requests yet.</p>
                  )}
                </section>
              </>
            )}

            {activeTab === 'history' && (
              <section className="panel">
                <div className="panel-title">
                  <div>
                    <h2>Wallet history &amp; requests</h2>
                    <p>Search or filter wallet ledger entries, top-ups, and withdrawal requests.</p>
                  </div>
                  <button type="button" className="secondary-btn" onClick={onRefreshWallet}>
                    Refresh status
                  </button>
                </div>

                <div className="wallet-activity-toolbar">
                  <div className="wallet-filter-chips" role="group" aria-label="Filter wallet activity">
                    {(
                      [
                        { id: 'all', label: 'All Activity', count: unifiedFeed.length },
                        { id: 'transactions', label: 'Transactions', count: metrics.transactionsCount },
                        { id: 'topups', label: 'Top-Ups', count: metrics.topupsCount },
                        { id: 'withdrawals', label: 'Withdrawals', count: metrics.withdrawalsCount },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        className={'wallet-filter-chip' + (activityFilter === chip.id ? ' active' : '')}
                        aria-pressed={activityFilter === chip.id}
                        onClick={() => setActivityFilter(chip.id)}
                      >
                        {chip.label} <span>{chip.count}</span>
                      </button>
                    ))}
                  </div>

                  <div className="wallet-search-box">
                    <Search size={15} />
                    <input
                      type="search"
                      aria-label="Search wallet activity"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by reference, bank, method, or TXID..."
                    />
                  </div>
                </div>

                {filteredFeed.length ? (
                  <div className="wallet-activity-list">
                    {filteredFeed.map(renderActivityRow)}
                  </div>
                ) : (
                  <div className="wallet-empty-state">
                    <p className="muted">
                      {unifiedFeed.length === 0
                        ? 'No wallet transactions, top-ups, or withdrawals recorded yet.'
                        : 'No matching activity found for your current filter.'}
                    </p>
                    {unifiedFeed.length === 0 ? (
                      <button
                        type="button"
                        className="primary-btn"
                        onClick={() => onTabChange('fund')}
                      >
                        Add money to wallet
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => {
                          setActivityFilter('all');
                          setSearchQuery('');
                        }}
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
