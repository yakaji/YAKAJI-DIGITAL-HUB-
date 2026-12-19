import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaymentReceiptRows,
  formatPaystackChannelLabel,
  resolveOrderPaymentReference,
} from './paymentReceipts';

test('formatPaystackChannelLabel formats known and custom channels cleanly', () => {
  assert.equal(formatPaystackChannelLabel('card'), 'Card');
  assert.equal(formatPaystackChannelLabel('bank_transfer'), 'Bank Transfer');
  assert.equal(formatPaystackChannelLabel('ussd'), 'USSD');
  assert.equal(formatPaystackChannelLabel('mobile_money'), 'Mobile Money');
  assert.equal(formatPaystackChannelLabel('custom_channel'), 'Custom Channel');
  assert.equal(formatPaystackChannelLabel(''), '');
});

test('resolveOrderPaymentReference picks crypto TX hash, Paystack reference, or fallback order number', () => {
  assert.equal(
    resolveOrderPaymentReference({
      paymentMethod: 'Crypto',
      orderNumber: 'YDH-100',
      paymentReference: 'USDT-TRC20',
      cryptoTxHash: '0xabc123def4567890',
    }),
    '0xabc123def4567890'
  );
  assert.equal(
    resolveOrderPaymentReference({
      paymentMethod: 'Paystack',
      orderNumber: 'YDH-101',
      paystackReference: 'PSK-REF-101',
    }),
    'PSK-REF-101'
  );
  assert.equal(
    resolveOrderPaymentReference({
      paymentMethod: 'Bank transfer',
      orderNumber: 'YDH-102',
    }),
    'YDH-102'
  );
});

test('buildPaymentReceiptRows emits full Crypto and Paystack receipt rows', () => {
  const cryptoRows = buildPaymentReceiptRows({
    orderNumber: 'YDH-CR1',
    paymentMethod: 'Crypto',
    cryptoCoin: 'Tether USDT',
    cryptoSymbol: 'USDT',
    cryptoNetwork: 'TRC20',
    cryptoAddress: 'TXyz1234567890ABCDEFGH',
    cryptoTxHash: 'a1b2c3d4e5f67890123456',
    cryptoItemsUsdt: 10,
    cryptoTransferFeeUsdt: 1,
    cryptoTotalUsdt: 11,
    cryptoUsdtRate: 1500,
  });

  const cryptoLabels = cryptoRows.map((r) => r.label);
  assert.ok(cryptoLabels.includes('TX hash / reference'));
  assert.ok(cryptoLabels.includes('Asset & network'));
  assert.ok(cryptoLabels.includes('Products subtotal (USDT)'));
  assert.ok(cryptoLabels.includes('Crypto transfer fee'));
  assert.ok(cryptoLabels.includes('Total sent (USDT)'));
  assert.ok(cryptoLabels.includes('Locked exchange rate'));
  assert.ok(cryptoLabels.includes('Receiving wallet'));
  assert.equal(cryptoRows.find((r) => r.label === 'Total sent (USDT)')?.value, '11.00 USDT');
  assert.equal(cryptoRows.find((r) => r.label === 'TX hash / reference')?.mono, true);

  const paystackRows = buildPaymentReceiptRows({
    orderNumber: 'YDH-PS1',
    paymentMethod: 'Paystack',
    paystackReference: 'YDH-PS1',
    paystackChannel: 'bank_transfer',
    paymentConfirmationMethod: 'Paystack server verification',
  });
  assert.equal(paystackRows.find((r) => r.label === 'Paystack reference')?.value, 'YDH-PS1');
  assert.equal(paystackRows.find((r) => r.label === 'Payment channel')?.value, 'Bank Transfer');
  assert.equal(paystackRows.find((r) => r.label === 'Verified via')?.value, 'Paystack server verification');
});
