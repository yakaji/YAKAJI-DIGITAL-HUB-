export type PaystackMode = 'live' | 'test' | 'unknown' | 'missing';
export type PaystackChannel = 'order' | 'wallet' | 'affiliate' | 'vendor_verify';

export interface PaystackStatusSummary {
  paystackConfigured: boolean;
  paystackValid: boolean;
  mode: PaystackMode;
  message: string;
  checkedAt?: string;
  callbackOrigin?: string;
  webhookPath?: string;
  channels?: string[];
}

export interface PaystackVerificationApiPayload {
  status?: boolean;
  message?: string;
  data?: {
    status?: string;
    amount?: number;
    fees?: number;
    currency?: string;
    reference?: string;
    paid_at?: string;
    channel?: string;
  };
}

export type PaystackVerifyCheckResult =
  | {
      ok: true;
      amountNgn: number;
      gatewayFeeNgn: number;
      reference: string;
      channel: string;
      paidAt: string;
    }
  | {
      ok: false;
      pending: boolean;
      gatewayStatus: string;
      reason: string;
    };

export function detectPaystackMode(secretKey: string | null | undefined): PaystackMode {
  const trimmed = String(secretKey || '').trim();
  if (!trimmed) return 'missing';
  if (trimmed.startsWith('sk_live_') && trimmed.length >= 16) return 'live';
  if (trimmed.startsWith('sk_test_') && trimmed.length >= 16) return 'test';
  return 'unknown';
}

export function isValidPaystackSecretKeyFormat(secretKey: string | null | undefined): boolean {
  const mode = detectPaystackMode(secretKey);
  return mode === 'live' || mode === 'test';
}

export function normalizeSafeCallbackOrigin(
  candidateOrigin: string | null | undefined,
  fallback = 'http://localhost:3000'
): string {
  const tryNormalize = (raw: string | null | undefined): string => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    try {
      const url = new URL(trimmed);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
      return url.origin;
    } catch {
      return '';
    }
  };
  return tryNormalize(candidateOrigin) || tryNormalize(fallback) || 'http://localhost:3000';
}

const CHANNEL_QUERY_MAP: Record<PaystackChannel, string> = {
  order: 'payment=paystack',
  wallet: 'wallet=paystack',
  affiliate: 'affiliate=paystack',
  vendor_verify: 'vendor_verify=paystack',
};

export function buildPaystackCallbackUrl(
  origin: string | null | undefined,
  channel: PaystackChannel
): string {
  const safeOrigin = normalizeSafeCallbackOrigin(origin);
  const query = CHANNEL_QUERY_MAP[channel];
  return `${safeOrigin}/?${query}`;
}

export function validatePaystackVerifyResponse(params: {
  responseOk: boolean;
  payload: PaystackVerificationApiPayload | null | undefined;
  expectedReference: string;
  expectedAmountNgn: number;
  expectedCurrency?: string;
}): PaystackVerifyCheckResult {
  const {
    responseOk,
    payload,
    expectedReference,
    expectedAmountNgn,
    expectedCurrency = 'NGN',
  } = params;
  const cleanRef = String(expectedReference || '').trim();
  const expectedKobo = Math.round(Number(expectedAmountNgn) * 100);

  if (!responseOk || !payload || payload.status !== true || !payload.data) {
    return {
      ok: false,
      pending: false,
      gatewayStatus: 'unreachable',
      reason:
        (payload && typeof payload.message === 'string' && payload.message.trim()) ||
        'Paystack could not verify this transaction reference.',
    };
  }

  const data = payload.data;
  const gatewayStatus = String(data.status || 'unknown').toLowerCase();
  if (gatewayStatus !== 'success') {
    return {
      ok: false,
      pending: gatewayStatus === 'pending' || gatewayStatus === 'ongoing' || gatewayStatus === 'queued',
      gatewayStatus,
      reason: `Paystack transaction status is "${gatewayStatus}" (not yet confirmed successful).`,
    };
  }

  if (String(data.reference || '').trim() !== cleanRef) {
    return {
      ok: false,
      pending: false,
      gatewayStatus,
      reason: 'Paystack transaction reference does not match this payment record.',
    };
  }

  if (String(data.currency || '').toUpperCase() !== expectedCurrency.toUpperCase()) {
    return {
      ok: false,
      pending: false,
      gatewayStatus,
      reason: `Paystack currency mismatch (expected ${expectedCurrency}).`,
    };
  }

  if (!Number.isFinite(expectedKobo) || expectedKobo <= 0 || Number(data.amount) !== expectedKobo) {
    return {
      ok: false,
      pending: false,
      gatewayStatus,
      reason: 'Paystack paid amount does not match the required transaction total.',
    };
  }

  return {
    ok: true,
    amountNgn: Number(data.amount) / 100,
    gatewayFeeNgn: Math.max(0, Number(data.fees || 0) / 100),
    reference: cleanRef,
    channel: String(data.channel || 'card'),
    paidAt: String(data.paid_at || new Date().toISOString()),
  };
}
