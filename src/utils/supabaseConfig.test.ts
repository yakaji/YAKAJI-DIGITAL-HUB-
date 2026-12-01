import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupabaseRestUrl,
  dbRowToRecord,
  extractSupabaseProjectRef,
  isPublishableSupabaseKey,
  isSecretSupabaseKey,
  normalizeSupabaseUrl,
  recordToDbRow,
  resolveSupabasePublicConfig,
} from './supabaseConfig';

test('normalizeSupabaseUrl strips /rest/v1 suffix and trailing slashes', () => {
  assert.equal(
    normalizeSupabaseUrl('https://cuukgglvqwzdapyjnira.supabase.co/rest/v1/'),
    'https://cuukgglvqwzdapyjnira.supabase.co'
  );
  assert.equal(
    normalizeSupabaseUrl('  https://cuukgglvqwzdapyjnira.supabase.co/  '),
    'https://cuukgglvqwzdapyjnira.supabase.co'
  );
  assert.equal(
    buildSupabaseRestUrl('https://cuukgglvqwzdapyjnira.supabase.co/rest/v1/'),
    'https://cuukgglvqwzdapyjnira.supabase.co/rest/v1'
  );
  assert.equal(
    extractSupabaseProjectRef('https://cuukgglvqwzdapyjnira.supabase.co/rest/v1/'),
    'cuukgglvqwzdapyjnira'
  );
});

test('key classifiers distinguish publishable keys from secret keys', () => {
  assert.equal(isPublishableSupabaseKey('sb_publishable_xk0LJTxhiJlWAh4utXP2NQ_jc4Ckw7U'), true);
  assert.equal(isSecretSupabaseKey('sb_publishable_xk0LJTxhiJlWAh4utXP2NQ_jc4Ckw7U'), false);
  assert.equal(isSecretSupabaseKey('sb_secret_example_key_123'), true);
  assert.equal(isPublishableSupabaseKey('sb_secret_example_key_123'), false);

  const fakeServiceJwt = [
    'eyJhbGciOiJIUzI1NiJ9',
    Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url'),
    'sig',
  ].join('.');
  assert.equal(isSecretSupabaseKey(fakeServiceJwt), true);
  assert.equal(isPublishableSupabaseKey(fakeServiceJwt), false);
});

test('resolveSupabasePublicConfig never exposes a secret key as publishableKey', () => {
  const cfg = resolveSupabasePublicConfig({
    envUrl: 'https://cuukgglvqwzdapyjnira.supabase.co/rest/v1/',
    envPublishableKey: 'sb_secret_should_never_leak',
    fileConfig: {
      projectName: 'yakaji-digital-hub-marketplace',
      projectId: 'cuukgglvqwzdapyjnira',
      publishableKey: 'sb_publishable_xk0LJTxhiJlWAh4utXP2NQ_jc4Ckw7U',
    },
  });
  assert.equal(cfg.url, 'https://cuukgglvqwzdapyjnira.supabase.co');
  assert.equal(cfg.projectId, 'cuukgglvqwzdapyjnira');
  assert.equal(cfg.publishableKey, '');
});

test('recordToDbRow and dbRowToRecord round-trip orders including extra crypto fields', () => {
  const original = {
    id: 'ord-101',
    orderNumber: 'YDH-101',
    customerUserId: 'usr-1',
    customerName: 'Amina Bello',
    phone: '+2348001234567',
    email: 'amina@example.com',
    address: 'Abuja',
    paymentMethod: 'crypto_usdt',
    paymentStatus: 'Pending Payment',
    status: 'New',
    subtotal: 12000,
    transferFee: 1500,
    total: 13500,
    items: [{ productId: 'prod-1', name: 'AI Course', qty: 1, price: 12000 }],
    cryptoTxHash: '0xabc123',
    cryptoCurrency: 'USDT',
    createdAt: '2026-11-29T00:00:00.000Z',
  };

  const row = recordToDbRow('orders', original, '2026-11-29T00:00:00.000Z');
  assert.equal(row.order_number, 'YDH-101');
  assert.equal(row.payment_method, 'crypto_usdt');
  assert.deepEqual(row.extra, { cryptoTxHash: '0xabc123', cryptoCurrency: 'USDT' });

  const hydrated = dbRowToRecord('orders', row);
  assert.equal(hydrated.orderNumber, 'YDH-101');
  assert.equal(hydrated.cryptoTxHash, '0xabc123');
  assert.equal(hydrated.total, 13500);
});

test('recordToDbRow and dbRowToRecord map generic marketplace_records collections cleanly', () => {
  const row = recordToDbRow(
    'notifications',
    { id: 'notif-1', userId: 'usr-1', title: 'Order Paid', read: false },
    '2026-11-29T00:00:00.000Z'
  );
  assert.equal(row.id, 'notifications::notif-1');
  assert.equal(row.table_name, 'notifications');
  assert.equal(row.record_id, 'notif-1');

  const hydrated = dbRowToRecord('notifications', row);
  assert.equal(hydrated.id, 'notif-1');
  assert.equal(hydrated.title, 'Order Paid');
  assert.equal(hydrated.read, false);
});
