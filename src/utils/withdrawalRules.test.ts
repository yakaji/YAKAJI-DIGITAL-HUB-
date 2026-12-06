import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CRYPTO_WITHDRAWAL_MAX_USDT,
  CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT,
  CUSTOMER_NGN_WITHDRAWAL_FEE,
  CUSTOMER_NGN_WITHDRAWAL_MAX,
  VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT,
  VENDOR_NGN_WITHDRAWAL_FEE,
  resolveCustomerWithdrawalQuote,
  resolveVendorWithdrawalQuote,
  validateWithdrawalCryptoDestination,
} from './withdrawalRules.ts';
import {
  CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT,
  calculateCryptoWalletTopupBreakdown,
} from './cryptoPayments.ts';

test('customer wallet funding with crypto applies fixed 1 USDT fee', () => {
  const b = calculateCryptoWalletTopupBreakdown({
    ngnAmount: 16000,
    usdtNgnRate: 1600,
  });
  assert.equal(CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT, 1);
  assert.equal(b.depositUsdt, 10);
  assert.equal(b.feeUsdt, 1);
  assert.equal(b.totalUsdt, 11);
  assert.equal(b.feeNgn, 1600);
  assert.equal(b.totalNgn, 17600);
});

test('vendor Naira withdrawal charges ₦1000 and rejects amounts at or below fee', () => {
  const tooSmall = resolveVendorWithdrawalQuote({ method: 'bank', amountNgn: 1000 });
  assert.equal(tooSmall.ok, false);

  const ok = resolveVendorWithdrawalQuote({ method: 'bank', amountNgn: 25000 });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.quote.feeNgn, VENDOR_NGN_WITHDRAWAL_FEE);
    assert.equal(ok.quote.feeNgn, 1000);
    assert.equal(ok.quote.reservedNgn, 25000);
    assert.equal(ok.quote.netNgn, 24000);
  }
});

test('vendor crypto withdrawal charges 2 USDT and caps at 10 USDT', () => {
  const tooLow = resolveVendorWithdrawalQuote({ method: 'crypto', amountUsdt: 2, usdtNgnRate: 1600 });
  assert.equal(tooLow.ok, false);

  const overMax = resolveVendorWithdrawalQuote({ method: 'crypto', amountUsdt: 10.5, usdtNgnRate: 1600 });
  assert.equal(overMax.ok, false);

  const atMax = resolveVendorWithdrawalQuote({ method: 'crypto', amountUsdt: CRYPTO_WITHDRAWAL_MAX_USDT, usdtNgnRate: 1600 });
  assert.equal(atMax.ok, true);
  if (atMax.ok) {
    assert.equal(atMax.quote.feeUsdt, VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT);
    assert.equal(atMax.quote.feeUsdt, 2);
    assert.equal(atMax.quote.amountUsdt, 10);
    assert.equal(atMax.quote.netUsdt, 8);
    assert.equal(atMax.quote.reservedNgn, 16000);
    assert.equal(atMax.quote.feeNgn, 3200);
    assert.equal(atMax.quote.netNgn, 12800);
  }
});

test('customer Naira withdrawal charges ₦500 and caps at ₦5000', () => {
  const overMax = resolveCustomerWithdrawalQuote({ method: 'bank', amountNgn: 5500 });
  assert.equal(overMax.ok, false);

  const atMax = resolveCustomerWithdrawalQuote({ method: 'bank', amountNgn: CUSTOMER_NGN_WITHDRAWAL_MAX });
  assert.equal(atMax.ok, true);
  if (atMax.ok) {
    assert.equal(atMax.quote.feeNgn, CUSTOMER_NGN_WITHDRAWAL_FEE);
    assert.equal(atMax.quote.feeNgn, 500);
    assert.equal(atMax.quote.amountNgn, 5000);
    assert.equal(atMax.quote.totalDebitedNgn, 5500);
  }
});

test('customer crypto withdrawal charges 1 USDT and caps at 10 USDT', () => {
  const overMax = resolveCustomerWithdrawalQuote({ method: 'crypto', amountUsdt: 11, usdtNgnRate: 1600 });
  assert.equal(overMax.ok, false);

  const atMax = resolveCustomerWithdrawalQuote({ method: 'crypto', amountUsdt: 10, usdtNgnRate: 1600 });
  assert.equal(atMax.ok, true);
  if (atMax.ok) {
    assert.equal(atMax.quote.feeUsdt, CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT);
    assert.equal(atMax.quote.feeUsdt, 1);
    assert.equal(atMax.quote.amountUsdt, 10);
    assert.equal(atMax.quote.totalDebitedUsdt, 11);
    assert.equal(atMax.quote.totalDebitedNgn, 17600);
  }
});

test('validateWithdrawalCryptoDestination validates network and wallet address format', () => {
  const badAddr = validateWithdrawalCryptoDestination({
    coin: 'Tether USD',
    symbol: 'USDT',
    network: 'TRC-20 (Tron)',
    address: 'too-short',
  });
  assert.equal(badAddr.ok, false);

  const valid = validateWithdrawalCryptoDestination({
    coin: 'Tether USD',
    symbol: 'USDT',
    network: 'TRC-20 (Tron)',
    address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
  });
  assert.equal(valid.ok, true);
});
