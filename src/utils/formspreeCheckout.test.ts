import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ORDER_FORMSPREE_ENDPOINT,
  buildFormspreeOrderPayload,
  formatOrderItemsSummary,
  submitOrderToFormspree,
} from './formspreeCheckout';

describe('formspreeCheckout helpers', () => {
  it('uses the configured Formspree endpoint', () => {
    assert.equal(ORDER_FORMSPREE_ENDPOINT, 'https://formspree.io/f/xdegrpkg');
  });

  it('builds complete checkout payload including items, totals, coupon, and crypto details', () => {
    const payload = buildFormspreeOrderPayload({
      orderNumber: 'YDH-2026-0091',
      customerName: 'Amina Yusuf',
      phone: '+2348012345678',
      email: 'amina@example.com',
      address: '14 Admiralty Way, Lekki Phase 1, Lagos',
      paymentMethod: 'Crypto',
      items: [
        {
          productId: 'prod-1',
          name: 'Digital Launch Kit',
          quantity: 2,
          unitPrice: 15000,
          option: 'Pro Bundle',
        },
      ],
      subtotalNgn: 30000,
      couponCode: 'SAVE10',
      couponDiscountNgn: 3000,
      transferFeeNgn: 1600,
      totalNgn: 28600,
      referralCode: 'AFF-99',
      customerUserId: 'usr-123',
      crypto: {
        coin: 'Tether',
        symbol: 'USDT',
        network: 'TRC20',
        address: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE',
        totalUsdt: 17.88,
        txHash: '0xabc123',
      },
      submittedAt: '2026-11-30T16:15:00.000Z',
    });

    assert.equal(payload._subject, 'New Yakaji Order YDH-2026-0091 — Amina Yusuf');
    assert.equal(payload._replyto, 'amina@example.com');
    assert.equal(payload.itemCount, 2);
    assert.match(payload.itemsSummary, /1\. Digital Launch Kit \(Pro Bundle\) x2 — ₦30,000/);
    assert.equal(payload.totalNgn, 28600);
    assert.equal(payload.couponCode, 'SAVE10');
    assert.equal(payload.cryptoCoin, 'USDT');
    assert.equal(payload.cryptoNetwork, 'TRC20');
    assert.equal(payload.cryptoTotalUsdt, '17.88');
    assert.equal(payload.cryptoTxHash, '0xabc123');
    assert.equal(payload.referralCode, 'AFF-99');
  });

  it('formats empty item arrays safely and omits _replyto when email is blank', () => {
    assert.equal(formatOrderItemsSummary([]), 'No items');
    const payload = buildFormspreeOrderPayload({
      customerName: 'Guest Buyer',
      phone: '+2348000000000',
      email: '',
      paymentMethod: 'Bank transfer',
      items: [],
      subtotalNgn: 0,
      totalNgn: 0,
    });
    assert.equal(payload._replyto, undefined);
    assert.equal(payload.customerUserId, 'guest');
    assert.equal(payload.address, 'Not provided');
  });

  it('posts JSON with keepalive to Formspree and handles both success and failure gracefully', async () => {
    let capturedUrl = '';
    let capturedInit: RequestInit | undefined;

    const okResult = await submitOrderToFormspree(
      {
        orderNumber: 'YDH-101',
        customerName: 'Chidi Obi',
        phone: '+2348099988877',
        email: 'chidi@example.com',
        paymentMethod: 'Paystack',
        items: [{ productId: 'p1', name: 'Course', quantity: 1, unitPrice: 5000 }],
        subtotalNgn: 5000,
        totalNgn: 5000,
      },
      (async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = String(url);
        capturedInit = init;
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }) as typeof fetch
    );

    assert.equal(okResult.ok, true);
    assert.equal(capturedUrl, 'https://formspree.io/f/xdegrpkg');
    assert.equal(capturedInit?.method, 'POST');
    assert.equal(capturedInit?.keepalive, true);
    const parsedBody = JSON.parse(String(capturedInit?.body));
    assert.equal(parsedBody.orderNumber, 'YDH-101');
    assert.equal(parsedBody.customerName, 'Chidi Obi');

    const failResult = await submitOrderToFormspree(
      {
        customerName: 'Test',
        phone: '+2348000000000',
        paymentMethod: 'Bank transfer',
        items: [],
        subtotalNgn: 0,
        totalNgn: 0,
      },
      (async () => {
        throw new Error('Network offline');
      }) as typeof fetch
    );
    assert.equal(failResult.ok, false);
    assert.equal(failResult.error, 'Network offline');
  });
});
