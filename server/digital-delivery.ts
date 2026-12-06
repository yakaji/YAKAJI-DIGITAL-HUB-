import crypto from 'node:crypto';
import { getSessionSecret } from './auth-utils';
import {
  canPreviewDigitalAssetInline,
  formatDigitalFileSize,
  getDigitalKindLabel,
  resolveDigitalProductType,
  sanitizeDigitalAssetsInput,
  type OrderDigitalAssetLink,
  type OrderDigitalProductBundle,
} from '../src/utils/digitalDelivery';

export interface DigitalDownloadTokenPayload {
  scope: 'asset' | 'order';
  orderId: string;
  productId?: string;
  assetId?: string;
  exp: number;
}

const DEFAULT_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function fromBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

function getDigitalSigningKey(): Buffer {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update('yakaji-digital-download-signing-v1')
    .digest();
}

export function signDigitalDownloadToken(
  input: {
    scope: 'asset' | 'order';
    orderId: string;
    productId?: string;
    assetId?: string;
  },
  ttlSeconds = DEFAULT_TOKEN_TTL_SECONDS
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: DigitalDownloadTokenPayload = {
    scope: input.scope,
    orderId: String(input.orderId),
    ...(input.productId ? { productId: String(input.productId) } : {}),
    ...(input.assetId ? { assetId: String(input.assetId) } : {}),
    exp: now + Math.max(60, Math.floor(ttlSeconds)),
  };
  const body = toBase64Url(JSON.stringify(payload));
  const sig = toBase64Url(
    crypto.createHmac('sha256', getDigitalSigningKey()).update(body).digest()
  );
  return `${body}.${sig}`;
}

export function verifyDigitalDownloadToken(token: string): DigitalDownloadTokenPayload | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const expectedSig = crypto
      .createHmac('sha256', getDigitalSigningKey())
      .update(body)
      .digest();
    const providedSig = fromBase64Url(sig);
    if (expectedSig.length !== providedSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, providedSig)) return null;
    const parsed = JSON.parse(fromBase64Url(body).toString('utf8')) as DigitalDownloadTokenPayload;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.scope !== 'asset' && parsed.scope !== 'order') return null;
    if (!parsed.orderId || typeof parsed.exp !== 'number') return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    if (parsed.scope === 'asset' && (!parsed.productId || !parsed.assetId)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildDigitalDownloadUrl(
  params: {
    orderId: string;
    productId: string;
    assetId: string;
    preview?: boolean;
    token?: string;
  },
  originUrl = ''
): string {
  const base = originUrl ? originUrl.replace(/\/+$/, '') : '';
  const query = new URLSearchParams();
  if (params.token) query.set('token', params.token);
  if (params.preview) query.set('preview', '1');
  const qs = query.toString();
  return `${base}/api/digital-downloads/${encodeURIComponent(params.orderId)}/${encodeURIComponent(params.productId)}/${encodeURIComponent(params.assetId)}${qs ? `?${qs}` : ''}`;
}

export function buildOrderDigitalDeliveryBundle(
  order: {
    id: string;
    paymentStatus?: string;
    items?: Array<{ productId?: string; name?: string }>;
  },
  productsById: Map<string, Record<string, unknown>>,
  originUrl = ''
): {
  digitalDownloads: OrderDigitalProductBundle[];
  digitalAccessToken: string;
} {
  if (String(order.paymentStatus || '').toLowerCase() !== 'completed') {
    return { digitalDownloads: [], digitalAccessToken: '' };
  }
  const items = Array.isArray(order.items) ? order.items : [];
  const seenProductIds = new Set<string>();
  const bundles: OrderDigitalProductBundle[] = [];

  for (const item of items) {
    const productId = String(item?.productId || '').trim();
    if (!productId || seenProductIds.has(productId)) continue;
    seenProductIds.add(productId);
    const product = productsById.get(productId);
    if (!product) continue;

    const assets = sanitizeDigitalAssetsInput(product.digitalAssets);
    if (!assets.length) continue;

    const digitalProductType = resolveDigitalProductType({
      category: String(product.category || ''),
      digitalProductType: String(product.digitalProductType || ''),
      digitalAssets: assets,
    });
    const digitalDeliveryNote = String(product.digitalDeliveryNote || '').trim();

    const links: OrderDigitalAssetLink[] = assets.map((asset) => {
      const token = signDigitalDownloadToken({
        scope: 'asset',
        orderId: String(order.id),
        productId,
        assetId: asset.id,
      });
      const canPreview = canPreviewDigitalAssetInline(
        asset.kind,
        asset.fileName,
        asset.contentType
      );
      return {
        id: asset.id,
        title: asset.title,
        fileName: asset.fileName,
        kind: asset.kind,
        sizeBytes: asset.sizeBytes,
        ...(asset.durationOrPages ? { durationOrPages: asset.durationOrPages } : {}),
        downloadUrl: buildDigitalDownloadUrl(
          {
            orderId: String(order.id),
            productId,
            assetId: asset.id,
            token,
          },
          originUrl
        ),
        ...(canPreview
          ? {
              previewUrl: buildDigitalDownloadUrl(
                {
                  orderId: String(order.id),
                  productId,
                  assetId: asset.id,
                  preview: true,
                  token,
                },
                originUrl
              ),
            }
          : {}),
        canPreviewInline: canPreview,
      };
    });

    bundles.push({
      productId,
      productName: String(product.name || item.name || 'Digital Product'),
      digitalProductType,
      ...(digitalDeliveryNote ? { digitalDeliveryNote } : {}),
      assets: links,
    });
  }

  const digitalAccessToken = bundles.length
    ? signDigitalDownloadToken({
        scope: 'order',
        orderId: String(order.id),
      })
    : '';

  return {
    digitalDownloads: bundles,
    digitalAccessToken,
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildDigitalEmailSectionHtml(
  order: { orderNumber?: string; customerName?: string },
  bundles: OrderDigitalProductBundle[],
  options?: { heading?: string; intro?: string }
): string {
  if (!Array.isArray(bundles) || bundles.length === 0) return '';

  const heading = options?.heading || 'Instant Digital Downloads';
  const intro =
    options?.intro ||
    'Your payment is verified. Click any download button below to save your eBooks, course videos, audio lessons, or digital resources.';

  const productBlocks = bundles
    .map((bundle) => {
      const typeLabel =
        bundle.digitalProductType === 'course'
          ? 'Online Course'
          : bundle.digitalProductType === 'ebook'
            ? 'eBook / Guide'
            : 'Digital Download';

      const rows = bundle.assets
        .map((asset, idx) => {
          const metaParts = [
            getDigitalKindLabel(asset.kind),
            formatDigitalFileSize(asset.sizeBytes),
            asset.durationOrPages || '',
          ].filter(Boolean);
          return `<tr>
            <td style="padding:10px 10px;border-bottom:1px solid #e2e8f0;vertical-align:middle;">
              <div style="font-size:13px;font-weight:700;color:#0f172a;">${idx + 1}. ${escapeHtml(asset.title)}</div>
              <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(metaParts.join(' · '))} · ${escapeHtml(asset.fileName)}</div>
            </td>
            <td align="right" style="padding:10px 10px;border-bottom:1px solid #e2e8f0;vertical-align:middle;white-space:nowrap;">
              <a href="${escapeHtml(asset.downloadUrl)}" style="display:inline-block;padding:8px 14px;background:#0f766e;color:#ffffff;text-decoration:none;border-radius:8px;font-size:12px;font-weight:700;">Download</a>
            </td>
          </tr>`;
        })
        .join('');

      const noteHtml = bundle.digitalDeliveryNote
        ? `<div style="margin-top:8px;padding:8px 10px;background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;color:#334155;"><b>Creator note:</b> ${escapeHtml(bundle.digitalDeliveryNote)}</div>`
        : '';

      return `<div style="margin-top:12px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;padding:12px;">
        <div style="font-size:14px;font-weight:800;color:#0f172a;">${escapeHtml(bundle.productName)}</div>
        <div style="font-size:11px;font-weight:700;color:#0f766e;margin-top:2px;">${escapeHtml(typeLabel)} · ${bundle.assets.length} file${bundle.assets.length === 1 ? '' : 's'}</div>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-top:8px;">
          <tbody>${rows}</tbody>
        </table>
        ${noteHtml}
      </div>`;
    })
    .join('');

  return `<div style="margin:20px 0;padding:16px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;">
    <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:#0f766e;text-transform:uppercase;">YAKAJI DIGITAL DELIVERY · ${escapeHtml(order.orderNumber || 'ORDER')}</div>
    <h3 style="margin:4px 0 6px;font-size:16px;color:#0f172a;">${escapeHtml(heading)}</h3>
    <p style="margin:0 0 8px;font-size:13px;color:#334155;line-height:1.5;">${escapeHtml(intro)}</p>
    ${productBlocks}
  </div>`;
}
