import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock3,
  Coins,
  Copy,
  CreditCard,
  Eye,
  Landmark,
  MousePointerClick,
  Package,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Rocket,
  ShieldCheck,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  BOOST_PACKAGES,
  computeBoostFeeBreakdown,
  formatBoostRemaining,
  isProductBoostActive,
  resolveEffectiveBoostStatus,
  type BoostPackageConfig,
  type BoostPaymentMethod,
  type BoostTierId,
  type ProductBoostRecord,
} from '../utils/productBoost';
import {
  DEFAULT_USDT_NGN_RATE,
  calculateCryptoCheckoutBreakdown,
  formatUsdt,
  getActiveCryptoWallets,
  type PublicCryptoSettings,
} from '../utils/cryptoPayments';
import { CryptoWalletQrPanel } from './CryptoWalletQrPanel';

export interface BoostableVendorProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  status: string;
  images?: string[];
  isBoosted?: boolean;
  boostTier?: string;
  boostTierName?: string;
  boostExpiresAt?: string;
}

export interface BoostCreatePayload {
  productId: string;
  tierId: BoostTierId;
  cycles: number;
  paymentMethod: BoostPaymentMethod;
  cryptoWalletId?: string;
  cryptoTxHash?: string;
}

export interface BoostCreateResponse {
  boost?: ProductBoostRecord;
  authorizationUrl?: string;
  bankTransfer?: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    amount: number;
    reference: string;
  } | null;
  cryptoPayment?: {
    reference: string;
    ngnFee: number;
    coin: string;
    symbol: string;
    network: string;
    address: string;
    instructions?: string;
    txHash?: string;
    usdtNgnRate: number;
    subtotalUsdt: number;
    transferFeeUsdt: number;
    totalUsdt: number;
  } | null;
}

export function VendorProductBoostManager({
  products,
  boosts,
  packages = BOOST_PACKAGES,
  spendableWalletBalance,
  paystackConfigured,
  publicCrypto,
  activeUsdtRate = DEFAULT_USDT_NGN_RATE,
  preselectedProductId,
  money,
  busy,
  onCreateBoost,
  onVerifyPaystack,
  onSubmitCryptoTx,
  onUpdateStatus,
  onRefresh,
  onOpenWallet,
  onNotify,
}: {
  products: BoostableVendorProduct[];
  boosts: ProductBoostRecord[];
  packages?: ReadonlyArray<BoostPackageConfig>;
  spendableWalletBalance: number;
  paystackConfigured: boolean;
  publicCrypto: PublicCryptoSettings;
  activeUsdtRate?: number;
  preselectedProductId?: string;
  money: (n: number) => string;
  busy: boolean;
  onCreateBoost: (payload: BoostCreatePayload) => Promise<BoostCreateResponse | null>;
  onVerifyPaystack: (reference: string) => Promise<void>;
  onSubmitCryptoTx: (boostId: string, txHash: string) => Promise<void>;
  onUpdateStatus: (boostId: string, action: 'pause' | 'resume' | 'cancel') => Promise<void>;
  onRefresh: () => Promise<void>;
  onOpenWallet: () => Promise<void>;
  onNotify?: (msg: string) => void;
}) {
  const approvedProducts = useMemo(
    () => products.filter((p) => p.status === 'approved'),
    [products]
  );
  const activeCryptoWallets = useMemo(
    () => getActiveCryptoWallets(publicCrypto),
    [publicCrypto]
  );
  const transferFeeUsdt = Number(publicCrypto?.transferFeeUsdt ?? 0.5);

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedTierId, setSelectedTierId] = useState<BoostTierId>('growth');
  const [cycles, setCycles] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<BoostPaymentMethod>(() =>
    paystackConfigured ? 'Paystack' : 'Wallet'
  );
  const [cryptoWalletId, setCryptoWalletId] = useState<string>(
    () => activeCryptoWallets[0]?.id || ''
  );
  const [cryptoTxHash, setCryptoTxHash] = useState('');
  const [pendingBankInfo, setPendingBankInfo] = useState<BoostCreateResponse['bankTransfer']>(null);
  const [pendingCryptoInfo, setPendingCryptoInfo] = useState<BoostCreateResponse['cryptoPayment']>(null);
  const [pendingCryptoBoostId, setPendingCryptoBoostId] = useState('');
  const [txDrafts, setTxDrafts] = useState<Record<string, string>>({});
  const [campaignFilter, setCampaignFilter] = useState<'all' | 'active' | 'awaiting_payment' | 'paused' | 'ended'>('all');

  useEffect(() => {
    if (preselectedProductId && approvedProducts.some((p) => p.id === preselectedProductId)) {
      setSelectedProductId(preselectedProductId);
    } else if (!selectedProductId || !approvedProducts.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(approvedProducts[0]?.id || '');
    }
  }, [preselectedProductId, approvedProducts, selectedProductId]);

  useEffect(() => {
    if (activeCryptoWallets.length && !activeCryptoWallets.some((w) => w.id === cryptoWalletId)) {
      setCryptoWalletId(activeCryptoWallets[0].id);
    }
  }, [activeCryptoWallets, cryptoWalletId]);

  const breakdown = useMemo(
    () => computeBoostFeeBreakdown(selectedTierId, cycles),
    [selectedTierId, cycles]
  );

  const cryptoBreakdown = useMemo(
    () =>
      calculateCryptoCheckoutBreakdown({
        ngnSubtotal: breakdown.totalAmount,
        couponDiscount: 0,
        usdtNgnRate: activeUsdtRate,
        transferFeeUsdt,
      }),
    [breakdown.totalAmount, activeUsdtRate, transferFeeUsdt]
  );

  const selectedProduct = useMemo(
    () => approvedProducts.find((p) => p.id === selectedProductId) || null,
    [approvedProducts, selectedProductId]
  );

  const selectedCryptoWallet = useMemo(
    () => activeCryptoWallets.find((w) => w.id === cryptoWalletId) || activeCryptoWallets[0] || null,
    [activeCryptoWallets, cryptoWalletId]
  );

  const walletEnough = spendableWalletBalance >= breakdown.totalAmount;

  const stats = useMemo(() => {
    let activeCount = 0;
    let pendingCount = 0;
    let totalImpressions = 0;
    let totalClicks = 0;
    for (const b of boosts) {
      const eff = resolveEffectiveBoostStatus(b);
      if (eff === 'active') activeCount += 1;
      if (eff === 'awaiting_payment') pendingCount += 1;
      totalImpressions += Number(b.impressions || 0);
      totalClicks += Number(b.clicks || 0);
    }
    return { activeCount, pendingCount, totalImpressions, totalClicks };
  }, [boosts]);

  const filteredBoosts = useMemo(() => {
    return boosts.filter((b) => {
      const eff = resolveEffectiveBoostStatus(b);
      if (campaignFilter === 'all') return true;
      if (campaignFilter === 'ended') {
        return ['expired', 'cancelled', 'rejected'].includes(eff);
      }
      return eff === campaignFilter;
    });
  }, [boosts, campaignFilter]);

  async function handleLaunchBoost(e: FormEvent) {
    e.preventDefault();
    if (!selectedProductId) return;
    setPendingBankInfo(null);
    setPendingCryptoInfo(null);
    setPendingCryptoBoostId('');
    const result = await onCreateBoost({
      productId: selectedProductId,
      tierId: selectedTierId,
      cycles,
      paymentMethod,
      cryptoWalletId: paymentMethod === 'Crypto' ? selectedCryptoWallet?.id : undefined,
      cryptoTxHash: paymentMethod === 'Crypto' && cryptoTxHash.trim() ? cryptoTxHash.trim() : undefined,
    });
    if (!result) return;
    if (result.authorizationUrl) {
      window.location.href = result.authorizationUrl;
      return;
    }
    if (result.bankTransfer) {
      setPendingBankInfo(result.bankTransfer);
    }
    if (result.cryptoPayment && result.boost?.id) {
      setPendingCryptoInfo(result.cryptoPayment);
      setPendingCryptoBoostId(result.boost.id);
      setCryptoTxHash('');
    }
  }

  function copyValue(val: string, label: string) {
    if (!val) return;
    navigator.clipboard?.writeText(val).then(() => {
      onNotify?.(`${label} copied.`);
    });
  }

  return (
    <div className="boost-studio" id="vendor-boosts-studio">
      <section className="admin-kpis tabular-nums" aria-label="Product promotion performance">
        <article className="admin-kpi kpi-green">
          <span><Rocket size={18} /></span>
          <small>Active boosts</small>
          <b>{stats.activeCount}</b>
          <em>Currently promoted on storefront</em>
        </article>
        <article className="admin-kpi">
          <span><Clock3 size={18} /></span>
          <small>Awaiting confirmation</small>
          <b>{stats.pendingCount}</b>
          <em>Transfer or crypto verification pending</em>
        </article>
        <article className="admin-kpi">
          <span><Eye size={18} /></span>
          <small>Promoted views</small>
          <b>{stats.totalImpressions.toLocaleString()}</b>
          <em>Impressions in Sponsored Picks</em>
        </article>
        <article className="admin-kpi">
          <span><MousePointerClick size={18} /></span>
          <small>Shopper clicks</small>
          <b>{stats.totalClicks.toLocaleString()}</b>
          <em>Product views from active boosts</em>
        </article>
      </section>

      <section className="panel">
        <div className="panel-title">
          <div>
            <span className="eyebrow">PROMOTE YOUR LISTINGS · SPONSORED PLACEMENT</span>
            <h2>Boost a Product in the Marketplace</h2>
            <p className="muted">
              Promote approved listings into Homepage Sponsored Picks, Trending feeds, top of Category Pages, and Catalog Search results.
            </p>
          </div>
          <div className="seller-header-actions">
            <button type="button" className="secondary-btn" onClick={() => void onRefresh()} disabled={busy}>
              <RefreshCw size={14} /> Refresh boosts
            </button>
          </div>
        </div>

        {!approvedProducts.length ? (
          <div className="chart-empty">
            <Package size={30} />
            <b>No approved live products available to boost</b>
            <small>
              Only published, approved products can be promoted. Publish a product or wait for admin approval first.
            </small>
          </div>
        ) : (
          <form className="boost-builder-form" onSubmit={handleLaunchBoost}>
            <div className="boost-step-block">
              <label className="boost-field-label">
                <span>1. Select approved product to promote</span>
                <select
                  required
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  disabled={busy}
                >
                  {approvedProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.category} ({money(p.price)})
                      {isProductBoostActive(p) ? ` · Boost active (${p.boostTierName || 'Promoted'})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              {selectedProduct && (
                <div className="boost-selected-preview">
                  <div className="mini-product">
                    {selectedProduct.images?.[0] ? (
                      <img src={selectedProduct.images[0]} alt={selectedProduct.name} />
                    ) : (
                      <Package size={18} />
                    )}
                  </div>
                  <div className="boost-selected-meta">
                    <b>{selectedProduct.name}</b>
                    <small className="tabular-nums">
                      {selectedProduct.category} · {money(selectedProduct.price)} · {selectedProduct.stock} in stock
                      {isProductBoostActive(selectedProduct)
                        ? ` · Active boost (${formatBoostRemaining(selectedProduct.boostExpiresAt)}) — paying by Wallet extends duration`
                        : ''}
                    </small>
                  </div>
                </div>
              )}
            </div>

            <div className="boost-step-block">
              <div className="boost-step-head">
                <b>2. Choose a promotion tier</b>
                <small>Higher tiers rank first across Sponsored Picks, Trending, and Search.</small>
              </div>
              <div className="boost-pkg-grid" role="radiogroup" aria-label="Select boost package">
                {packages.map((pkg) => {
                  const selected = selectedTierId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={
                        'boost-pkg-card' +
                        (selected ? ' is-selected' : '') +
                        (pkg.recommended ? ' is-recommended' : '')
                      }
                      onClick={() => setSelectedTierId(pkg.id)}
                      disabled={busy}
                    >
                      <div className="boost-pkg-top">
                        <div>
                          <b>{pkg.name}</b>
                          <small>{pkg.tagline}</small>
                        </div>
                        {pkg.recommended && <span className="boost-rec-label">Popular</span>}
                      </div>
                      <div className="boost-pkg-price tabular-nums">
                        <strong>{money(pkg.basePriceNgn)}</strong>
                        <span>/ {pkg.baseDurationDays} days</span>
                      </div>
                      <ul className="boost-pkg-perks">
                        {pkg.placements.map((line) => (
                          <li key={line}>
                            <Check size={13} aria-hidden="true" />
                            <span>{line}</span>
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="boost-step-row">
              <div className="boost-step-block">
                <div className="boost-step-head">
                  <b>3. Campaign duration ({breakdown.durationDays} days)</b>
                  <small>Extend for multiple cycles to save up to 15% automatically.</small>
                </div>
                <div className="boost-cycle-grid tabular-nums" role="radiogroup" aria-label="Choose boost duration multiplier">
                  {[1, 2, 3, 4].map((c) => {
                    const preview = computeBoostFeeBreakdown(selectedTierId, c);
                    const active = cycles === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        className={'boost-cycle-btn' + (active ? ' is-selected' : '')}
                        onClick={() => setCycles(c)}
                        disabled={busy}
                      >
                        <b>{preview.durationDays} days</b>
                        <span>{money(preview.totalAmount)}</span>
                        {preview.discountPercent > 0 ? (
                          <em>Save {preview.discountPercent}%</em>
                        ) : (
                          <small>Standard rate</small>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="boost-step-block">
                <div className="boost-step-head">
                  <b>4. Payment method</b>
                  <small className="tabular-nums">
                    Spendable wallet: <b>{money(spendableWalletBalance)}</b>
                  </small>
                </div>
                <div className="boost-pay-methods" role="radiogroup" aria-label="Boost payment method">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'Wallet'}
                    className={'boost-pay-btn' + (paymentMethod === 'Wallet' ? ' is-selected' : '')}
                    onClick={() => setPaymentMethod('Wallet')}
                    disabled={busy}
                  >
                    <Wallet size={16} />
                    <div>
                      <b>Marketplace Wallet</b>
                      <small className="tabular-nums">
                        {walletEnough
                          ? `Instant activation (${money(spendableWalletBalance)})`
                          : `Balance low (${money(spendableWalletBalance)})`}
                      </small>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'Paystack'}
                    className={'boost-pay-btn' + (paymentMethod === 'Paystack' ? ' is-selected' : '')}
                    onClick={() => setPaymentMethod('Paystack')}
                    disabled={busy || !paystackConfigured}
                  >
                    <CreditCard size={16} />
                    <div>
                      <b>Paystack Online</b>
                      <small>{paystackConfigured ? 'Card, Bank, USSD · Instant' : 'Not configured'}</small>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'Bank transfer'}
                    className={'boost-pay-btn' + (paymentMethod === 'Bank transfer' ? ' is-selected' : '')}
                    onClick={() => setPaymentMethod('Bank transfer')}
                    disabled={busy}
                  >
                    <Landmark size={16} />
                    <div>
                      <b>Bank Transfer</b>
                      <small>Moniepoint MFB · Admin confirms</small>
                    </div>
                  </button>
                  {publicCrypto.enabled && activeCryptoWallets.length > 0 && (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'Crypto'}
                      className={'boost-pay-btn' + (paymentMethod === 'Crypto' ? ' is-selected' : '')}
                      onClick={() => setPaymentMethod('Crypto')}
                      disabled={busy}
                    >
                      <Coins size={16} />
                      <div>
                        <b>USDT / Crypto</b>
                        <small className="tabular-nums">{formatUsdt(cryptoBreakdown.totalUsdt)}</small>
                      </div>
                    </button>
                  )}
                </div>

                {paymentMethod === 'Wallet' && !walletEnough && (
                  <div className="boost-wallet-warning">
                    <span>
                      Your spendable wallet needs {money(breakdown.totalAmount - spendableWalletBalance)} more for this campaign.
                    </span>
                    <button type="button" className="secondary-btn compact-btn" onClick={() => void onOpenWallet()}>
                      Top up Wallet
                    </button>
                  </div>
                )}
              </div>
            </div>

            {paymentMethod === 'Crypto' && activeCryptoWallets.length > 0 && (
              <div className="checkout-crypto-box">
                <div className="checkout-crypto-rate-summary tabular-nums">
                  <div>
                    <span>Rate: 1 USDT = ₦{cryptoBreakdown.usdtNgnRate.toLocaleString('en-NG')}</span>
                    <span>
                      Package: {formatUsdt(cryptoBreakdown.itemsUsdt)} + Fee: {formatUsdt(cryptoBreakdown.transferFeeUsdt)}
                    </span>
                  </div>
                  <div className="checkout-crypto-due-row">
                    <strong>Total due: {formatUsdt(cryptoBreakdown.totalUsdt)}</strong>
                    <button
                      type="button"
                      className="secondary-btn crypto-copy-inline"
                      onClick={() => copyValue(cryptoBreakdown.totalUsdt.toFixed(2), 'USDT amount')}
                    >
                      <Copy size={13} /> Copy {cryptoBreakdown.totalUsdt.toFixed(2)}
                    </button>
                  </div>
                </div>
                <div className="checkout-crypto-grid">
                  {activeCryptoWallets.map((w) => (
                    <button
                      type="button"
                      key={w.id}
                      className={'checkout-crypto-option' + (selectedCryptoWallet?.id === w.id ? ' selected' : '')}
                      onClick={() => setCryptoWalletId(w.id)}
                    >
                      <b>{w.symbol}</b>
                      <span>{w.network}</span>
                    </button>
                  ))}
                </div>
                {selectedCryptoWallet && (
                  <CryptoWalletQrPanel
                    address={selectedCryptoWallet.address}
                    coin={selectedCryptoWallet.coin}
                    symbol={selectedCryptoWallet.symbol}
                    network={selectedCryptoWallet.network}
                    amountUsdt={cryptoBreakdown.totalUsdt}
                    instructions={selectedCryptoWallet.instructions}
                    defaultMode="qr"
                    compact
                    onCopied={onNotify}
                  />
                )}
                <label className="checkout-crypto-hash-field">
                  Transaction hash / TXID (optional — you can also submit right after creating)
                  <input
                    maxLength={140}
                    value={cryptoTxHash}
                    onChange={(e) => setCryptoTxHash(e.target.value)}
                    placeholder="Paste TXID or wallet transfer reference"
                  />
                </label>
              </div>
            )}

            <div className="boost-checkout-summary tabular-nums">
              <div className="boost-summary-lines">
                <div>
                  <span>
                    {breakdown.pkg.name} · {breakdown.durationDays} days
                    {breakdown.discountPercent > 0 ? ` (${breakdown.discountPercent}% multi-cycle savings)` : ''}
                  </span>
                  <strong>{money(breakdown.totalAmount)}</strong>
                </div>
                <small>
                  {paymentMethod === 'Crypto'
                    ? `≈ ${formatUsdt(cryptoBreakdown.totalUsdt)} (${selectedCryptoWallet?.symbol || 'USDT'} · ${selectedCryptoWallet?.network || ''})`
                    : `≈ ${formatUsdt(cryptoBreakdown.itemsUsdt)}`}
                </small>
              </div>
              <button
                type="submit"
                className="primary-btn"
                disabled={busy || !selectedProductId || (paymentMethod === 'Wallet' && !walletEnough)}
              >
                <Rocket size={16} />
                {busy
                  ? 'Processing boost...'
                  : paymentMethod === 'Wallet'
                    ? `Pay ${money(breakdown.totalAmount)} from Wallet & Activate`
                    : paymentMethod === 'Paystack'
                      ? `Pay ${money(breakdown.totalAmount)} via Paystack`
                      : `Create Boost & View ${paymentMethod} Instructions`}
              </button>
            </div>
          </form>
        )}

        {pendingBankInfo && (
          <div className="transfer-card boost-instruction-card tabular-nums">
            <div className="boost-instruction-head">
              <b>Complete Bank Transfer to Activate Boost</b>
              <button type="button" className="secondary-btn compact-btn" onClick={() => setPendingBankInfo(null)}>
                Dismiss
              </button>
            </div>
            <p>
              Transfer exactly <strong>{money(pendingBankInfo.amount)}</strong> to <b>{pendingBankInfo.bankName}</b> ·{' '}
              <b>{pendingBankInfo.accountNumber}</b> ({pendingBankInfo.accountName}).
            </p>
            <p>
              Use reference <b>{pendingBankInfo.reference}</b> in your transfer narration so admin can confirm and activate your promotion.
            </p>
            <div className="boost-instruction-actions">
              <button
                type="button"
                className="secondary-btn compact-btn"
                onClick={() => copyValue(pendingBankInfo.accountNumber, 'Account number')}
              >
                <Copy size={13} /> Copy account {pendingBankInfo.accountNumber}
              </button>
              <button
                type="button"
                className="secondary-btn compact-btn"
                onClick={() => copyValue(pendingBankInfo.reference, 'Boost reference')}
              >
                <Copy size={13} /> Copy ref {pendingBankInfo.reference}
              </button>
            </div>
          </div>
        )}

        {pendingCryptoInfo && (
          <div className="transfer-card boost-instruction-card tabular-nums">
            <div className="boost-instruction-head">
              <b>Crypto Boost Payment Created ({pendingCryptoInfo.reference})</b>
              <button type="button" className="secondary-btn compact-btn" onClick={() => setPendingCryptoInfo(null)}>
                Dismiss
              </button>
            </div>
            <p>
              Send <strong>{formatUsdt(pendingCryptoInfo.totalUsdt)}</strong> ({pendingCryptoInfo.symbol} · {pendingCryptoInfo.network}) to{' '}
              <code className="word-break-all">{pendingCryptoInfo.address}</code>.
            </p>
            {pendingCryptoBoostId && !pendingCryptoInfo.txHash && (
              <div className="boost-inline-tx-row">
                <input
                  type="text"
                  value={txDrafts[pendingCryptoBoostId] || ''}
                  onChange={(e) => setTxDrafts((curr) => ({ ...curr, [pendingCryptoBoostId]: e.target.value }))}
                  placeholder="Paste crypto transaction hash / TXID..."
                />
                <button
                  type="button"
                  className="primary-btn compact-btn"
                  disabled={busy || !(txDrafts[pendingCryptoBoostId] || '').trim()}
                  onClick={() => void onSubmitCryptoTx(pendingCryptoBoostId, (txDrafts[pendingCryptoBoostId] || '').trim())}
                >
                  Submit TX Hash
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-title">
          <div>
            <span className="eyebrow">CAMPAIGN LEDGER &amp; ANALYTICS</span>
            <h2>Your Product Boost Campaigns ({boosts.length})</h2>
            <p className="muted">Track live impressions, customer clicks, remaining campaign time, and pause or resume paid promotions.</p>
          </div>
        </div>

        <div className="profit-cal-tabs verify-filter-tabs" role="tablist" aria-label="Filter boost campaigns">
          {([
            ['all', `All (${boosts.length})`],
            ['active', `Active (${stats.activeCount})`],
            ['awaiting_payment', `Awaiting Payment (${stats.pendingCount})`],
            ['paused', 'Paused'],
            ['ended', 'Ended'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={campaignFilter === key ? 'active' : ''}
              onClick={() => setCampaignFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        {!filteredBoosts.length ? (
          <div className="chart-empty compact">
            <TrendingUp size={26} />
            <b>{boosts.length ? 'No campaigns match this filter' : 'No product boost campaigns yet'}</b>
            <small>Select an approved product above to start promoting it across the marketplace.</small>
          </div>
        ) : (
          <div className="compact-order-list">
            {filteredBoosts.map((boost) => {
              const effStatus = resolveEffectiveBoostStatus(boost);
              const statusClass =
                effStatus === 'active'
                  ? 'approved'
                  : effStatus === 'rejected' || effStatus === 'cancelled'
                    ? 'rejected'
                    : 'pending';
              const txDraft = txDrafts[boost.id] || '';
              return (
                <article className="boost-campaign-row tabular-nums" key={boost.id}>
                  <div className="boost-campaign-main">
                    <div className="mini-product">
                      {boost.productImage ? (
                        <img src={boost.productImage} alt={boost.productName} />
                      ) : (
                        <Package size={18} />
                      )}
                    </div>
                    <div className="manage-main">
                      <div className="boost-campaign-title-line">
                        <b>{boost.productName}</b>
                        <span className={`status ${statusClass}`}>{effStatus.replace(/_/g, ' ')}</span>
                      </div>
                      <small>
                        {boost.tierName} · {boost.durationDays} days · {money(boost.feeAmount)} ({boost.paymentMethod} · {boost.paymentStatus.replace(/_/g, ' ')})
                        {boost.paymentMethod === 'Crypto' && boost.cryptoTotalUsdt
                          ? ` · ${formatUsdt(boost.cryptoTotalUsdt)}`
                          : ''}
                      </small>
                      <small>
                        Ref: {boost.paymentReference}
                        {effStatus === 'active' && boost.expiresAt
                          ? ` · ${formatBoostRemaining(boost.expiresAt)}`
                          : boost.expiresAt
                            ? ` · Ended ${new Date(boost.expiresAt).toLocaleDateString('en-NG')}`
                            : ''}
                        {' · '}
                        <b>{Number(boost.impressions || 0).toLocaleString()}</b> views ·{' '}
                        <b>{Number(boost.clicks || 0).toLocaleString()}</b> clicks
                      </small>
                      {boost.cryptoTxHash && (
                        <small>
                          Crypto TX: <code className="word-break-all">{boost.cryptoTxHash}</code>
                        </small>
                      )}
                      {boost.rejectionReason && (
                        <small className="boost-reason-note">Admin note: {boost.rejectionReason}</small>
                      )}
                    </div>
                  </div>

                  <div className="boost-campaign-actions">
                    {boost.paymentMethod === 'Paystack' && boost.paymentStatus !== 'paid' && effStatus === 'awaiting_payment' && (
                      <button
                        type="button"
                        className="primary-btn compact-btn"
                        disabled={busy}
                        onClick={() => void onVerifyPaystack(boost.paymentReference)}
                      >
                        <ShieldCheck size={14} /> Verify Paystack
                      </button>
                    )}

                    {boost.paymentMethod === 'Crypto' && boost.paymentStatus !== 'paid' && effStatus === 'awaiting_payment' && !boost.cryptoTxHash && (
                      <div className="boost-inline-tx-row">
                        <input
                          type="text"
                          value={txDraft}
                          onChange={(e) => setTxDrafts((curr) => ({ ...curr, [boost.id]: e.target.value }))}
                          placeholder="Enter TX hash..."
                        />
                        <button
                          type="button"
                          className="primary-btn compact-btn"
                          disabled={busy || !txDraft.trim()}
                          onClick={() => void onSubmitCryptoTx(boost.id, txDraft.trim())}
                        >
                          <CheckCircle2 size={14} /> Submit TX
                        </button>
                      </div>
                    )}

                    {effStatus === 'active' && (
                      <button
                        type="button"
                        className="secondary-btn compact-btn"
                        disabled={busy}
                        onClick={() => void onUpdateStatus(boost.id, 'pause')}
                      >
                        <PauseCircle size={14} /> Pause
                      </button>
                    )}

                    {effStatus === 'paused' && (
                      <button
                        type="button"
                        className="primary-btn compact-btn"
                        disabled={busy}
                        onClick={() => void onUpdateStatus(boost.id, 'resume')}
                      >
                        <PlayCircle size={14} /> Resume
                      </button>
                    )}

                    {boost.paymentStatus !== 'paid' && effStatus === 'awaiting_payment' && (
                      <button
                        type="button"
                        className="secondary-btn compact-btn danger-outline-btn"
                        disabled={busy}
                        onClick={() => void onUpdateStatus(boost.id, 'cancel')}
                      >
                        <XCircle size={14} /> Cancel
                      </button>
                    )}

                    {approvedProducts.some((p) => p.id === boost.productId) && (
                      <button
                        type="button"
                        className="secondary-btn compact-btn"
                        onClick={() => {
                          setSelectedProductId(boost.productId);
                          setSelectedTierId(boost.tierId);
                          document.getElementById('vendor-boosts-studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                      >
                        <Rocket size={14} /> Boost Again
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
