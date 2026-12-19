import {
  getActiveProductBoostRank,
  interleavePromotedByPriority,
  selectPromotedShowcaseProducts,
  type BoostedProductLike,
} from './productBoost';

export interface StorefrontProductLike extends BoostedProductLike {
  id: string;
  name: string;
  category: string;
  price: number;
  standardPrice?: number;
  discountPercent?: number;
  discountActive?: boolean;
  description?: string;
  images?: string[];
  videos?: string[];
  stock: number;
  vendorId: string;
  vendorName?: string;
  vendorVerified?: boolean;
  status?: string;
  createdAt?: string;
  averageRating?: number;
  ratingAverage?: number;
  reviewCount?: number;
  isDigital?: boolean;
  boostId?: string;
  boostTierName?: string;
}

export interface HomepageCuratedSections<T extends StorefrontProductLike> {
  promoted: T[];
  trending: T[];
  specialOffers: T[];
  bestSellers: T[];
  recentlyAdded: T[];
  recommended: T[];
}

function getRating(p: StorefrontProductLike): number {
  return Number(p.averageRating || p.ratingAverage || 0);
}

function getReviewsCount(p: StorefrontProductLike): number {
  return Number(p.reviewCount || 0);
}

function getCreatedTimestamp(p: StorefrontProductLike): number {
  if (!p.createdAt) return 0;
  const ms = Date.parse(p.createdAt);
  return Number.isFinite(ms) ? ms : 0;
}

function hasDiscount(p: StorefrontProductLike): boolean {
  return Boolean(p.discountActive && Number(p.discountPercent || 0) > 0);
}

export function getProductDiscountBadgeText(p: StorefrontProductLike): string {
  if (!hasDiscount(p)) return '';
  const pct = Math.round(Number(p.discountPercent || 0));
  return pct > 0 ? `-${pct}%` : '';
}

export function getProductSavingsAmount(p: StorefrontProductLike): number {
  if (!hasDiscount(p)) return 0;
  const std = Number(p.standardPrice || 0);
  const curr = Number(p.price || 0);
  return std > curr ? std - curr : 0;
}

function computeTrendingScore(p: StorefrontProductLike, nowMs: number): number {
  let score = 0;
  const boostRank = getActiveProductBoostRank(p, nowMs);
  if (boostRank > 0) score += 25 + boostRank * 25;
  if (p.stock > 0) score += 20;
  if (p.vendorVerified) score += 14;
  if (hasDiscount(p)) score += 10 + Math.min(10, Number(p.discountPercent || 0) / 3);
  score += getRating(p) * 6;
  score += Math.min(15, getReviewsCount(p) * 3);
  if (p.images && p.images.length > 0) score += 8;
  return score;
}

export function curateHomepageSections<T extends StorefrontProductLike>(
  approvedProducts: T[],
  options: {
    search?: string;
    favorites?: string[];
    followedShopIds?: string[];
    nowMs?: number;
  } = {}
): HomepageCuratedSections<T> {
  const nowMs = options.nowMs ?? Date.now();
  const q = String(options.search || '').trim().toLowerCase();
  const favSet = new Set(options.favorites || []);
  const followedSet = new Set(options.followedShopIds || []);

  const filtered = q
    ? approvedProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.vendorName || '').toLowerCase().includes(q)
      )
    : approvedProducts;

  const promoted = interleavePromotedByPriority(
    selectPromotedShowcaseProducts(filtered, 24, nowMs),
    nowMs
  );

  const trending = [...filtered]
    .sort((a, b) => computeTrendingScore(b, nowMs) - computeTrendingScore(a, nowMs))
    .slice(0, 8);

  const discountedPool = filtered
    .filter((p) => hasDiscount(p))
    .sort((a, b) => {
      const boostDiff = getActiveProductBoostRank(b, nowMs) - getActiveProductBoostRank(a, nowMs);
      if (boostDiff !== 0) return boostDiff;
      return Number(b.discountPercent || 0) - Number(a.discountPercent || 0);
    });

  const specialOffers = discountedPool.slice(0, 6);

  const bestSellers = [...filtered]
    .sort((a, b) => {
      const rDiff = getReviewsCount(b) * 10 + getRating(b) * 5 - (getReviewsCount(a) * 10 + getRating(a) * 5);
      if (rDiff !== 0) return rDiff;
      const boostDiff = getActiveProductBoostRank(b, nowMs) - getActiveProductBoostRank(a, nowMs);
      if (boostDiff !== 0) return boostDiff;
      return Number(Boolean(b.vendorVerified)) - Number(Boolean(a.vendorVerified));
    })
    .slice(0, 6);

  const recentlyAdded = [...filtered]
    .sort((a, b) => getCreatedTimestamp(b) - getCreatedTimestamp(a))
    .slice(0, 6);

  const preferredCategories = new Set(
    approvedProducts.filter((p) => favSet.has(p.id)).map((p) => p.category)
  );

  // Pick diverse items prioritizing boosted items, followed shops & saved categories
  const seenCategories = new Set<string>();
  const diverseFirst: T[] = [];
  const remainder: T[] = [];

  const rankedForRec = [...filtered].sort((a, b) => {
    const aPref =
      (followedSet.has(a.vendorId) ? 25 : 0) +
      (preferredCategories.has(a.category) ? 15 : 0) +
      computeTrendingScore(a, nowMs);
    const bPref =
      (followedSet.has(b.vendorId) ? 25 : 0) +
      (preferredCategories.has(b.category) ? 15 : 0) +
      computeTrendingScore(b, nowMs);
    return bPref - aPref;
  });

  for (const item of rankedForRec) {
    if (!seenCategories.has(item.category)) {
      seenCategories.add(item.category);
      diverseFirst.push(item);
    } else {
      remainder.push(item);
    }
  }

  const recommended = [...diverseFirst, ...remainder].slice(0, 6);

  return {
    promoted,
    trending,
    specialOffers,
    bestSellers,
    recentlyAdded,
    recommended,
  };
}

export function getRelatedProducts<T extends StorefrontProductLike>(
  product: T | null,
  approvedProducts: T[],
  limit = 4
): T[] {
  if (!product) return [];
  const others = approvedProducts.filter((item) => item.id !== product.id);
  const sameCategory = others.filter((item) => item.category === product.category);
  const sameVendor = others.filter(
    (item) => item.category !== product.category && item.vendorId === product.vendorId
  );
  const fallback = others.filter(
    (item) => item.category !== product.category && item.vendorId !== product.vendorId
  );

  return [...sameCategory, ...sameVendor, ...fallback].slice(0, limit);
}
