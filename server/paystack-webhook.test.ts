import test from 'node:test';
import assert from 'node:assert/strict';
import { computePaystackWebhookSignature, verifyPaystackWebhookSignature } from './paystack-webhook';

test('verifyPaystackWebhookSignature accepts valid HMAC-SHA512 signatures and rejects tampered inputs', () => {
  const secret = 'sk_test_mock_secret_1234567890';
  const payload = JSON.stringify({ event: 'charge.success', data: { reference: 'YDH-123', amount: 500000 } });
  const validSig = computePaystackWebhookSignature(payload, secret);

  assert.equal(verifyPaystackWebhookSignature(Buffer.from(payload, 'utf8'), validSig, secret), true);
  assert.equal(verifyPaystackWebhookSignature(payload, validSig.toUpperCase(), secret), true);
  assert.equal(verifyPaystackWebhookSignature(payload + ' ', validSig, secret), false);
  assert.equal(verifyPaystackWebhookSignature(payload, '0'.repeat(128), secret), false);
  assert.equal(verifyPaystackWebhookSignature(payload, undefined, secret), false);
  assert.equal(verifyPaystackWebhookSignature(payload, validSig, ''), false);
});
