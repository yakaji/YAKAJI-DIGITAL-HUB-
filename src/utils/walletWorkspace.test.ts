import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUnifiedWalletFeed,
  computeWalletMetrics,
  filterUnifiedWalletFeed,
  resolveWalletTabFromTarget,
  WALLET_QUICK_FUND_AMOUNTS,
} from './walletWorkspace';

test('computeWalletMetrics totals credited, debited, and pending counts accurately', () => {
  const metrics = computeWalletMetrics(
    {
      balance: 18500,
      transactions: [
        { id: 'tx1', amount: 25000, type: 'topup', createdAt: '2026-12-08T10:00:00Z' },
        { id: 'tx2', amount: -6500, type: 'order_payment', createdAt: '2026-12-09T10:00:00Z' },
      ],
      topups: [
        { id: 'tp1', amount: 5000, status: 'pending', paymentMethod: 'Crypto' },
        { id: 'tp2', amount: 25000, status: 'completed', paymentMethod: 'Bank transfer' },
      ],
    },
    [
      { id: 'wd1', amount: 3000, status: 'pending', withdrawMethod: 'bank' },
      { id: 'wd2', amount: 2000, status: 'paid', withdrawMethod: 'bank' },
    ]
  );

  assert.equal(metrics.balance, 18500);
  assert.equal(metrics.totalCredited, 25000);
  assert.equal(metrics.totalDebited, 6500);
  assert.equal(metrics.pendingTopupsCount, 1);
  assert.equal(metrics.pendingWithdrawalsCount, 1);
  assert.equal(metrics.totalPendingCount, 2);
  assert.equal(metrics.transactionsCount, 2);
  assert.equal(metrics.topupsCount, 2);
  assert.equal(metrics.withdrawalsCount, 2);
});

test('buildUnifiedWalletFeed and filterUnifiedWalletFeed sort newest first and filter cleanly', () => {
  const feed = buildUnifiedWalletFeed(
    {
      balance: 12000,
      transactions: [
        {
          id: 'tx1',
          description: 'Paid Order #YDH-102',
          type: 'order_payment',
          amount: -3500,
          reference: 'YDH-102',
          createdAt: '2026-12-07T09:00:00Z',
        },
      ],
      topups: [
        {
          id: 'tp-9',
          amount: 10000,
          paymentMethod: 'Crypto',
          cryptoSymbol: 'USDT',
          cryptoNetwork: 'TRC-20 (Tron)',
          totalUsdt: 7.25,
          status: 'pending',
          createdAt: '2026-12-09T11:00:00Z',
        },
      ],
    },
    [
      {
        id: 'wd-4',
        withdrawMethod: 'bank',
        amount: 4000,
        totalDebited: 4500,
        bankName: 'Moniepoint',
        accountNumber: '0123456789',
        accountName: 'Salim Aminu',
        status: 'pending',
        createdAt: '2026-12-08T15:00:00Z',
      },
    ]
  );

  assert.equal(feed.length, 3);
  assert.equal(feed[0].id, 'tp-9');
  assert.equal(feed[0].needsCryptoTxHash, true);
  assert.equal(feed[1].id, 'wd-4');
  assert.equal(feed[2].id, 'tx1');

  assert.equal(filterUnifiedWalletFeed(feed, 'topups', '').length, 1);
  assert.equal(filterUnifiedWalletFeed(feed, 'withdrawals', '').length, 1);
  assert.equal(filterUnifiedWalletFeed(feed, 'transactions', '').length, 1);
  assert.equal(filterUnifiedWalletFeed(feed, 'all', 'moniepoint').length, 1);
  assert.equal(filterUnifiedWalletFeed(feed, 'all', 'trc-20').length, 1);
  assert.equal(filterUnifiedWalletFeed(feed, 'all', 'not-found').length, 0);
});

test('resolveWalletTabFromTarget and WALLET_QUICK_FUND_AMOUNTS support deep links', () => {
  assert.equal(resolveWalletTabFromTarget('#wallet-fund'), 'fund');
  assert.equal(resolveWalletTabFromTarget('withdraw'), 'withdraw');
  assert.equal(resolveWalletTabFromTarget('#wallet-history'), 'history');
  assert.equal(resolveWalletTabFromTarget('unknown'), 'overview');
  assert.deepEqual([...WALLET_QUICK_FUND_AMOUNTS], [2000, 5000, 10000, 25000, 50000]);
});
