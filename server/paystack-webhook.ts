import crypto from 'node:crypto';

export function computePaystackWebhookSignature(
  rawBody: Buffer | string,
  secretKey: string
): string {
  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, 'utf8');
  return crypto.createHmac('sha512', secretKey).update(bodyBuf).digest('hex');
}

export function verifyPaystackWebhookSignature(
  rawBody: Buffer | string | undefined,
  signatureHeader: string | string[] | undefined,
  secretKey: string
): boolean {
  if (!rawBody || !secretKey) return false;
  const rawSig = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  const cleanedSig = String(rawSig || '').trim().toLowerCase();
  if (!/^[a-f0-9]{128}$/.test(cleanedSig)) return false;

  const expectedHex = computePaystackWebhookSignature(rawBody, secretKey);
  const actualBuf = Buffer.from(cleanedSig, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}
