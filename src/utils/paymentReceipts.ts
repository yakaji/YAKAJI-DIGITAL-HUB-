import { classifyPaymentMethod } from './cryptoQrAndEmail';
import { formatUsdt } from './cryptoPayments';

export interface OrderReceiptLike {
  orderNumber?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentReference?: string;
  paystackReference?: string;
  paystackChannel?: string;
  paymentConfirmationMethod?: string;
  paymentGatewayFee?: number;
  subtotal?: number;
  couponCode?: string;
  couponDiscount?: number;
  transferFee?: number;
  total?: number;
  cryptoCoin?: string;
  cryptoSymbol?: string;
  cryptoNetwork?: string;
  cryptoAddress?: string;
  cryptoTxHash?: string;
  cryptoUsdtRate?: number;
  cryptoItemsUsdt?: number;
  cryptoTransferFeeUsdt?: number;
  cryptoTotalUsdt?: number;
}

export interface PaymentReceiptRow {
  label: string;
  value: string;
  mono?: boolean;
  highlight?: boolean;
}

export function formatPaystackChannelLabel(channel?: string): string {
  const clean = String(channel || '').trim().toLowerCase();
  if (!clean) return '';
  const map: Record<string, string> = {
    card: 'Card',
    bank: 'Bank',
    bank_transfer: 'Bank Transfer',
    ussd: 'USSD',
    qr: 'QR Code',
    mobile_money: 'Mobile Money',
    apple_pay: 'Apple Pay',
    eft: 'EFT',
  };
  if (map[clean]) return map[clean];
  return clean
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function resolveOrderPaymentReference(order: OrderReceiptLike): string {
  const methodKind = classifyPaymentMethod(order.paymentMethod);
  const paystackRef = String(order.paystackReference || '').trim();
  const paymentRef = String(order.paymentReference || '').trim();
  const cryptoTxHash = String(order.cryptoTxHash || '').trim();
  const orderNumber = String(order.orderNumber || '').trim();

  if (methodKind === 'crypto') {
    return cryptoTxHash || paymentRef || orderNumber || '—';
  }
  if (methodKind === 'paystack') {
    return paystackRef || paymentRef || orderNumber || '—';
  }
  return paymentRef || paystackRef || orderNumber || '—';
}

export function buildPaymentReceiptRows(order: OrderReceiptLike): PaymentReceiptRow[] {
  const methodKind = classifyPaymentMethod(order.paymentMethod);
  const methodLabel = String(order.paymentMethod || 'Payment').trim() || 'Payment';
  const orderNumber = String(order.orderNumber || 'ORDER').trim();
  const reference = resolveOrderPaymentReference(order);

  const rows: PaymentReceiptRow[] = [
    { label: 'Order number', value: orderNumber },
    { label: 'Payment status', value: 'Completed', highlight: true },
    { label: 'Payment method', value: methodLabel },
    {
      label: methodKind === 'crypto' ? 'TX hash / reference' : methodKind === 'paystack' ? 'Paystack reference' : 'Reference',
      value: reference,
      mono: methodKind === 'crypto' && Boolean(order.cryptoTxHash),
    },
  ];

  if (methodKind === 'paystack') {
    const channelLabel = formatPaystackChannelLabel(order.paystackChannel);
    if (channelLabel) {
      rows.push({ label: 'Payment channel', value: channelLabel });
    }
    const confirmationMethod = String(order.paymentConfirmationMethod || '').trim();
    if (confirmationMethod) {
      rows.push({ label: 'Verified via', value: confirmationMethod });
    }
  } else if (methodKind === 'crypto') {
    const coinLabel = [order.cryptoCoin || order.cryptoSymbol, order.cryptoNetwork]
      .filter(Boolean)
      .join(' · ');
    if (coinLabel) {
      rows.push({ label: 'Asset & network', value: coinLabel });
    }
    const itemsUsdt = Number(order.cryptoItemsUsdt || 0);
    const feeUsdt = Number(order.cryptoTransferFeeUsdt || 0);
    const totalUsdt = Number(order.cryptoTotalUsdt || 0);
    const rate = Number(order.cryptoUsdtRate || 0);
    if (itemsUsdt > 0) {
      rows.push({ label: 'Products subtotal (USDT)', value: formatUsdt(itemsUsdt) });
    }
    if (feeUsdt > 0) {
      rows.push({ label: 'Crypto transfer fee', value: `+${formatUsdt(feeUsdt)}` });
    }
    if (totalUsdt > 0) {
      rows.push({ label: 'Total sent (USDT)', value: formatUsdt(totalUsdt), highlight: true });
    }
    if (rate > 0) {
      rows.push({
        label: 'Locked exchange rate',
        value: `1 USDT = ₦${rate.toLocaleString('en-NG')}`,
      });
    }
    const address = String(order.cryptoAddress || '').trim();
    if (address) {
      rows.push({ label: 'Receiving wallet', value: address, mono: true });
    }
  } else {
    const confirmationMethod = String(order.paymentConfirmationMethod || '').trim();
    if (confirmationMethod) {
      rows.push({ label: 'Verified via', value: confirmationMethod });
    }
  }

  return rows;
}
