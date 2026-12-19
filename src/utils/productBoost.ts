export type BoostTierId = 'spotlight' | 'growth' | 'featured' | 'takeover';
export type BoostPaymentMethod = 'Paystack' | 'Wallet' | 'Bank transfer' | 'Crypto';
export type BoostStatus =
  | 'awaiting_payment'
  | 'active'
  | 'paused'
  | 'expired'
  | 'cancelled'
  | 'rejected';

export const BOOST_MAX_CYCLES = 4;

export interface BoostPackageConfig {
  id: BoostTierId;
  name: string;
  tagline: string;
  baseDurationDays: number;
  basePriceNgn: number;
  priorityRank: number;
  placements: string[];
  recommended?: boolean;
}

export const BOOST_PACKAGES: ReadonlyArray<BoostPackageConfig> = [
  {
    id: 'spotlight',
    name: 'Quick Spotlight',
    tagline: 'Category & search priority',
    baseDurationDays: 3,
    basePriceNgn: 1500,
    priorityRank: 1,
    placements: [
      'Priority placement inside category pages & search results',
      'Promoted listing marker on product card & detail view',
      'Live view & click tracking inside Seller Centre',
    ],
  },
  {
    id: 'growth',
    name: 'Growth Boost',
    tagline: 'Trending & catalog top',
    baseDurationDays: 7,
    basePriceNgn: 3500,
    priorityRank: 2,
    recommended: true,
    placements: [
      'Higher priority in Homepage Trending & Recommended feeds',
      'Top tier inside category pages & complete catalog',
      'Live impressions, shopper clicks & remaining timer metrics',
    ],
  },
  {
    id: 'featured',
    name: 'Featured Showcase',
    tagline: 'Homepage Sponsored Picks + feeds',
    baseDurationDays: 14,
    basePriceNgn: 6500,
    priorityRank: 3,
    placements: [
      'Featured inside the Homepage Sponsored Picks showcase',
      'Top-of-feed priority across Trending, Categories & Search',
      'Extended 14-day continuous promotion & performance analytics',
    ],
  },
  {
    id: 'takeover',
    name: 'Pro Market Takeover',
    tagline: '#1 showcase priority everywhere',
    baseDurationDays: 30,
    basePriceNgn: 12000,
    priorityRank: 4,
    placements: [
      'Highest (#1) ranking in Homepage Sponsored Picks & Trending',
      'Top priority across Special Offers, Categories & Search',
      'Full 30-day flagship visibility with Pause / Resume control',
    ],
  },
] as const;

export interface BoostFeeBreakdown {
  pkg: BoostPackageConfig;
  cycles: number;
  durationDays: number;
  baseAmount: number;
  discountPercent: number;
  discountAmount: number;
  totalAmount: number;
  amountKobo: number;
}

export interface ProductBoostRecord {
  id: string;
  vendorId: string;
  shopName?: string;
  productId: string;
  productName: string;
  productCategory?: string;
  productImage?: string;
  tierId: BoostTierId;
  tierName: string;
  priorityRank: number;
  cycles: number;
  durationDays: number;
  baseAmount: number;
  discountPercent: number;
  discountAmount: number;
  feeAmount: number;
  paymentMethod: BoostPaymentMethod;
  paymentStatus: 'pending' | 'pending_confirmation' | 'paid';
  paymentReference: string;
  paidAt?: string;
  paystackVerifiedAt?: string;
  cryptoWalletId?: string;
  cryptoCoin?: string;
  cryptoSymbol?: string;
  cryptoNetwork?: string;
  cryptoAddress?: string;
  cryptoUsdtRate?: number;
  cryptoSubtotalUsdt?: number;
  cryptoTransferFeeUsdt?: number;
  cryptoTotalUsdt?: number;
  cryptoTxHash?: string;
  cryptoTxSubmittedAt?: string;
  status: BoostStatus;
  startsAt?: string;
  expiresAt?: string;
  impressions: number;
  clicks: number;
  rejectionReason?: string;
  adminNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ActiveProductBoostMeta {
  boostId: string;
  tierId: BoostTierId;
  tierName: string;
  priorityRank: number;
  expiresAt: string;
}

export function getBoostPackage(tierId?: string | null): BoostPackageConfig {
  const normalized = String(tierId || '').trim().toLowerCase();
  return BOOST_PACKAGES.find((item) => item.id === normalized) || BOOST_PACKAGES[0];
}

export function sanitizeBoostCycles(rawCycles?: number | string | null): number {
  const parsed = Math.floor(Number(rawCycles));
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(BOOST_MAX_CYCLES, parsed);
}

export function getBoostCycleDiscountPercent(cycles: number): number {
  if (cycles >= 3) return 15;
  if (cycles === 2) return 10;
  return 0;
}

export function computeBoostFeeBreakdown(
  tierId?: string | null,
  rawCycles?: number | string | null
): BoostFeeBreakdown {
  const pkg = getBoostPackage(tierId);
  const cycles = sanitizeBoostCycles(rawCycles);
  const durationDays = pkg.baseDurationDays * cycles;
  const baseAmount = pkg.basePriceNgn * cycles;
  const discountPercent = getBoostCycleDiscountPercent(cycles);
  const discountAmount = Math.round((baseAmount * discountPercent) / 100);
  const totalAmount = Math.max(0, baseAmount - discountAmount);
  return {
    pkg,
    cycles,
    durationDays,
    baseAmount,
    discountPercent,
    discountAmount,
    totalAmount,
    amountKobo: Math.round(totalAmount * 100),
  };
}

export function computeBoostExpiry(startsAtIso: string, durationDays: number): string {
  const parsed = Date.parse(startsAtIso);
  const startMs = Number.isFinite(parsed) ? parsed : Date.now();
  const safeDays = Math.max(1, Math.floor(Number(durationDays) || 3));
  return new Date(startMs + safeDays * 24 * 60 * 60 * 1000).toISOString();
}

export function isBoostRecordActive(
  boost?: Partial<ProductBoostRecord> | null,
  nowMs = Date.now()
): boolean {
  if (!boost) return false;
  if (boost.status !== 'active') return false;
  if (boost.paymentStatus !== 'paid') return false;
  if (boost.expiresAt) {
    const expiryMs = Date.parse(boost.expiresAt);
    if (Number.isFinite(expiryMs) && expiryMs <= nowMs) {
      return false;
    }
  }
  return true;
}

export function resolveEffectiveBoostStatus(
  boost?: Partial<ProductBoostRecord> | null,
  nowMs = Date.now()
): BoostStatus {
  if (!boost || !boost.status) return 'awaiting_payment';
  if (boost.status === 'active' && boost.expiresAt) {
    const expiryMs = Date.parse(boost.expiresAt);
    if (Number.isFinite(expiryMs) && expiryMs <= nowMs) {
      return 'expired';
    }
  }
  return boost.status;
}

export function buildActiveBoostSummaryMap(
  boosts: ReadonlyArray<Partial<ProductBoostRecord>>,
  nowMs = Date.now()
): Map<string, ActiveProductBoostMeta> {
  const map = new Map<string, ActiveProductBoostMeta>();
  for (const boost of boosts) {
    if (!isBoostRecordActive(boost, nowMs)) continue;
    const productId = String(boost.productId || '').trim();
    if (!productId) continue;
    const pkg = getBoostPackage(boost.tierId);
    const rank = Math.max(1, Number(boost.priorityRank || pkg.priorityRank || 1));
    const expiresAt = String(boost.expiresAt || '');
    const candidate: ActiveProductBoostMeta = {
      boostId: String(boost.id || ''),
      tierId: pkg.id,
      tierName: String(boost.tierName || pkg.name),
      priorityRank: rank,
      expiresAt,
    };
    const existing = map.get(productId);
    if (!existing) {
      map.set(productId, candidate);
      continue;
    }
    const rankDiff = candidate.priorityRank - existing.priorityRank;
    if (rankDiff > 0) {
      map.set(productId, candidate);
    } else if (rankDiff === 0 && Date.parse(candidate.expiresAt) > Date.parse(existing.expiresAt)) {
      map.set(productId, candidate);
    }
  }
  return map;
}

export interface BoostedProductLike {
  id: string;
  stock?: number;
  isBoosted?: boolean;
  boostTier?: string;
  boostPriorityRank?: number;
  boostExpiresAt?: string;
}

export function isProductBoostActive(
  product?: Partial<BoostedProductLike> | null,
  nowMs = Date.now()
): boolean {
  if (!product || !product.isBoosted) return false;
  if (product.boostExpiresAt) {
    const expiryMs = Date.parse(String(product.boostExpiresAt));
    if (Number.isFinite(expiryMs) && expiryMs <= nowMs) {
      return false;
    }
  }
  return true;
}

export function getActiveProductBoostRank(
  product?: Partial<BoostedProductLike> | null,
  nowMs = Date.now()
): number {
  if (!isProductBoostActive(product, nowMs)) return 0;
  const fallbackRank = product?.boostTier ? getBoostPackage(product.boostTier).priorityRank : 1;
  return Math.max(1, Number(product?.boostPriorityRank || fallbackRank || 1));
}

export function sortProductsWithActiveBoosts<T extends BoostedProductLike>(
  products: ReadonlyArray<T>,
  sortMode = 'featured',
  nowMs = Date.now()
): T[] {
  const list = [...products];
  if (sortMode && sortMode !== 'featured' && sortMode !== 'recommended') {
    return list;
  }
  return list
    .map((item, idx) => ({ item, idx, rank: getActiveProductBoostRank(item, nowMs) }))
    .sort((a, b) => {
      if (b.rank !== a.rank) return b.rank - a.rank;
      return a.idx - b.idx;
    })
    .map((entry) => entry.item);
}

export function selectPromotedShowcaseProducts<T extends BoostedProductLike>(
  products: ReadonlyArray<T>,
  limit = 6,
  nowMs = Date.now()
): T[] {
  const active = products.filter((p) => isProductBoostActive(p, nowMs));
  return active
    .map((item, idx) => ({
      item,
      idx,
      rank: getActiveProductBoostRank(item, nowMs),
      inStock: Number(item.stock ?? 1) > 0 ? 1 : 0,
    }))
    .sort((a, b) => {
      if (b.inStock !== a.inStock) return b.inStock - a.inStock;
      if (b.rank !== a.rank) return b.rank - a.rank;
      return a.idx - b.idx;
    })
    .slice(0, Math.max(1, limit))
    .map((entry) => entry.item);
}

export function interleavePromotedByPriority<T extends BoostedProductLike>(
  products: ReadonlyArray<T>,
  nowMs = Date.now()
): T[] {
  const active = selectPromotedShowcaseProducts(products, Math.max(1, products.length), nowMs);
  if (active.length <= 2) return active;

  const inStock: T[] = [];
  const outOfStock: T[] = [];
  for (const item of active) {
    if (Number(item.stock ?? 1) > 0) inStock.push(item);
    else outOfStock.push(item);
  }
  if (inStock.length <= 2) return [...inStock, ...outOfStock];

  // Bucket active in-stock listings by boost priority tier (4 -> 1)
  const buckets = new Map<number, T[]>([
    [4, []],
    [3, []],
    [2, []],
    [1, []],
  ]);
  for (const item of inStock) {
    const rank = Math.min(4, Math.max(1, getActiveProductBoostRank(item, nowMs)));
    buckets.get(rank)!.push(item);
  }

  // Weighted cadence favors higher-paid tiers more often while cycling lower tiers cleanly into showcase
  const weightedPattern = [4, 3, 4, 2, 3, 1];
  const ordered: T[] = [];
  let guard = inStock.length * 4;
  while (ordered.length < inStock.length && guard > 0) {
    guard -= 1;
    let progressed = false;
    for (const rank of weightedPattern) {
      const pool = buckets.get(rank);
      if (pool && pool.length > 0) {
        ordered.push(pool.shift()!);
        progressed = true;
        if (ordered.length >= inStock.length) break;
      }
    }
    if (!progressed) break;
  }

  return [...ordered, ...outOfStock];
}

export function buildCirculatingPromotedWindow<T extends BoostedProductLike>(
  products: ReadonlyArray<T>,
  offset = 0,
  windowSize = 5,
  nowMs = Date.now()
): T[] {
  const active = products.filter((p) => isProductBoostActive(p, nowMs));
  if (!active.length) return [];
  const safeWindow = Math.min(active.length, Math.max(1, Math.floor(windowSize)));
  const normalizedOffset = ((Math.floor(offset) % active.length) + active.length) % active.length;
  const result: T[] = [];
  for (let i = 0; i < safeWindow; i += 1) {
    result.push(active[(normalizedOffset + i) % active.length]);
  }
  return result;
}

export function circulateFeedWithBoosts<T extends BoostedProductLike>(
  feed: ReadonlyArray<T>,
  boostedPool: ReadonlyArray<T>,
  cycleTick = 0,
  options: {
    nowMs?: number;
    maxFeedSize?: number;
  } = {}
): T[] {
  const nowMs = options.nowMs ?? Date.now();
  const baseList = [...feed];
  const activeAds = boostedPool.filter((p) => isProductBoostActive(p, nowMs));
  if (!activeAds.length) {
    return typeof options.maxFeedSize === 'number'
      ? baseList.slice(0, Math.max(1, options.maxFeedSize))
      : baseList;
  }

  const rotatedAds = buildCirculatingPromotedWindow(activeAds, cycleTick, activeAds.length, nowMs);
  const rotatedAdIds = new Set(rotatedAds.map((p) => p.id));
  const nonAdItems = baseList.filter((p) => !rotatedAdIds.has(p.id));

  // Rotate sponsored slot checkpoints across the product feed so boosted ads circulate across positions
  const targetLen =
    typeof options.maxFeedSize === 'number'
      ? Math.max(1, options.maxFeedSize)
      : baseList.length + rotatedAds.filter((ad) => !baseList.some((b) => b.id === ad.id)).length;

  const baseCheckpoints = [0, 4, 8, 12, 16];
  const shift = ((Math.floor(cycleTick) % 3) + 3) % 3;
  const adPositions = new Set<number>();
  rotatedAds.forEach((_, idx) => {
    const rawPos = (baseCheckpoints[idx] ?? idx * 4) + (idx === 0 ? shift % Math.max(1, Math.min(3, targetLen)) : shift);
    adPositions.add(Math.min(Math.max(0, targetLen - 1), rawPos));
  });

  const result: T[] = [];
  let adIdx = 0;
  let orgIdx = 0;

  while (result.length < targetLen && (adIdx < rotatedAds.length || orgIdx < nonAdItems.length)) {
    const currentIndex = result.length;
    if (adPositions.has(currentIndex) && adIdx < rotatedAds.length) {
      result.push(rotatedAds[adIdx++]);
    } else if (orgIdx < nonAdItems.length) {
      result.push(nonAdItems[orgIdx++]);
    } else if (adIdx < rotatedAds.length) {
      result.push(rotatedAds[adIdx++]);
    } else {
      break;
    }
  }

  // Ensure any remaining rotated ads that didn't hit exact checkpoint (e.g. short list) appear cleanly
  while (result.length < targetLen && adIdx < rotatedAds.length) {
    result.push(rotatedAds[adIdx++]);
  }

  return result;
}

export function pickCirculatingSponsoredAd<T extends BoostedProductLike>(
  products: ReadonlyArray<T>,
  cycleTick = 0,
  excludeId?: string | null,
  nowMs = Date.now()
): T | null {
  const active = interleavePromotedByPriority(products, nowMs).filter(
    (p) => !excludeId || p.id !== excludeId
  );
  if (!active.length) return null;
  const idx = ((Math.floor(cycleTick) % active.length) + active.length) % active.length;
  return active[idx] || null;
}

export function formatBoostRemaining(expiresAtIso?: string | null, nowMs = Date.now()): string {
  if (!expiresAtIso) return 'Not started';
  const expiryMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expiryMs)) return 'Scheduled';
  const diffMs = expiryMs - nowMs;
  if (diffMs <= 0) return 'Expired';
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
}
