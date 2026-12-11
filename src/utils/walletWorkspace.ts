export type WalletWorkspaceTab = 'overview' | 'fund' | 'withdraw' | 'history';
export type WalletActivityFilter = 'all' | 'transactions' | 'topups' | 'withdrawals';

export type WalletWorkspaceTabDef = {
  id: WalletWorkspaceTab;
  label: string;
  shortLabel: string;
  description: string;
};

export const WALLET_WORKSPACES: WalletWorkspaceTabDef[] = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    description: 'Available balance, fee limits, and your most recent wallet activity.',
  },
  {
    id: 'fund',
    label: 'Add Money',
    shortLabel: 'Add Money',
    description: 'Credit your wallet instantly with Paystack, bank transfer, or USDT Crypto.',
  },
  {
    id: 'withdraw',
    label: 'Withdraw',
    shortLabel: 'Withdraw',
    description: 'Request payouts to your Nigerian bank account or enabled USDT network.',
  },
  {
    id: 'history',
    label: 'History & Requests',
    shortLabel: 'History',
    description: 'Track all wallet transactions, funding requests, and withdrawal payouts.',
  },
];

export const WALLET_QUICK_FUND_AMOUNTS = [2000, 5000, 10000, 25000, 50000] as const;

export type WalletMetrics = {
  balance: number;
  totalCredited: number;
  totalDebited: number;
  pendingTopupsCount: number;
  pendingWithdrawalsCount: number;
  totalPendingCount: number;
  transactionsCount: number;
  topupsCount: number;
  withdrawalsCount: number;
};

export type WalletSummaryLike = {
  balance?: number;
  topupFee?: number;
  transactions?: Array<{
    id: string;
    description?: string;
    type?: string;
    amount?: number;
    reference?: string;
    createdAt?: string;
  }>;
  topups?: Array<{
    id: string;
    amount?: number;
    fee?: number;
    total?: number;
    paymentMethod?: string;
    status?: string;
    paystackReference?: string;
    cryptoSymbol?: string;
    cryptoNetwork?: string;
    cryptoTxHash?: string;
    totalUsdt?: number;
    feeUsdt?: number;
    depositUsdt?: number;
    createdAt?: string;
  }>;
} | null | undefined;

export type CustomerWithdrawalLike = {
  id: string;
  withdrawMethod?: string;
  amount?: number;
  fee?: number;
  totalDebited?: number;
  amountUsdt?: number;
  feeUsdt?: number;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
  cryptoSymbol?: string;
  cryptoNetwork?: string;
  cryptoAddress?: string;
  status?: string;
  createdAt?: string;
};

export function computeWalletMetrics(
  walletSummary: WalletSummaryLike,
  customerWithdrawals: CustomerWithdrawalLike[] = []
): WalletMetrics {
  const balance = Math.max(0, Number(walletSummary?.balance || 0));
  const transactions = Array.isArray(walletSummary?.transactions) ? walletSummary.transactions : [];
  const topups = Array.isArray(walletSummary?.topups) ? walletSummary.topups : [];
  const withdrawals = Array.isArray(customerWithdrawals) ? customerWithdrawals : [];

  let totalCredited = 0;
  let totalDebited = 0;
  for (const tx of transactions) {
    const amt = Number(tx?.amount || 0);
    if (!Number.isFinite(amt)) continue;
    if (amt > 0) totalCredited += amt;
    else if (amt < 0) totalDebited += Math.abs(amt);
  }

  const pendingTopupsCount = topups.filter((t) => String(t?.status || '') === 'pending').length;
  const pendingWithdrawalsCount = withdrawals.filter((w) => String(w?.status || '') === 'pending').length;

  return {
    balance,
    totalCredited,
    totalDebited,
    pendingTopupsCount,
    pendingWithdrawalsCount,
    totalPendingCount: pendingTopupsCount + pendingWithdrawalsCount,
    transactionsCount: transactions.length,
    topupsCount: topups.length,
    withdrawalsCount: withdrawals.length,
  };
}

export type UnifiedWalletActivityItem = {
  key: string;
  kind: 'transaction' | 'topup' | 'withdrawal';
  id: string;
  title: string;
  subtitle: string;
  amountNgn: number;
  amountUsdt?: number;
  isCredit: boolean;
  status: string;
  reference: string;
  createdAt: string;
  needsCryptoTxHash?: boolean;
  cryptoTxHash?: string;
};

export function buildUnifiedWalletFeed(
  walletSummary: WalletSummaryLike,
  customerWithdrawals: CustomerWithdrawalLike[] = []
): UnifiedWalletActivityItem[] {
  const items: UnifiedWalletActivityItem[] = [];
  const transactions = Array.isArray(walletSummary?.transactions) ? walletSummary.transactions : [];
  const topups = Array.isArray(walletSummary?.topups) ? walletSummary.topups : [];
  const withdrawals = Array.isArray(customerWithdrawals) ? customerWithdrawals : [];

  for (const tx of transactions) {
    const amt = Number(tx?.amount || 0);
    items.push({
      key: `tx-${tx.id}`,
      kind: 'transaction',
      id: String(tx.id),
      title: String(tx.description || tx.type || 'Wallet transaction'),
      subtitle: `${String(tx.type || 'ledger').replace(/_/g, ' ')} · Ref: ${String(tx.reference || tx.id)}`,
      amountNgn: Math.abs(amt),
      isCredit: amt >= 0,
      status: 'completed',
      reference: String(tx.reference || tx.id),
      createdAt: String(tx.createdAt || ''),
    });
  }

  for (const topup of topups) {
    const isCrypto = String(topup.paymentMethod || '') === 'Crypto';
    const status = String(topup.status || 'pending');
    items.push({
      key: `topup-${topup.id}`,
      kind: 'topup',
      id: String(topup.id),
      title: isCrypto
        ? `Wallet Top-Up (${topup.cryptoSymbol || 'USDT'})`
        : `Wallet Top-Up (${topup.paymentMethod || 'Transfer'})`,
      subtitle: isCrypto
        ? `${topup.cryptoNetwork || 'Crypto'} · Ref: ${topup.id}${topup.cryptoTxHash ? ` · TX: ${topup.cryptoTxHash}` : ''}`
        : `Ref: ${topup.id}${topup.paystackReference ? ` · Paystack: ${topup.paystackReference}` : ''}`,
      amountNgn: Number(topup.amount || 0),
      amountUsdt: isCrypto && Number(topup.totalUsdt || 0) > 0 ? Number(topup.totalUsdt) : undefined,
      isCredit: true,
      status,
      reference: String(topup.id),
      createdAt: String(topup.createdAt || ''),
      needsCryptoTxHash: isCrypto && status === 'pending',
      cryptoTxHash: topup.cryptoTxHash ? String(topup.cryptoTxHash) : '',
    });
  }

  for (const w of withdrawals) {
    const isCrypto = String(w.withdrawMethod || 'bank') === 'crypto';
    items.push({
      key: `wd-${w.id}`,
      kind: 'withdrawal',
      id: String(w.id),
      title: isCrypto
        ? `Crypto Withdrawal (${w.cryptoSymbol || 'USDT'})`
        : `Bank Withdrawal (${w.bankName || 'Bank Transfer'})`,
      subtitle: isCrypto
        ? `${w.cryptoNetwork || 'USDT'} · ${w.cryptoAddress || ''} · Ref: ${w.id}`
        : `${w.accountNumber || ''} · ${w.accountName || ''} · Ref: ${w.id}`,
      amountNgn: Number(w.totalDebited || w.amount || 0),
      amountUsdt: isCrypto && Number(w.amountUsdt || 0) > 0 ? Number(w.amountUsdt) : undefined,
      isCredit: false,
      status: String(w.status || 'pending'),
      reference: String(w.id),
      createdAt: String(w.createdAt || ''),
    });
  }

  items.sort((a, b) => {
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });

  return items;
}

export function filterUnifiedWalletFeed(
  items: UnifiedWalletActivityItem[],
  filter: WalletActivityFilter,
  query: string
): UnifiedWalletActivityItem[] {
  const q = String(query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (filter === 'transactions' && item.kind !== 'transaction') return false;
    if (filter === 'topups' && item.kind !== 'topup') return false;
    if (filter === 'withdrawals' && item.kind !== 'withdrawal') return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.reference.toLowerCase().includes(q) ||
      item.status.toLowerCase().includes(q) ||
      (item.cryptoTxHash || '').toLowerCase().includes(q)
    );
  });
}

export function resolveWalletTabFromTarget(hashOrParam?: string | null): WalletWorkspaceTab {
  const clean = String(hashOrParam || '')
    .trim()
    .toLowerCase()
    .replace(/^#/, '');
  if (clean === 'fund' || clean === 'wallet-fund' || clean === 'topup') return 'fund';
  if (clean === 'withdraw' || clean === 'wallet-withdraw') return 'withdraw';
  if (clean === 'history' || clean === 'wallet-history' || clean === 'requests') return 'history';
  return 'overview';
}
