import crypto from 'node:crypto';
import { getSessionSecret } from './auth-utils';
import {
  canPreviewDigitalAssetInline,
  formatDigitalFileSize,
  getDigitalKindLabel,
  isDigitalCategory,
  resolveDigitalProductType,
  sanitizeDigitalAssetsInput,
  sanitizeDownloadFilename,
  type DigitalProductType,
  type OrderDigitalAssetLink,
  type OrderDigitalProductBundle,
} from '../src/utils/digitalDelivery';

export interface EmailAttachmentPayload {
  content: string;
  filename: string;
  type: string;
  disposition: 'attachment';
}

export interface AttachedDigitalFileSummary {
  productId: string;
  productName: string;
  assetId: string;
  title: string;
  fileName: string;
  sizeBytes: number;
}

export interface UnattachedDigitalFileSummary {
  productId: string;
  productName: string;
  assetId: string;
  title: string;
  fileName: string;
  sizeBytes: number;
  reason: 'too_large' | 'budget_exceeded' | 'unavailable';
}

export interface DigitalProductWithoutFilesSummary {
  productId: string;
  productName: string;
  digitalProductType: DigitalProductType;
  digitalDeliveryNote?: string;
  description?: string;
  option?: string;
}

export const MAX_DIGITAL_EMAIL_SINGLE_ATTACHMENT_BYTES = 18 * 1024 * 1024;
export const MAX_DIGITAL_EMAIL_TOTAL_ATTACHMENT_BYTES = 20 * 1024 * 1024;
export const MAX_DIGITAL_EMAIL_ATTACHMENT_COUNT = 10;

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

export function isOrderEligibleForDigitalDelivery(order: {
  paymentStatus?: string;
  status?: string;
  refundedAt?: unknown;
}): boolean {
  if (String(order.paymentStatus || '').toLowerCase() !== 'completed') return false;
  const status = String(order.status || '').trim().toLowerCase();
  if (status === 'refunded' || status === 'cancelled') return false;
  if (order.refundedAt) return false;
  return true;
}

export function canCustomerManuallySendDigitalCopy(params: {
  order: {
    paymentStatus?: string;
    status?: string;
    refundedAt?: unknown;
    digitalDeliveryEmailSentAt?: unknown;
    digitalDeliveryManualLastAttemptAt?: unknown;
  };
  isAdmin: boolean;
  nowMs?: number;
  cooldownMs?: number;
}): { allowed: boolean; reason?: string; retryAfterSeconds?: number } {
  if (!isOrderEligibleForDigitalDelivery(params.order)) {
    return {
      allowed: false,
      reason: 'Digital delivery copies can only be emailed for confirmed, active paid orders.',
    };
  }
  if (params.isAdmin) return { allowed: true };
  if (Boolean(params.order.digitalDeliveryEmailSentAt)) {
    return {
      allowed: false,
      reason: 'Your digital product has already been sent automatically to your order email.',
    };
  }
  const cooldownMs = params.cooldownMs ?? 15_000;
  const lastAttemptRaw = params.order.digitalDeliveryManualLastAttemptAt;
  if (lastAttemptRaw && cooldownMs > 0) {
    const lastMs = Date.parse(String(lastAttemptRaw));
    const nowMs = params.nowMs ?? Date.now();
    if (Number.isFinite(lastMs) && nowMs >= lastMs && nowMs - lastMs < cooldownMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - (nowMs - lastMs)) / 1000));
      return {
        allowed: false,
        reason: `Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'} before trying again.`,
        retryAfterSeconds,
      };
    }
  }
  return { allowed: true };
}

export type ParsedByteRange =
  | { kind: 'full' }
  | { kind: 'partial'; start: number; end: number }
  | { kind: 'unsatisfiable' };

export function parseByteRangeHeader(rangeHeader: string | undefined, totalBytes: number): ParsedByteRange {
  if (!rangeHeader || !Number.isFinite(totalBytes) || totalBytes <= 0) {
    return { kind: 'full' };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return { kind: 'full' };
  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) return { kind: 'unsatisfiable' };

  if (!rawStart && rawEnd) {
    const suffixLength = Number(rawEnd);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return { kind: 'unsatisfiable' };
    const start = Math.max(0, totalBytes - suffixLength);
    return { kind: 'partial', start, end: totalBytes - 1 };
  }

  const start = Number(rawStart);
  if (!Number.isFinite(start) || start < 0 || start >= totalBytes) {
    return { kind: 'unsatisfiable' };
  }
  const end = rawEnd ? Math.min(totalBytes - 1, Number(rawEnd)) : totalBytes - 1;
  if (!Number.isFinite(end) || end < start) return { kind: 'unsatisfiable' };
  return { kind: 'partial', start, end };
}

export function buildOrderDigitalDeliveryBundle(
  order: {
    id: string;
    paymentStatus?: string;
    status?: string;
    refundedAt?: unknown;
    items?: Array<{ productId?: string; name?: string }>;
  },
  productsById: Map<string, Record<string, unknown>>,
  originUrl = ''
): {
  digitalDownloads: OrderDigitalProductBundle[];
  digitalAccessToken: string;
} {
  if (!isOrderEligibleForDigitalDelivery(order)) {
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

export function isProductDigitalRecord(product: Record<string, unknown> | undefined | null): boolean {
  if (!product) return false;
  if (Boolean(product.isDigital)) return true;
  const assets = sanitizeDigitalAssetsInput(product.digitalAssets);
  if (assets.length > 0) return true;
  const resolved = resolveDigitalProductType({
    category: String(product.category || ''),
    digitalProductType: String(product.digitalProductType || ''),
    digitalAssets: assets,
  });
  if (resolved !== 'physical') return true;
  return isDigitalCategory(String(product.category || ''));
}

export function findDigitalProductsWithoutAssets(
  order: {
    items?: Array<{ productId?: string; name?: string; option?: string }>;
  },
  productsById: Map<string, Record<string, unknown>>
): DigitalProductWithoutFilesSummary[] {
  const items = Array.isArray(order.items) ? order.items : [];
  const seenProductIds = new Set<string>();
  const out: DigitalProductWithoutFilesSummary[] = [];

  for (const item of items) {
    const productId = String(item?.productId || '').trim();
    if (!productId || seenProductIds.has(productId)) continue;
    seenProductIds.add(productId);
    const product = productsById.get(productId);
    if (!product) continue;

    const assets = sanitizeDigitalAssetsInput(product.digitalAssets);
    if (assets.length > 0) continue;
    if (!isProductDigitalRecord(product)) continue;

    const digitalProductType = resolveDigitalProductType({
      category: String(product.category || ''),
      digitalProductType: String(product.digitalProductType || ''),
      digitalAssets: [],
    });
    const resolvedType: DigitalProductType =
      digitalProductType === 'physical' ? 'digital_file' : digitalProductType;
    const digitalDeliveryNote = String(product.digitalDeliveryNote || '').trim();
    const description = String(product.description || '').trim().slice(0, 600);
    const option = String(item?.option || '').trim();

    out.push({
      productId,
      productName: String(product.name || item.name || 'Digital Product'),
      digitalProductType: resolvedType,
      ...(digitalDeliveryNote ? { digitalDeliveryNote } : {}),
      ...(description ? { description } : {}),
      ...(option ? { option } : {}),
    });
  }

  return out;
}

export function deduplicateAttachmentFilename(rawName: string, usedLowerNames: Set<string>): string {
  const safe = sanitizeDownloadFilename(rawName);
  const lower = safe.toLowerCase();
  if (!usedLowerNames.has(lower)) {
    usedLowerNames.add(lower);
    return safe;
  }
  const dotIdx = safe.lastIndexOf('.');
  const stem = dotIdx > 0 ? safe.slice(0, dotIdx) : safe;
  const ext = dotIdx > 0 ? safe.slice(dotIdx) : '';
  let counter = 2;
  while (counter < 100) {
    const candidate = `${stem}-${counter}${ext}`;
    if (!usedLowerNames.has(candidate.toLowerCase())) {
      usedLowerNames.add(candidate.toLowerCase());
      return candidate;
    }
    counter += 1;
  }
  const fallback = `${stem}-${Date.now()}${ext}`;
  usedLowerNames.add(fallback.toLowerCase());
  return fallback;
}

export async function prepareDigitalEmailAttachments(
  order: {
    id: string;
    paymentStatus?: string;
    status?: string;
    refundedAt?: unknown;
    items?: Array<{ productId?: string; name?: string }>;
  },
  productsById: Map<string, Record<string, unknown>>,
  readStoredMedia: (storagePath: string) => Promise<{ buffer: Buffer; contentType: string } | null>,
  limits?: {
    maxSingleBytes?: number;
    maxTotalBytes?: number;
    maxAttachments?: number;
  }
): Promise<{
  attachments: EmailAttachmentPayload[];
  attachedFiles: AttachedDigitalFileSummary[];
  unattachedFiles: UnattachedDigitalFileSummary[];
  totalAttachedBytes: number;
}> {
  if (!isOrderEligibleForDigitalDelivery(order)) {
    return {
      attachments: [],
      attachedFiles: [],
      unattachedFiles: [],
      totalAttachedBytes: 0,
    };
  }

  const maxSingleBytes = limits?.maxSingleBytes ?? MAX_DIGITAL_EMAIL_SINGLE_ATTACHMENT_BYTES;
  const maxTotalBytes = limits?.maxTotalBytes ?? MAX_DIGITAL_EMAIL_TOTAL_ATTACHMENT_BYTES;
  const maxAttachments = limits?.maxAttachments ?? MAX_DIGITAL_EMAIL_ATTACHMENT_COUNT;

  const items = Array.isArray(order.items) ? order.items : [];
  const seenProductIds = new Set<string>();
  const usedNames = new Set<string>();
  const attachments: EmailAttachmentPayload[] = [];
  const attachedFiles: AttachedDigitalFileSummary[] = [];
  const unattachedFiles: UnattachedDigitalFileSummary[] = [];
  let totalAttachedBytes = 0;

  for (const item of items) {
    const productId = String(item?.productId || '').trim();
    if (!productId || seenProductIds.has(productId)) continue;
    seenProductIds.add(productId);
    const product = productsById.get(productId);
    if (!product) continue;

    const productName = String(product.name || item.name || 'Digital Product');
    const assets = sanitizeDigitalAssetsInput(product.digitalAssets);
    for (const asset of assets) {
      if (asset.sizeBytes > maxSingleBytes) {
        unattachedFiles.push({
          productId,
          productName,
          assetId: asset.id,
          title: asset.title,
          fileName: asset.fileName,
          sizeBytes: asset.sizeBytes,
          reason: 'too_large',
        });
        continue;
      }
      if (
        attachments.length >= maxAttachments ||
        totalAttachedBytes + asset.sizeBytes > maxTotalBytes
      ) {
        unattachedFiles.push({
          productId,
          productName,
          assetId: asset.id,
          title: asset.title,
          fileName: asset.fileName,
          sizeBytes: asset.sizeBytes,
          reason: 'budget_exceeded',
        });
        continue;
      }

      const media = await readStoredMedia(asset.storagePath).catch(() => null);
      if (!media || !Buffer.isBuffer(media.buffer) || media.buffer.byteLength === 0) {
        unattachedFiles.push({
          productId,
          productName,
          assetId: asset.id,
          title: asset.title,
          fileName: asset.fileName,
          sizeBytes: asset.sizeBytes,
          reason: 'unavailable',
        });
        continue;
      }

      const actualSize = media.buffer.byteLength;
      if (actualSize > maxSingleBytes) {
        unattachedFiles.push({
          productId,
          productName,
          assetId: asset.id,
          title: asset.title,
          fileName: asset.fileName,
          sizeBytes: actualSize,
          reason: 'too_large',
        });
        continue;
      }
      if (
        attachments.length >= maxAttachments ||
        totalAttachedBytes + actualSize > maxTotalBytes
      ) {
        unattachedFiles.push({
          productId,
          productName,
          assetId: asset.id,
          title: asset.title,
          fileName: asset.fileName,
          sizeBytes: actualSize,
          reason: 'budget_exceeded',
        });
        continue;
      }

      const filename = deduplicateAttachmentFilename(asset.fileName, usedNames);
      const mime = asset.contentType || media.contentType || 'application/octet-stream';
      attachments.push({
        content: media.buffer.toString('base64'),
        filename,
        type: mime,
        disposition: 'attachment',
      });
      attachedFiles.push({
        productId,
        productName,
        assetId: asset.id,
        title: asset.title,
        fileName: filename,
        sizeBytes: actualSize,
      });
      totalAttachedBytes += actualSize;
    }
  }

  return {
    attachments,
    attachedFiles,
    unattachedFiles,
    totalAttachedBytes,
  };
}

export function buildDedicatedDigitalProductEmailContent(params: {
  order: { orderNumber?: string; customerName?: string };
  recipientEmail: string;
  bundles: OrderDigitalProductBundle[];
  productsWithoutFiles?: DigitalProductWithoutFilesSummary[];
  attachedFiles?: AttachedDigitalFileSummary[];
  unattachedFiles?: UnattachedDigitalFileSummary[];
  mode?: 'auto' | 'extra_copy';
}): {
  subject: string;
  badge: string;
  title: string;
  subtitle: string;
  bodyHtml: string;
} {
  const orderNumber = String(params.order.orderNumber || 'ORDER');
  const customerName = String(params.order.customerName || 'Customer');
  const bundles = Array.isArray(params.bundles) ? params.bundles : [];
  const noFiles = Array.isArray(params.productsWithoutFiles) ? params.productsWithoutFiles : [];
  const attachedFiles = Array.isArray(params.attachedFiles) ? params.attachedFiles : [];
  const unattachedFiles = Array.isArray(params.unattachedFiles) ? params.unattachedFiles : [];

  const allProductNames = [
    ...bundles.map((b) => b.productName),
    ...noFiles.map((p) => p.productName),
  ].filter(Boolean);

  const productHeadline =
    allProductNames.length === 1
      ? allProductNames[0]
      : allProductNames.length > 1
        ? `${allProductNames.length} Digital Products`
        : 'Digital Product';

  const isAuto = params.mode !== 'extra_copy';
  const subject = isAuto
    ? `Your Digital Product: ${productHeadline} — Order ${orderNumber} (Yakaji Digital Hub)`
    : `Your Digital Downloads Copy: ${productHeadline} — Order ${orderNumber} (Yakaji Digital Hub)`;

  const attachedNoticeHtml = attachedFiles.length
    ? `<div style="margin:14px 0;padding:12px 14px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;">
        <div style="font-size:12px;font-weight:800;color:#065f46;text-transform:uppercase;letter-spacing:0.04em;">Exact File${attachedFiles.length === 1 ? '' : 's'} Attached To This Email (${attachedFiles.length})</div>
        <p style="margin:4px 0 8px;font-size:13px;color:#064e3b;">Open or save your exact purchased product file${attachedFiles.length === 1 ? '' : 's'} directly from your email attachments below:</p>
        <ul style="margin:0;padding-left:18px;font-size:13px;color:#065f46;">
          ${attachedFiles
            .map(
              (f) =>
                `<li style="margin:3px 0;"><b>${escapeHtml(f.fileName)}</b> (${escapeHtml(formatDigitalFileSize(f.sizeBytes))}) — ${escapeHtml(f.productName)}</li>`
            )
            .join('')}
        </ul>
      </div>`
    : '';

  const hasCourseBundle = bundles.some((b) => b.digitalProductType === 'course');
  const largeFileNoticeHtml = unattachedFiles.length
    ? `<div style="margin:14px 0;padding:12px 14px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;font-size:13px;color:#78350f;">
        <b>Large or extra ${hasCourseBundle ? 'course ' : ''}file${unattachedFiles.length === 1 ? '' : 's'} ready for direct access:</b>
        ${escapeHtml(unattachedFiles.map((f) => `${f.fileName} (${formatDigitalFileSize(f.sizeBytes)})`).join(', '))}.
        Use the instant ${hasCourseBundle ? 'lesson & ' : ''}download buttons below (or open <b>My Orders &amp; Downloads</b> to stream lessons) at full speed.
      </div>`
    : '';

  const downloadsSectionHtml = bundles.length
    ? buildDigitalEmailSectionHtml(params.order, bundles, {
        heading: isAuto
          ? hasCourseBundle
            ? 'Direct Course Lessons & Backup Access'
            : 'Direct Download & Backup Access'
          : 'Your Requested Digital Files Copy',
        intro: attachedFiles.length
          ? `Your eligible files for order ${orderNumber} are attached directly to this email, and all ${hasCourseBundle ? 'course lessons & resources' : 'files'} remain available below anytime.`
          : `Use the verified download buttons below to access your purchased ${hasCourseBundle ? 'course lessons & files' : 'files'} for order ${orderNumber} anytime.`,
      })
    : '';

  const noFileBlocksHtml = noFiles.length
    ? `<div style="margin:16px 0;">
        ${noFiles
          .map((item) => {
            const typeLabel =
              item.digitalProductType === 'course'
                ? 'Online Course'
                : item.digitalProductType === 'ebook'
                  ? 'eBook / Guide'
                  : 'Digital Product / Service';
            return `<div style="margin-top:10px;padding:14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;">
              <div style="font-size:11px;font-weight:800;color:#0f766e;text-transform:uppercase;">${escapeHtml(typeLabel)}</div>
              <div style="font-size:15px;font-weight:800;color:#0f172a;margin-top:2px;">${escapeHtml(item.productName)}${item.option ? ` (${escapeHtml(item.option)})` : ''}</div>
              ${item.digitalDeliveryNote ? `<div style="margin-top:8px;padding:10px;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;color:#0f172a;"><b>Delivery instructions:</b><br/>${escapeHtml(item.digitalDeliveryNote)}</div>` : ''}
              ${item.description ? `<p style="margin:8px 0 0;font-size:12px;color:#475569;line-height:1.5;">${escapeHtml(item.description)}</p>` : ''}
            </div>`;
          })
          .join('')}
      </div>`
    : '';

  const leadParagraph = isAuto
    ? `<p style="margin-top:0;">Hello <b>${escapeHtml(customerName)}</b>,</p>
       <p>Your purchase on <b>Yakaji Digital Hub</b> is confirmed! As an automatic delivery copy for order <b>${escapeHtml(orderNumber)}</b>, we have sent your exact digital product${allProductNames.length > 1 ? 's' : ''} directly to <b>${escapeHtml(params.recipientEmail)}</b>.</p>`
    : `<p style="margin-top:0;">Hello <b>${escapeHtml(customerName)}</b>,</p>
       <p>As requested, here is an extra delivery copy of your digital product${allProductNames.length > 1 ? 's' : ''} for order <b>${escapeHtml(orderNumber)}</b>, sent to <b>${escapeHtml(params.recipientEmail)}</b>.</p>`;

  const bodyHtml = `${leadParagraph}
    ${attachedNoticeHtml}
    ${largeFileNoticeHtml}
    ${downloadsSectionHtml}
    ${noFileBlocksHtml}
    <p style="font-size:12px;color:#64748b;margin-top:16px;">You can also access all of your digital purchases anytime from <b>My Orders &amp; History</b> on Yakaji Digital Hub.</p>`;

  return {
    subject,
    badge: isAuto
      ? 'YAKAJI DIGITAL HUB · AUTOMATIC DIGITAL PRODUCT DELIVERY'
      : 'YAKAJI DIGITAL HUB · DIGITAL FILES COPY',
    title: `${productHeadline}`,
    subtitle: `Order ${orderNumber} · Sent directly to ${params.recipientEmail}`,
    bodyHtml,
  };
}

