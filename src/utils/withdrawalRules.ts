import {
  DEFAULT_USDT_NGN_RATE,
  normalizeUsdtNgnRate,
  roundUsdt,
} from './cryptoPayments';

export const VENDOR_NGN_WITHDRAWAL_FEE = 1000;
export const CUSTOMER_NGN_WITHDRAWAL_FEE = 500;
export const VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT = 2;
export const CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT = 1;
export const CRYPTO_WITHDRAWAL_MAX_USDT = 10;
export const CUSTOMER_NGN_WITHDRAWAL_MIN = 1000;
export const CUSTOMER_NGN_WITHDRAWAL_MAX = 5000;
export const CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT = 1;
export const VENDOR_CRYPTO_WITHDRAWAL_MIN_USDT = 3;

export type WithdrawalMethod = 'bank' | 'crypto';

export interface WithdrawalCryptoDestination {
  coin: string;
  symbol: string;
  network: string;
  address: string;
  memo?: string;
}

export interface VendorWithdrawalQuote {
  method: WithdrawalMethod;
  reservedNgn: number;
  feeNgn: number;
  netNgn: number;
  amountUsdt: number;
  feeUsdt: number;
  netUsdt: number;
  usdtNgnRate: number;
}

export interface CustomerWithdrawalQuote {
  method: WithdrawalMethod;
  amountNgn: number;
  feeNgn: number;
  totalDebitedNgn: number;
  netNgn: number;
  amountUsdt: number;
  feeUsdt: number;
  totalDebitedUsdt: number;
  netUsdt: number;
  usdtNgnRate: number;
}

function cleanText(value: unknown, maxLength: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function normalizeWithdrawalMethod(value: unknown): WithdrawalMethod {
  return String(value || '').trim().toLowerCase() === 'crypto' ? 'crypto' : 'bank';
}

export function validateWithdrawalCryptoDestination(
  input: Partial<WithdrawalCryptoDestination> | null | undefined
):
  | { ok: true; destination: WithdrawalCryptoDestination }
  | { ok: false; error: string } {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Enter your receiving cryptocurrency wallet details.' };
  }
  const coin = cleanText(input.coin || 'Tether USD', 48);
  const symbol = cleanText(input.symbol || 'USDT', 12).toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const network = cleanText(input.network, 48);
  const address = String(input.address ?? '').trim();
  const memo = cleanText(input.memo, 64);

  if (symbol.length < 2 || symbol.length > 12) {
    return { ok: false, error: 'Select a valid cryptocurrency symbol (e.g. USDT).' };
  }
  if (network.length < 2) {
    return { ok: false, error: 'Select the receiving blockchain network (for example, TRC-20 or BEP-20).' };
  }
  if (address.length < 16 || address.length > 160 || /\s|[<>'"`]/.test(address)) {
    return {
      ok: false,
      error: 'Enter a valid destination wallet address (16–160 characters with no spaces or HTML characters).',
    };
  }

  return {
    ok: true,
    destination: {
      coin: coin || symbol,
      symbol,
      network,
      address,
      ...(memo ? { memo } : {}),
    },
  };
}

export function resolveVendorWithdrawalQuote(input: {
  method: unknown;
  amountNgn?: unknown;
  amountUsdt?: unknown;
  usdtNgnRate?: unknown;
}):
  | { ok: true; quote: VendorWithdrawalQuote }
  | { ok: false; error: string } {
  const method = normalizeWithdrawalMethod(input.method);
  const rate = normalizeUsdtNgnRate(input.usdtNgnRate ?? DEFAULT_USDT_NGN_RATE);

  if (method === 'crypto') {
    const rawUsdt = Number(input.amountUsdt);
    const amountUsdt = roundUsdt(rawUsdt);
    if (!Number.isFinite(rawUsdt) || amountUsdt <= 0) {
      return { ok: false, error: 'Enter a valid USDT withdrawal amount.' };
    }
    if (amountUsdt < VENDOR_CRYPTO_WITHDRAWAL_MIN_USDT) {
      return {
        ok: false,
        error: `Minimum vendor crypto withdrawal is ${VENDOR_CRYPTO_WITHDRAWAL_MIN_USDT} USDT (to cover the ${VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT} USDT fee).`,
      };
    }
    if (amountUsdt > CRYPTO_WITHDRAWAL_MAX_USDT) {
      return {
        ok: false,
        error: `Maximum crypto withdrawal for vendors is ${CRYPTO_WITHDRAWAL_MAX_USDT} USDT per request.`,
      };
    }
    const feeUsdt = VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT;
    const netUsdt = roundUsdt(amountUsdt - feeUsdt);
    const reservedNgn = Math.round(amountUsdt * rate);
    const feeNgn = Math.round(feeUsdt * rate);
    const netNgn = Math.max(0, reservedNgn - feeNgn);
    return {
      ok: true,
      quote: {
        method,
        reservedNgn,
        feeNgn,
        netNgn,
        amountUsdt,
        feeUsdt,
        netUsdt,
        usdtNgnRate: rate,
      },
    };
  }

  const amount = Math.floor(Number(input.amountNgn));
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { ok: false, error: 'Enter a valid Naira withdrawal amount.' };
  }
  if (amount <= VENDOR_NGN_WITHDRAWAL_FEE) {
    return {
      ok: false,
      error: `Vendor Naira withdrawal must exceed the ₦${VENDOR_NGN_WITHDRAWAL_FEE.toLocaleString('en-NG')} withdrawal fee.`,
    };
  }
  const feeNgn = VENDOR_NGN_WITHDRAWAL_FEE;
  const netNgn = amount - feeNgn;
  return {
    ok: true,
    quote: {
      method: 'bank',
      reservedNgn: amount,
      feeNgn,
      netNgn,
      amountUsdt: 0,
      feeUsdt: 0,
      netUsdt: 0,
      usdtNgnRate: rate,
    },
  };
}

export function resolveCustomerWithdrawalQuote(input: {
  method: unknown;
  amountNgn?: unknown;
  amountUsdt?: unknown;
  usdtNgnRate?: unknown;
}):
  | { ok: true; quote: CustomerWithdrawalQuote }
  | { ok: false; error: string } {
  const method = normalizeWithdrawalMethod(input.method);
  const rate = normalizeUsdtNgnRate(input.usdtNgnRate ?? DEFAULT_USDT_NGN_RATE);

  if (method === 'crypto') {
    const rawUsdt = Number(input.amountUsdt);
    const amountUsdt = roundUsdt(rawUsdt);
    if (!Number.isFinite(rawUsdt) || amountUsdt <= 0) {
      return { ok: false, error: 'Enter a valid USDT withdrawal amount.' };
    }
    if (amountUsdt < CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT) {
      return {
        ok: false,
        error: `Minimum customer crypto withdrawal is ${CUSTOMER_CRYPTO_WITHDRAWAL_MIN_USDT} USDT.`,
      };
    }
    if (amountUsdt > CRYPTO_WITHDRAWAL_MAX_USDT) {
      return {
        ok: false,
        error: `Maximum crypto withdrawal for customers is ${CRYPTO_WITHDRAWAL_MAX_USDT} USDT per request.`,
      };
    }
    const feeUsdt = CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT;
    const totalDebitedUsdt = roundUsdt(amountUsdt + feeUsdt);
    const amountNgn = Math.round(amountUsdt * rate);
    const feeNgn = Math.round(feeUsdt * rate);
    const totalDebitedNgn = amountNgn + feeNgn;
    return {
      ok: true,
      quote: {
        method,
        amountNgn,
        feeNgn,
        totalDebitedNgn,
        netNgn: amountNgn,
        amountUsdt,
        feeUsdt,
        totalDebitedUsdt,
        netUsdt: amountUsdt,
        usdtNgnRate: rate,
      },
    };
  }

  const amount = Math.floor(Number(input.amountNgn));
  if (!Number.isSafeInteger(amount) || amount < CUSTOMER_NGN_WITHDRAWAL_MIN) {
    return {
      ok: false,
      error: `Enter a customer Naira withdrawal amount of at least ₦${CUSTOMER_NGN_WITHDRAWAL_MIN.toLocaleString('en-NG')}.`,
    };
  }
  if (amount > CUSTOMER_NGN_WITHDRAWAL_MAX) {
    return {
      ok: false,
      error: `Maximum customer Naira withdrawal is ₦${CUSTOMER_NGN_WITHDRAWAL_MAX.toLocaleString('en-NG')} per request.`,
    };
  }
  const feeNgn = CUSTOMER_NGN_WITHDRAWAL_FEE;
  return {
    ok: true,
    quote: {
      method: 'bank',
      amountNgn: amount,
      feeNgn,
      totalDebitedNgn: amount + feeNgn,
      netNgn: amount,
      amountUsdt: 0,
      feeUsdt: 0,
      totalDebitedUsdt: 0,
      netUsdt: 0,
      usdtNgnRate: rate,
    },
  };
}
