import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOST_PACKAGES,
  buildActiveBoostSummaryMap,
  buildCirculatingPromotedWindow,
  circulateFeedWithBoosts,
  computeBoostExpiry,
  computeBoostFeeBreakdown,
  formatBoostRemaining,
  getActiveProductBoostRank,
  interleavePromotedByPriority,
  isBoostRecordActive,
  isProductBoostActive,
  pickCirculatingSponsoredAd,
  resolveEffectiveBoostStatus,
  selectPromotedShowcaseProducts,
  sortProductsWithActiveBoosts,
  type ProductBoostRecord,
} from './productBoost';

test('BOOST_PACKAGES exposes 4 transparent packages sorted by increasing priority rank', () => {
  assert.equal(BOOST_PACKAGES.length, 4);
  assert.deepEqual(
    BOOST_PACKAGES.map((p) => p.priorityRank),
    [1, 2, 3, 4]
  );
});

test('computeBoostFeeBreakdown applies multi-cycle discounts cleanly', () => {
  const oneCycle = computeBoostFeeBreakdown('growth', 1);
  assert.equal(oneCycle.durationDays, 7);
  assert.equal(oneCycle.discountPercent, 0);
  assert.equal(oneCycle.totalAmount, 3500);
  assert.equal(oneCycle.amountKobo, 350000);

  const twoCycles = computeBoostFeeBreakdown('growth', 2);
  assert.equal(twoCycles.durationDays, 14);
  assert.equal(twoCycles.baseAmount, 7000);
  assert.equal(twoCycles.discountPercent, 10);
  assert.equal(twoCycles.discountAmount, 700);
  assert.equal(twoCycles.totalAmount, 6300);

  const threeCycles = computeBoostFeeBreakdown('takeover', 3);
  assert.equal(threeCycles.durationDays, 90);
  assert.equal(threeCycles.discountPercent, 15);
  assert.equal(threeCycles.totalAmount, 30600);
});

test('isBoostRecordActive, resolveEffectiveBoostStatus, and buildActiveBoostSummaryMap respect payment & expiry', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  const activeBoost: ProductBoostRecord = {
    id: 'b1',
    vendorId: 'v1',
    productId: 'p1',
    productName: 'Course',
    tierId: 'featured',
    tierName: 'Featured Showcase',
    priorityRank: 3,
    cycles: 1,
    durationDays: 14,
    baseAmount: 6500,
    discountPercent: 0,
    discountAmount: 0,
    feeAmount: 6500,
    paymentMethod: 'Wallet',
    paymentStatus: 'paid',
    paymentReference: 'BST-1',
    status: 'active',
    startsAt: '2026-12-10T12:00:00.000Z',
    expiresAt: computeBoostExpiry('2026-12-10T12:00:00.000Z', 14),
    impressions: 100,
    clicks: 12,
    createdAt: '2026-12-10T12:00:00.000Z',
  };
  const expiredBoost: ProductBoostRecord = {
    ...activeBoost,
    id: 'b2',
    productId: 'p2',
    expiresAt: '2026-12-16T12:00:00.000Z',
  };
  const unpaidBoost: ProductBoostRecord = {
    ...activeBoost,
    id: 'b3',
    productId: 'p3',
    paymentStatus: 'pending_confirmation',
    status: 'awaiting_payment',
  };

  assert.equal(isBoostRecordActive(activeBoost, now), true);
  assert.equal(isBoostRecordActive(expiredBoost, now), false);
  assert.equal(isBoostRecordActive(unpaidBoost, now), false);
  assert.equal(resolveEffectiveBoostStatus(expiredBoost, now), 'expired');

  const summary = buildActiveBoostSummaryMap([activeBoost, expiredBoost, unpaidBoost], now);
  assert.equal(summary.size, 1);
  assert.equal(summary.get('p1')?.priorityRank, 3);
});

test('sortProductsWithActiveBoosts prioritizes higher boost ranks in default sort and preserves explicit sorts', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  const future = '2026-12-25T12:00:00.000Z';
  const items = [
    { id: 'organic', stock: 5, isBoosted: false },
    { id: 'spotlight', stock: 5, isBoosted: true, boostTier: 'spotlight', boostPriorityRank: 1, boostExpiresAt: future },
    { id: 'takeover', stock: 5, isBoosted: true, boostTier: 'takeover', boostPriorityRank: 4, boostExpiresAt: future },
    { id: 'expired', stock: 5, isBoosted: true, boostTier: 'takeover', boostPriorityRank: 4, boostExpiresAt: '2026-12-01T12:00:00.000Z' },
  ];

  assert.equal(isProductBoostActive(items[3], now), false);
  assert.equal(getActiveProductBoostRank(items[2], now), 4);
  assert.equal(getActiveProductBoostRank(items[3], now), 0);

  const sorted = sortProductsWithActiveBoosts(items, 'featured', now);
  assert.deepEqual(
    sorted.map((x) => x.id),
    ['takeover', 'spotlight', 'organic', 'expired']
  );

  const explicit = sortProductsWithActiveBoosts(items, 'price-low', now);
  assert.deepEqual(
    explicit.map((x) => x.id),
    ['organic', 'spotlight', 'takeover', 'expired']
  );

  const showcase = selectPromotedShowcaseProducts(items, 4, now);
  assert.deepEqual(
    showcase.map((x) => x.id),
    ['takeover', 'spotlight']
  );
});

test('interleavePromotedByPriority balances boost tiers while keeping out-of-stock last', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  const future = '2026-12-25T12:00:00.000Z';
  const items = [
    { id: 't4-a', stock: 4, isBoosted: true, boostPriorityRank: 4, boostExpiresAt: future },
    { id: 't4-b', stock: 4, isBoosted: true, boostPriorityRank: 4, boostExpiresAt: future },
    { id: 't3-a', stock: 3, isBoosted: true, boostPriorityRank: 3, boostExpiresAt: future },
    { id: 't2-a', stock: 2, isBoosted: true, boostPriorityRank: 2, boostExpiresAt: future },
    { id: 't1-a', stock: 2, isBoosted: true, boostPriorityRank: 1, boostExpiresAt: future },
    { id: 'oos', stock: 0, isBoosted: true, boostPriorityRank: 4, boostExpiresAt: future },
  ];

  const interleaved = interleavePromotedByPriority(items, now);
  assert.deepEqual(
    interleaved.map((x) => x.id),
    ['t4-a', 't3-a', 't4-b', 't2-a', 't1-a', 'oos']
  );
});

test('buildCirculatingPromotedWindow wraps smoothly across offsets without duplicating cards', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  const future = '2026-12-25T12:00:00.000Z';
  const items = [
    { id: 'p1', stock: 5, isBoosted: true, boostExpiresAt: future },
    { id: 'p2', stock: 5, isBoosted: true, boostExpiresAt: future },
    { id: 'p3', stock: 5, isBoosted: true, boostExpiresAt: future },
    { id: 'p4', stock: 5, isBoosted: true, boostExpiresAt: future },
  ];

  assert.deepEqual(
    buildCirculatingPromotedWindow(items, 0, 3, now).map((x) => x.id),
    ['p1', 'p2', 'p3']
  );
  assert.deepEqual(
    buildCirculatingPromotedWindow(items, 2, 3, now).map((x) => x.id),
    ['p3', 'p4', 'p1']
  );
  assert.deepEqual(
    buildCirculatingPromotedWindow(items, -1, 3, now).map((x) => x.id),
    ['p4', 'p1', 'p2']
  );
  assert.deepEqual(
    buildCirculatingPromotedWindow(items, 1, 8, now).map((x) => x.id),
    ['p2', 'p3', 'p4', 'p1']
  );
});

test('circulateFeedWithBoosts rotates sponsored ads across product feed slots without duplicates', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  const future = '2026-12-25T12:00:00.000Z';
  const ad1 = { id: 'ad1', stock: 5, isBoosted: true, boostPriorityRank: 4, boostExpiresAt: future };
  const ad2 = { id: 'ad2', stock: 5, isBoosted: true, boostPriorityRank: 2, boostExpiresAt: future };
  const feed = [
    ad1,
    { id: 'org1', stock: 5, isBoosted: false },
    { id: 'org2', stock: 5, isBoosted: false },
    { id: 'org3', stock: 5, isBoosted: false },
    { id: 'org4', stock: 5, isBoosted: false },
    { id: 'org5', stock: 5, isBoosted: false },
  ];

  const tick0 = circulateFeedWithBoosts(feed, [ad1, ad2], 0, { nowMs: now, maxFeedSize: 6 });
  const tick1 = circulateFeedWithBoosts(feed, [ad1, ad2], 1, { nowMs: now, maxFeedSize: 6 });
  assert.equal(tick0[0].id, 'ad1');
  assert.equal(tick1[1].id, 'ad2');
  assert.equal(new Set(tick1.map((x) => x.id)).size, tick1.length);
});

test('pickCirculatingSponsoredAd cycles through promoted ads and excludes current product', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  const future = '2026-12-25T12:00:00.000Z';
  const ads = [
    { id: 'ad1', stock: 5, isBoosted: true, boostPriorityRank: 4, boostExpiresAt: future },
    { id: 'ad2', stock: 5, isBoosted: true, boostPriorityRank: 3, boostExpiresAt: future },
  ];

  assert.equal(pickCirculatingSponsoredAd(ads, 0, null, now)?.id, 'ad1');
  assert.equal(pickCirculatingSponsoredAd(ads, 1, null, now)?.id, 'ad2');
  assert.equal(pickCirculatingSponsoredAd(ads, 0, 'ad1', now)?.id, 'ad2');
});

test('formatBoostRemaining formats readable remaining windows', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');
  assert.equal(formatBoostRemaining('2026-12-19T15:30:00.000Z', now), '2d 3h left');
  assert.equal(formatBoostRemaining('2026-12-17T16:15:00.000Z', now), '4h 15m left');
  assert.equal(formatBoostRemaining('2026-12-17T10:00:00.000Z', now), 'Expired');
});
