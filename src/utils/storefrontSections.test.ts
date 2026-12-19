import test from 'node:test';
import assert from 'node:assert/strict';
import {
  curateHomepageSections,
  getProductDiscountBadgeText,
  getProductSavingsAmount,
  getRelatedProducts,
  type StorefrontProductLike,
} from './storefrontSections';

const sampleProducts: StorefrontProductLike[] = [
  {
    id: 'p1',
    name: 'Master AI Course',
    category: 'Digital Courses',
    price: 12000,
    standardPrice: 15000,
    discountPercent: 20,
    discountActive: true,
    stock: 100,
    vendorId: 'v1',
    vendorVerified: true,
    averageRating: 5,
    reviewCount: 4,
    images: ['img1.jpg'],
    createdAt: '2026-10-01T10:00:00.000Z',
  },
  {
    id: 'p2',
    name: 'Studio Wireless Mic',
    category: 'Electronics',
    price: 32000,
    stock: 8,
    vendorId: 'v1',
    vendorVerified: true,
    averageRating: 4.5,
    reviewCount: 2,
    images: ['img2.jpg'],
    createdAt: '2026-11-15T10:00:00.000Z',
  },
  {
    id: 'p3',
    name: 'Leather Tote Bag',
    category: 'Fashion',
    price: 16000,
    standardPrice: 20000,
    discountPercent: 20,
    discountActive: true,
    stock: 5,
    vendorId: 'v2',
    vendorVerified: false,
    averageRating: 4.8,
    reviewCount: 8,
    images: ['img3.jpg'],
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'p4',
    name: 'Brand Kit Template',
    category: 'Digital Courses',
    price: 8500,
    stock: 50,
    vendorId: 'v3',
    vendorVerified: false,
    images: ['img4.jpg'],
    createdAt: '2026-12-10T10:00:00.000Z',
  },
];

test('curateHomepageSections segments trending, specialOffers, bestSellers, recentlyAdded, and recommended cleanly', () => {
  const result = curateHomepageSections(sampleProducts, {
    followedShopIds: ['v2'],
  });

  assert.equal(result.promoted.length, 0);
  assert.equal(result.trending.length, 4);
  assert.equal(result.specialOffers.length, 2);
  assert.ok(result.specialOffers.every((item) => item.discountActive));
  assert.equal(result.bestSellers[0].id, 'p3');
  assert.equal(result.recentlyAdded[0].id, 'p4');
  assert.equal(result.recommended.length, 4);
  // First 3 recommended cover distinct categories first
  const topThreeCats = new Set(result.recommended.slice(0, 3).map((x) => x.category));
  assert.equal(topThreeCats.size, 3);
});

test('curateHomepageSections surfaces actively boosted products in promoted and elevates them in trending', () => {
  const boostedList = sampleProducts.map((p) =>
    p.id === 'p4'
      ? {
          ...p,
          isBoosted: true,
          boostTier: 'takeover',
          boostPriorityRank: 4,
          boostExpiresAt: '2099-01-01T00:00:00.000Z',
        }
      : p
  );
  const result = curateHomepageSections(boostedList);
  assert.equal(result.promoted.length, 1);
  assert.equal(result.promoted[0].id, 'p4');
  assert.equal(result.trending[0].id, 'p4');
});

test('getProductDiscountBadgeText and getProductSavingsAmount compute savings accurately', () => {
  assert.equal(getProductDiscountBadgeText(sampleProducts[0]), '-20%');
  assert.equal(getProductSavingsAmount(sampleProducts[0]), 3000);
  assert.equal(getProductDiscountBadgeText(sampleProducts[1]), '');
  assert.equal(getProductSavingsAmount(sampleProducts[1]), 0);
});

test('getRelatedProducts prioritizes same category, then same vendor, excluding current item', () => {
  const related = getRelatedProducts(sampleProducts[0], sampleProducts, 3);
  assert.equal(related.length, 3);
  assert.ok(!related.some((item) => item.id === 'p1'));
  assert.equal(related[0].id, 'p4'); // same category: Digital Courses
  assert.equal(related[1].id, 'p2'); // same vendor: v1
});
