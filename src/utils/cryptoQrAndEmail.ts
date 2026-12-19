export type EmailActivityKey =
  | 'orderPlacedEmails'
  | 'paymentConfirmedEmails'
  | 'orderStatusEmails'
  | 'passwordResetEmails'
  | 'accountAndVendorEmails'
  | 'walletAndPayoutEmails';

export interface EmailActivitySettings {
  orderPlacedEmails: boolean;
  paymentConfirmedEmails: boolean;
  orderStatusEmails: boolean;
  passwordResetEmails: boolean;
  accountAndVendorEmails: boolean;
  walletAndPayoutEmails: boolean;
  updatedAt?: string;
}

export const DEFAULT_EMAIL_ACTIVITY_SETTINGS: EmailActivitySettings = {
  orderPlacedEmails: true,
  paymentConfirmedEmails: true,
  orderStatusEmails: true,
  passwordResetEmails: true,
  accountAndVendorEmails: true,
  walletAndPayoutEmails: true,
};

export const EMAIL_ACTIVITY_META: Array<{
  key: EmailActivityKey;
  label: string;
  description: string;
}> = [
  {
    key: 'orderPlacedEmails',
    label: 'New Order & Checkout Instructions',
    description: 'Emails customer, vendor, and admin when a new order is placed (including manual transfer or USDT details).',
  },
  {
    key: 'paymentConfirmedEmails',
    label: 'Payment Confirmation & Digital Delivery',
    description: 'Emails customer, vendor, and admin when payment is marked Successfully Paid, TX hash submitted, or digital products are auto-delivered.',
  },
  {
    key: 'orderStatusEmails',
    label: 'Order Fulfilment & Delivery Updates',
    description: 'Emails customer on order stage updates (Confirmed, Processing, Shipped, Delivered, Completed, Cancelled).',
  },
  {
    key: 'passwordResetEmails',
    label: 'Forgot Password & 6-Digit Codes',
    description: 'Automatically emails 6-digit verification codes and password-changed confirmations.',
  },
  {
    key: 'accountAndVendorEmails',
    label: 'Account, Vendor & Affiliate Alerts',
    description: 'Emails customer welcome notices plus vendor and affiliate application approvals and updates.',
  },
  {
    key: 'walletAndPayoutEmails',
    label: 'Wallet Top-Ups & Withdrawals',
    description: 'Emails customer and vendor confirmations when wallet credits or payout withdrawals update.',
  },
];

export function normalizeEmailActivitySettings(raw: unknown): EmailActivitySettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    orderPlacedEmails: obj.orderPlacedEmails === undefined ? true : Boolean(obj.orderPlacedEmails),
    paymentConfirmedEmails: obj.paymentConfirmedEmails === undefined ? true : Boolean(obj.paymentConfirmedEmails),
    orderStatusEmails: obj.orderStatusEmails === undefined ? true : Boolean(obj.orderStatusEmails),
    passwordResetEmails: obj.passwordResetEmails === undefined ? true : Boolean(obj.passwordResetEmails),
    accountAndVendorEmails: obj.accountAndVendorEmails === undefined ? true : Boolean(obj.accountAndVendorEmails),
    walletAndPayoutEmails: obj.walletAndPayoutEmails === undefined ? true : Boolean(obj.walletAndPayoutEmails),
    ...(obj.updatedAt ? { updatedAt: String(obj.updatedAt) } : {}),
  };
}

export function resolveEmailActivityCategory(trigger?: string): EmailActivityKey | 'always' {
  const t = String(trigger || '').trim().toLowerCase();
  if (!t || t === 'admin_test_email' || t === 'admin_manual_resend' || t === 'digital_delivery_copy') return 'always';
  if (t.includes('password') || t.includes('reset_code')) return 'passwordResetEmails';
  if (t.includes('digital_delivery') || t.includes('digital_product')) return 'paymentConfirmedEmails';
  if (t.includes('wallet') || t.includes('topup') || t.includes('withdrawal')) return 'walletAndPayoutEmails';
  if (t.includes('vendor') || t.includes('affiliate') || t.includes('welcome')) return 'accountAndVendorEmails';
  if (t.includes('payment') || t.includes('crypto_tx') || t.includes('paystack')) return 'paymentConfirmedEmails';
  if (t.includes('new_order')) return 'orderPlacedEmails';
  if (t.includes('order_')) return 'orderStatusEmails';
  return 'orderStatusEmails';
}

export function isEmailActivityEnabled(
  settings: EmailActivitySettings | null | undefined,
  trigger?: string
): boolean {
  const category = resolveEmailActivityCategory(trigger);
  if (category === 'always') return true;
  const normalized = normalizeEmailActivitySettings(settings);
  return normalized[category];
}

export function buildCryptoQrPayload(address: unknown): string {
  const clean = String(address || '').trim();
  if (!clean || clean.length < 8 || /\s/.test(clean)) return '';
  return clean;
}

export function formatPaymentStatusLabel(status?: string): string {
  const normalized = String(status || '').trim().toLowerCase();
  if (
    normalized === 'completed' ||
    normalized === 'paid' ||
    normalized === 'successfully paid' ||
    normalized === 'payment successful'
  ) {
    return 'Successfully Paid';
  }
  if (normalized === 'rejected' || normalized === 'failed') return 'Payment Rejected';
  return 'Pending Payment';
}

export function classifyPaymentMethod(
  paymentMethod?: string
): 'crypto' | 'bank' | 'paystack' | 'wallet' | 'other' {
  const normalized = String(paymentMethod || '').trim().toLowerCase();
  if (!normalized) return 'other';
  if (normalized.includes('crypto') || normalized.includes('usdt') || normalized.includes('trc') || normalized.includes('bep') || normalized.includes('erc')) {
    return 'crypto';
  }
  if (normalized.includes('bank') || normalized.includes('manual') || normalized.includes('transfer')) {
    return 'bank';
  }
  if (normalized.includes('paystack')) return 'paystack';
  if (normalized.includes('wallet')) return 'wallet';
  return 'other';
}
