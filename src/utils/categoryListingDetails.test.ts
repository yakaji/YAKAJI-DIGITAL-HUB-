import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCategorySpecEntries,
  getCategorySpecSchema,
  sanitizeCategorySpecs,
  summarizeCategorySpecsLine,
} from './categoryListingDetails.ts';

test('returns null schema for Social Media category and structured schemas for all other categories', () => {
  assert.equal(getCategorySpecSchema('Social Media'), null);

  const requiredCategories = [
    'Electronics',
    'Fashion',
    'Beauty & Personal Care',
    'Home & Living',
    'Food & Groceries',
    'Digital Services',
    'Digital Products',
    'Digital Courses',
    'Other',
  ];

  for (const cat of requiredCategories) {
    const schema = getCategorySpecSchema(cat);
    assert.ok(schema, `Expected schema for ${cat}`);
    assert.ok(schema.fields.length >= 4, `Expected >=4 fields for ${cat}`);
  }
});

test('sanitizeCategorySpecs drops unknown keys, strips HTML brackets, and preserves valid values', () => {
  const cleaned = sanitizeCategorySpecs('Electronics', {
    condition: 'brand new (sealed)',
    brandModel: '  Samsung <script>Galaxy S24</script>  ',
    keySpecs: '256GB · 12GB RAM',
    unknownField: 'should-be-dropped',
    emptyField: '   ',
  });

  assert.equal(cleaned.condition, 'Brand New (Sealed)');
  assert.equal(cleaned.brandModel, 'Samsung scriptGalaxy S24/script');
  assert.equal(cleaned.keySpecs, '256GB · 12GB RAM');
  assert.equal('unknownField' in cleaned, false);
  assert.equal('emptyField' in cleaned, false);
});

test('formatCategorySpecEntries and summarizeCategorySpecsLine order fields according to schema', () => {
  const entries = formatCategorySpecEntries('Digital Services', {
    turnaround: '48 Hours',
    serviceType: 'Web / Mobile App Development',
    revisions: '3 Revisions',
  });

  assert.deepEqual(entries, [
    { key: 'serviceType', label: 'Service specialty', value: 'Web / Mobile App Development' },
    { key: 'turnaround', label: 'Delivery turnaround', value: '48 Hours' },
    { key: 'revisions', label: 'Revisions included', value: '3 Revisions' },
  ]);

  assert.equal(
    summarizeCategorySpecsLine('Digital Services', {
      turnaround: '48 Hours',
      serviceType: 'Web / Mobile App Development',
      revisions: '3 Revisions',
    }),
    'Web / Mobile App Development · 48 Hours · 3 Revisions'
  );
});

test('category specs are completely optional across Electronics, Digital Services, and Other', () => {
  for (const cat of ['Electronics', 'Digital Services', 'Other']) {
    assert.deepEqual(sanitizeCategorySpecs(cat, undefined), {});
    assert.deepEqual(sanitizeCategorySpecs(cat, {}), {});
    assert.deepEqual(formatCategorySpecEntries(cat, {}), []);
    assert.equal(summarizeCategorySpecsLine(cat, {}), '');
  }
});
