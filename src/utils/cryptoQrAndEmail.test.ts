import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCryptoQrPayload,
  classifyPaymentMethod,
  DEFAULT_EMAIL_ACTIVITY_SETTINGS,
  formatPaymentStatusLabel,
  isEmailActivityEnabled,
  normalizeEmailActivitySettings,
} from './cryptoQrAndEmail';

test('buildCryptoQrPayload preserves exact wallet address casing and trims spaces', () => {
  assert.equal(
    buildCryptoQrPayload('  TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE  '),
    'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE'
  );
  assert.equal(
    buildCryptoQrPayload('0x4E8a19B30c2bF6A54fA1D29E7c88B123456799a1'),
    '0x4E8a19B30c2bF6A54fA1D29E7c88B123456799a1'
  );
  assert.equal(buildCryptoQrPayload('short'), '');
  assert.equal(buildCryptoQrPayload('0xabc 123456789'), '');
});

test('formatPaymentStatusLabel maps pending to Pending Payment and completed to Successfully Paid', () => {
  assert.equal(formatPaymentStatusLabel('pending'), 'Pending Payment');
  assert.equal(formatPaymentStatusLabel(undefined), 'Pending Payment');
  assert.equal(formatPaymentStatusLabel('completed'), 'Successfully Paid');
  assert.equal(formatPaymentStatusLabel('paid'), 'Successfully Paid');
  assert.equal(formatPaymentStatusLabel('successfully paid'), 'Successfully Paid');
  assert.equal(formatPaymentStatusLabel('rejected'), 'Payment Rejected');
});

test('classifyPaymentMethod recognizes manual bank transfer and manual crypto variants', () => {
  assert.equal(classifyPaymentMethod('Bank transfer'), 'bank');
  assert.equal(classifyPaymentMethod('Manual Bank Transfer'), 'bank');
  assert.equal(classifyPaymentMethod('Crypto'), 'crypto');
  assert.equal(classifyPaymentMethod('USDT Manual Transfer'), 'crypto');
  assert.equal(classifyPaymentMethod('Paystack'), 'paystack');
  assert.equal(classifyPaymentMethod('Wallet'), 'wallet');
});

test('SendGrid email activity settings default to all active and honor per-trigger toggles', () => {
  const defaults = normalizeEmailActivitySettings(undefined);
  assert.deepEqual(defaults, DEFAULT_EMAIL_ACTIVITY_SETTINGS);
  assert.equal(isEmailActivityEnabled(defaults, 'password_reset'), true);
  assert.equal(isEmailActivityEnabled(defaults, 'admin_payment_confirm'), true);
  assert.equal(isEmailActivityEnabled(defaults, 'order_status_update'), true);

  const customized = normalizeEmailActivitySettings({
    orderStatusEmails: false,
    passwordResetEmails: true,
  });
  assert.equal(isEmailActivityEnabled(customized, 'order_status_update'), false);
  assert.equal(isEmailActivityEnabled(customized, 'password_reset'), true);
  assert.equal(isEmailActivityEnabled(customized, 'admin_test_email'), true);
  assert.equal(isEmailActivityEnabled(customized, 'digital_delivery_auto'), true);
  assert.equal(isEmailActivityEnabled(customized, 'digital_delivery_copy'), true);

  const pausedPayments = normalizeEmailActivitySettings({
    paymentConfirmedEmails: false,
  });
  assert.equal(isEmailActivityEnabled(pausedPayments, 'digital_delivery_auto'), false);
  assert.equal(isEmailActivityEnabled(pausedPayments, 'digital_delivery_copy'), true);
});
