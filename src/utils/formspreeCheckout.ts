export const ORDER_FORMSPREE_ENDPOINT = 'https://formspree.io/f/xdegrpkg';

export type FormspreeOrderItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  option?: string;
};

export type FormspreeOrderInput = {
  orderNumber?: string;
  customerName: string;
  phone: string;
  email?: string;
  address?: string;
  paymentMethod: string;
  items: FormspreeOrderItem[];
  subtotalNgn: number;
  couponCode?: string;
  couponDiscountNgn?: number;
  transferFeeNgn?: number;
  totalNgn: number;
  referralCode?: string;
  customerUserId?: string;
  crypto?: {
    coin?: string;
    symbol?: string;
    network?: string;
    address?: string;
    totalUsdt?: number;
    txHash?: string;
  } | null;
  submittedAt?: string;
};

export type FormspreeOrderPayload = {
  _subject: string;
  _replyto?: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  paymentMethod: string;
  itemCount: number;
  itemsSummary: string;
  itemsJson: string;
  subtotalNgn: number;
  couponCode: string;
  couponDiscountNgn: number;
  transferFeeNgn: number;
  totalNgn: number;
  referralCode: string;
  customerUserId: string;
  cryptoCoin: string;
  cryptoNetwork: string;
  cryptoWalletAddress: string;
  cryptoTotalUsdt: string;
  cryptoTxHash: string;
  submittedAt: string;
};

export function formatOrderItemsSummary(items: FormspreeOrderItem[]): string {
  if (!Array.isArray(items) || items.length === 0) return 'No items';
  return items
    .map((item, idx) => {
      const qty = Math.max(1, Number(item.quantity || 1));
      const unit = Math.max(0, Number(item.unitPrice || 0));
      const lineTotal = unit * qty;
      const optionPart = item.option ? ` (${item.option})` : '';
      return `${idx + 1}. ${item.name}${optionPart} x${qty} — ₦${lineTotal.toLocaleString('en-NG')}`;
    })
    .join('\n');
}

export function buildFormspreeOrderPayload(input: FormspreeOrderInput): FormspreeOrderPayload {
  const orderNumber = String(input.orderNumber || '').trim() || 'PENDING';
  const customerName = String(input.customerName || '').trim();
  const phone = String(input.phone || '').trim();
  const email = String(input.email || '').trim();
  const address = String(input.address || '').trim();
  const paymentMethod = String(input.paymentMethod || '').trim();
  const items = Array.isArray(input.items) ? input.items : [];
  const itemCount = items.reduce((sum, item) => sum + Math.max(1, Number(item.quantity || 1)), 0);
  const crypto = input.crypto || null;

  const payload: FormspreeOrderPayload = {
    _subject: `New Yakaji Order ${orderNumber} — ${customerName || 'Guest Customer'}`,
    orderNumber,
    customerName,
    phone,
    email,
    address: address || 'Not provided',
    paymentMethod,
    itemCount,
    itemsSummary: formatOrderItemsSummary(items),
    itemsJson: JSON.stringify(items),
    subtotalNgn: Number(input.subtotalNgn || 0),
    couponCode: String(input.couponCode || '').trim(),
    couponDiscountNgn: Number(input.couponDiscountNgn || 0),
    transferFeeNgn: Number(input.transferFeeNgn || 0),
    totalNgn: Number(input.totalNgn || 0),
    referralCode: String(input.referralCode || '').trim(),
    customerUserId: String(input.customerUserId || '').trim() || 'guest',
    cryptoCoin: crypto ? String(crypto.symbol || crypto.coin || '') : '',
    cryptoNetwork: crypto ? String(crypto.network || '') : '',
    cryptoWalletAddress: crypto ? String(crypto.address || '') : '',
    cryptoTotalUsdt: crypto && crypto.totalUsdt !== undefined ? Number(crypto.totalUsdt).toFixed(2) : '',
    cryptoTxHash: crypto ? String(crypto.txHash || '').trim() : '',
    submittedAt: input.submittedAt || new Date().toISOString(),
  };

  if (email) {
    payload._replyto = email;
  }

  return payload;
}

export async function submitOrderToFormspree(
  input: FormspreeOrderInput,
  fetchImpl: typeof fetch = fetch,
  endpoint: string = ORDER_FORMSPREE_ENDPOINT
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const payload = buildFormspreeOrderPayload(input);
  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      keepalive: true,
    });
    if (!response.ok) {
      let message = `Formspree returned HTTP ${response.status}`;
      try {
        const body = (await response.json()) as { error?: string; errors?: Array<{ message?: string }> };
        if (body?.error) message = body.error;
        else if (Array.isArray(body?.errors) && body.errors[0]?.message) message = body.errors[0].message;
      } catch {
        // ignore JSON parse issues on non-JSON error responses
      }
      return { ok: false, status: response.status, error: message };
    }
    return { ok: true, status: response.status };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error submitting to Formspree',
    };
  }
}
