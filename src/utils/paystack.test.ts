import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaystackCallbackUrl,
  detectPaystackMode,
  isValidPaystackSecretKeyFormat,
  normalizeSafeCallbackOrigin,
  validatePaystackVerifyResponse,
} from './paystack';

test('detectPaystackMode identifies live, test, unknown, and missing keys safely', () => {
  assert.equal(detectPaystackMode(''), 'missing');
  assert.equal(detectPaystackMode('   '), 'missing');
  assert.equal(detectPaystackMode('sk_test_1234567890abcdef'), 'test');
  assert.equal(detectPaystackMode('sk_live_1234567890abcdef'), 'live');
  assert.equal(detectPaystackMode('pk_test_1234567890abcdef'), 'unknown');
  assert.equal(detectPaystackMode('sk_test_short'), 'unknown');
  assert.equal(isValidPaystackSecretKeyFormat('sk_live_1234567890abcdef'), true);
  assert.equal(isValidPaystackSecretKeyFormat('pk_live_1234567890abcdef'), false);
});

test('buildPaystackCallbackUrl validates origins and builds exact channel callback paths', () => {
  assert.equal(
    buildPaystackCallbackUrl('https://ais-dev-example.europe-west2.run.app/checkout?foo=bar', 'order'),
    'https://ais-dev-example.europe-west2.run.app/?payment=paystack'
  );
  assert.equal(
    buildPaystackCallbackUrl('https://yakaji.example.com/', 'wallet'),
    'https://yakaji.example.com/?wallet=paystack'
  );
  assert.equal(
    buildPaystackCallbackUrl('https://yakaji.example.com', 'affiliate'),
    'https://yakaji.example.com/?affiliate=paystack'
  );
  assert.equal(
    buildPaystackCallbackUrl('https://yakaji.example.com', 'vendor_verify'),
    'https://yakaji.example.com/?vendor_verify=paystack'
  );
  assert.equal(normalizeSafeCallbackOrigin('javascript:alert(1)'), 'http://localhost:3000');
});

test('validatePaystackVerifyResponse requires matching success, NGN currency, reference, and exact kobo amount', () => {
  const okRes = validatePaystackVerifyResponse({
    responseOk: true,
    payload: {
      status: true,
      data: {
        status: 'success',
        amount: 250000,
        fees: 3750,
        currency: 'NGN',
        reference: 'YDH-TEST123',
        channel: 'card',
        paid_at: '2026-12-09T12:00:00Z',
      },
    },
    expectedReference: 'YDH-TEST123',
    expectedAmountNgn: 2500,
  });
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.amountNgn, 2500);
    assert.equal(okRes.gatewayFeeNgn, 37.5);
  }

  const mismatchAmount = validatePaystackVerifyResponse({
    responseOk: true,
    payload: {
      status: true,
      data: { status: 'success', amount: 100000, currency: 'NGN', reference: 'YDH-TEST123' },
    },
    expectedReference: 'YDH-TEST123',
    expectedAmountNgn: 2500,
  });
  assert.equal(mismatchAmount.ok, false);

  const pendingTx = validatePaystackVerifyResponse({
    responseOk: true,
    payload: {
      status: true,
      data: { status: 'pending', amount: 250000, currency: 'NGN', reference: 'YDH-TEST123' },
    },
    expectedReference: 'YDH-TEST123',
    expectedAmountNgn: 2500,
  });
  assert.equal(pendingTx.ok, false);
  if (!pendingTx.ok) {
    assert.equal(pendingTx.pending, true);
  }
});
