import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  canUserManageProperty,
  filterProperties,
  formatPropertySpecsLine,
  normalizeSupabasePropertyRow,
  sanitizeSafeMediaUrl,
  validatePropertyInput,
  type PropertyRecord,
} from './properties.ts';

describe('properties domain helpers', () => {
  it('validates complete property input and normalizes numeric fields', () => {
    const res = validatePropertyInput({
      title: '  4 Bedroom Terrace Duplex  ',
      description: 'Newly built spacious terrace duplex with 24/7 power and gated security.',
      listingType: 'sale',
      propertyType: 'duplex',
      price: '85000000',
      location: 'Lekki Phase 1, Lagos',
      bedrooms: '4',
      bathrooms: '5',
      areaSqm: '320.5',
      imageUrl: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
      contactPhone: '+2348012345678',
    });

    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.value.title, '4 Bedroom Terrace Duplex');
      assert.equal(res.value.price, 85000000);
      assert.equal(res.value.bedrooms, 4);
      assert.equal(res.value.bathrooms, 5);
      assert.equal(res.value.areaSqm, 320.5);
      assert.equal(res.value.listingType, 'sale');
      assert.equal(res.value.propertyType, 'duplex');
    }
  });

  it('rejects javascript: and data: URLs while allowing https and /_storage/ paths', () => {
    assert.equal(sanitizeSafeMediaUrl('javascript:alert(1)').ok, false);
    assert.equal(sanitizeSafeMediaUrl('data:text/html,<script>alert(1)</script>').ok, false);
    assert.equal(sanitizeSafeMediaUrl('/_storage/property-media/u1/photo.jpg').ok, true);
    assert.equal(sanitizeSafeMediaUrl('https://example.com/home.jpg').ok, true);
    assert.equal(sanitizeSafeMediaUrl('').ok, true);
  });

  it('rejects invalid prices, short titles, and short descriptions', () => {
    const shortTitle = validatePropertyInput({
      title: 'Hi',
      description: 'Valid description with more than ten characters.',
      location: 'Abuja',
      price: 500000,
    });
    assert.equal(shortTitle.ok, false);

    const zeroPrice = validatePropertyInput({
      title: 'Luxury Apartment',
      description: 'Valid description with more than ten characters.',
      location: 'Abuja',
      price: 0,
    });
    assert.equal(zeroPrice.ok, false);

    const fractionalBeds = validatePropertyInput({
      title: 'Luxury Apartment',
      description: 'Valid description with more than ten characters.',
      location: 'Abuja',
      price: 1500000,
      bedrooms: 2.5,
    });
    assert.equal(fractionalBeds.ok, false);
  });

  it('normalizes snake_case Supabase property rows safely', () => {
    const row = normalizeSupabasePropertyRow({
      id: 'prop-123',
      user_id: 'sb-user-1',
      owner_email: 'amina@example.com',
      owner_name: 'Amina Bello',
      title: 'Wuse II Commercial Suite',
      description: 'Grade-A commercial office space with parking.',
      listing_type: 'lease',
      property_type: 'office',
      price: 12000000,
      location: 'Wuse II, Abuja',
      bedrooms: 0,
      bathrooms: 2,
      area_sqm: 185,
      image_url: 'javascript:evil()',
      contact_phone: '08030000000',
      status: 'active',
      created_at: '2026-11-30T00:00:00Z',
      updated_at: '2026-11-30T00:00:00Z',
    });

    assert.equal(row.id, 'prop-123');
    assert.equal(row.userId, 'sb-user-1');
    assert.equal(row.listingType, 'lease');
    assert.equal(row.propertyType, 'office');
    assert.equal(row.imageUrl, '');
    assert.equal(formatPropertySpecsLine(row), 'Office · 2 bath · 185 sqm');
  });

  it('enforces Supabase auth user ownership checks strictly', () => {
    assert.equal(canUserManageProperty({ userId: 'uuid-1' }, 'uuid-1'), true);
    assert.equal(canUserManageProperty({ userId: 'uuid-1' }, 'uuid-2'), false);
    assert.equal(canUserManageProperty({ userId: 'uuid-1' }, undefined), false);
    assert.equal(canUserManageProperty({ userId: '' }, ''), false);
  });

  it('filters properties by listing type, search text, and liked IDs', () => {
    const sample: PropertyRecord[] = [
      normalizeSupabasePropertyRow({
        id: 'p1',
        user_id: 'u1',
        title: 'Maitama Smart Villa',
        description: 'Spacious family villa in Maitama',
        listing_type: 'sale',
        property_type: 'house',
        price: 250000000,
        location: 'Maitama, Abuja',
      }),
      normalizeSupabasePropertyRow({
        id: 'p2',
        user_id: 'u2',
        title: 'Ikoyi Waterfront Flat',
        description: 'Modern 2 bedroom apartment',
        listing_type: 'rent',
        property_type: 'apartment',
        price: 18000000,
        location: 'Ikoyi, Lagos',
      }),
    ];

    assert.equal(filterProperties(sample, { listingType: 'rent' }).length, 1);
    assert.equal(filterProperties(sample, { search: 'maitama' })[0]?.id, 'p1');
    assert.equal(filterProperties(sample, { likedOnly: true, likedIds: ['p2'] })[0]?.id, 'p2');
  });
});
