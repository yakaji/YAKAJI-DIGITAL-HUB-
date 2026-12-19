export type NotificationDestination =
  | 'support'
  | 'chat'
  | 'orders'
  | 'wallet'
  | 'vendor'
  | 'affiliate'
  | 'admin'
  | 'admin-history'
  | 'shop'
  | 'product'
  | 'announcements'
  | 'profile'
  | 'home';

export type VendorTargetTab =
  | ''
  | 'overview'
  | 'products'
  | 'boosts'
  | 'orders'
  | 'coupons'
  | 'payouts'
  | 'announcements'
  | 'shop'
  | 'verification';

export interface NotificationTargetInput {
  id?: string;
  kind?: string;
  link?: string;
  title?: string;
  message?: string;
  orderId?: string;
  conversationId?: string;
  shopId?: string;
  vendorId?: string;
  productId?: string;
  section?: string;
  tab?: string;
  announcementId?: string;
}

export interface ParsedNotificationTarget {
  destination: NotificationDestination;
  orderId: string;
  conversationId: string;
  shopId: string;
  productId: string;
  section: string;
  tab: VendorTargetTab;
  announcementId: string;
}

const VENDOR_TABS = new Set<string>([
  'overview',
  'products',
  'boosts',
  'orders',
  'coupons',
  'payouts',
  'announcements',
  'shop',
  'verification',
]);

function normalizeVendorTab(raw: string): VendorTargetTab {
  const clean = raw.trim().toLowerCase();
  return VENDOR_TABS.has(clean) ? (clean as VendorTargetTab) : '';
}

export function parseNotificationTarget(input: NotificationTargetInput | null | undefined): ParsedNotificationTarget {
  const n = input || {};
  const link = String(n.link || '').trim();
  const kind = String(n.kind || '').trim().toLowerCase();

  let pathname = '/';
  let params = new URLSearchParams();
  if (link) {
    try {
      const parsed = new URL(link, 'https://yakaji.local');
      pathname = parsed.pathname.replace(/\/+$/, '') || '/';
      params = parsed.searchParams;
    } catch {
      pathname = '/';
      params = new URLSearchParams();
    }
  }

  const view = String(params.get('view') || '').trim().toLowerCase();
  const conversationId = String(params.get('conversationId') || n.conversationId || '').trim();
  const orderId = String(params.get('orderId') || n.orderId || '').trim();
  const shopParam = String(params.get('shopId') || n.shopId || n.vendorId || '').trim();
  const shopPathMatch = pathname.match(/^\/shop\/([^/]+)$/);
  const shopId = shopParam || (shopPathMatch ? decodeURIComponent(shopPathMatch[1]) : '');
  const productId = String(params.get('productId') || params.get('product') || n.productId || '').trim();
  const section = String(params.get('section') || n.section || '').trim();
  const tab = normalizeVendorTab(String(params.get('tab') || n.tab || ''));
  const announcementId = String(params.get('announcementId') || n.announcementId || '').trim();

  const base: Omit<ParsedNotificationTarget, 'destination'> = {
    orderId,
    conversationId,
    shopId,
    productId,
    section,
    tab,
    announcementId,
  };

  if (pathname === '/admin/order-history' || view === 'admin-history') {
    return { ...base, destination: 'admin-history' };
  }
  if (pathname === '/admin' || view === 'admin') {
    return {
      ...base,
      destination: 'admin',
      section: section || (orderId ? 'admin-orders' : ''),
    };
  }
  if (view === 'support' || kind === 'support') {
    return { ...base, destination: 'support' };
  }
  if (view === 'chat' || kind === 'chat' || (conversationId && view !== 'support')) {
    return { ...base, destination: 'chat' };
  }
  if (view === 'wallet' || kind === 'wallet' || kind === 'topup' || kind === 'withdrawal') {
    return { ...base, destination: 'wallet' };
  }
  if (view === 'affiliate' || kind === 'affiliate') {
    return { ...base, destination: 'affiliate' };
  }
  if (view === 'vendor' || kind === 'vendor' || kind === 'vendor_verification') {
    return {
      ...base,
      destination: 'vendor',
      tab: tab || (kind === 'vendor_verification' ? 'verification' : 'overview'),
    };
  }
  if (view === 'orders' || (kind === 'order' && !section) || (orderId && view !== 'admin' && !section)) {
    return { ...base, destination: 'orders' };
  }
  if (view === 'shop' || Boolean(shopPathMatch) || (kind === 'shop' && Boolean(shopId))) {
    return { ...base, destination: 'shop' };
  }
  if (view === 'product' || Boolean(productId)) {
    return { ...base, destination: 'product' };
  }
  if (kind === 'product') {
    return { ...base, destination: 'vendor', tab: tab || 'products' };
  }
  if (kind === 'shop') {
    return { ...base, destination: 'vendor', tab: tab || 'shop' };
  }
  if (view === 'profile' || kind === 'profile' || kind === 'security') {
    return { ...base, destination: 'profile' };
  }
  if (view === 'announcements' || kind === 'announcement') {
    return { ...base, destination: 'announcements' };
  }
  if (section.startsWith('admin-')) {
    return { ...base, destination: 'admin' };
  }
  return { ...base, destination: 'home' };
}

export type ChatAttachmentKind = 'image' | 'video' | 'audio';

export interface ChatAttachment {
  path: string;
  url?: string;
  kind: ChatAttachmentKind;
  mimeType: string;
  fileName: string;
  sizeBytes?: number;
  durationSec?: number;
}

export const CHAT_MEDIA_LIMITS: Record<ChatAttachmentKind, { maxBytes: number; label: string }> = {
  image: { maxBytes: 8 * 1024 * 1024, label: '8 MB' },
  audio: { maxBytes: 12 * 1024 * 1024, label: '12 MB' },
  video: { maxBytes: 25 * 1024 * 1024, label: '25 MB' },
};

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/3gpp',
  'video/x-m4v',
]);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/aac',
  'audio/x-m4a',
  'audio/m4a',
]);

export function baseMimeType(rawMime: unknown): string {
  return String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
}

export function classifyChatMediaMime(rawMime: unknown): ChatAttachmentKind | null {
  const mime = baseMimeType(rawMime);
  if (ALLOWED_IMAGE_MIMES.has(mime)) return 'image';
  if (ALLOWED_VIDEO_MIMES.has(mime)) return 'video';
  if (ALLOWED_AUDIO_MIMES.has(mime)) return 'audio';
  return null;
}

export function sanitizeMediaFileName(rawName: unknown, fallback = 'attachment'): string {
  const cleaned = String(rawName || fallback)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+/, '')
    .slice(0, 80);
  return cleaned || fallback;
}

export function validateChatMediaUpload(input: {
  fileName?: unknown;
  contentType?: unknown;
  base64?: unknown;
  durationSec?: unknown;
}):
  | {
      ok: true;
      kind: ChatAttachmentKind;
      mimeType: string;
      cleanBase64: string;
      fileName: string;
      sizeBytes: number;
      durationSec?: number;
    }
  | { ok: false; error: string } {
  const mimeType = baseMimeType(input.contentType);
  const kind = classifyChatMediaMime(mimeType);
  if (!kind) {
    return {
      ok: false,
      error: 'Unsupported file type. Attach a PNG/JPG/WebP/GIF photo, MP4/WebM/MOV video, or voice/audio recording.',
    };
  }

  let cleanBase64 = String(input.base64 || '').trim();
  const dataUrlPrefix = cleanBase64.match(/^data:[^;]+;base64,(.+)$/s);
  if (dataUrlPrefix) {
    cleanBase64 = dataUrlPrefix[1].trim();
  }
  if (!cleanBase64) {
    return { ok: false, error: 'Selected media file is empty.' };
  }

  const padding = cleanBase64.endsWith('==') ? 2 : cleanBase64.endsWith('=') ? 1 : 0;
  const sizeBytes = Math.max(0, Math.floor((cleanBase64.length * 3) / 4) - padding);
  const limit = CHAT_MEDIA_LIMITS[kind];
  if (sizeBytes <= 0) {
    return { ok: false, error: 'Selected media file is empty.' };
  }
  if (sizeBytes > limit.maxBytes) {
    const typeLabel = kind === 'image' ? 'Photos' : kind === 'video' ? 'Videos' : 'Voice notes';
    return { ok: false, error: `${typeLabel} must be ${limit.label} or smaller.` };
  }

  const rawDuration = Number(input.durationSec);
  const durationSec =
    kind === 'audio' && Number.isFinite(rawDuration) && rawDuration > 0 && rawDuration <= 3600
      ? Math.round(rawDuration)
      : undefined;

  return {
    ok: true,
    kind,
    mimeType,
    cleanBase64,
    fileName: sanitizeMediaFileName(input.fileName, `${kind}-file`),
    sizeBytes,
    ...(durationSec !== undefined ? { durationSec } : {}),
  };
}

export function normalizeChatAttachments(raw: unknown): ChatAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatAttachment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const path = String(obj.path || '').trim();
    const mimeType = baseMimeType(obj.mimeType);
    const kind =
      (obj.kind === 'image' || obj.kind === 'video' || obj.kind === 'audio'
        ? obj.kind
        : classifyChatMediaMime(mimeType)) || null;
    if (!path || !kind || path.includes('..')) continue;
    const durationRaw = Number(obj.durationSec);
    const sizeRaw = Number(obj.sizeBytes);
    out.push({
      path,
      ...(typeof obj.url === 'string' && obj.url ? { url: obj.url } : {}),
      kind,
      mimeType: mimeType || (kind === 'image' ? 'image/jpeg' : kind === 'video' ? 'video/mp4' : 'audio/webm'),
      fileName: sanitizeMediaFileName(obj.fileName, kind),
      ...(Number.isFinite(sizeRaw) && sizeRaw > 0 ? { sizeBytes: Math.floor(sizeRaw) } : {}),
      ...(Number.isFinite(durationRaw) && durationRaw > 0 ? { durationSec: Math.round(durationRaw) } : {}),
    });
    if (out.length >= 4) break;
  }
  return out;
}

export function validateChatMessageInput(input: {
  message?: unknown;
  attachments?: unknown;
}): { ok: true; message: string; attachments: ChatAttachment[] } | { ok: false; error: string } {
  const message = String(input.message || '').trim();
  const attachments = normalizeChatAttachments(input.attachments);
  if (message.length > 2000) {
    return { ok: false, error: 'Write a message of up to 2,000 characters.' };
  }
  if (!message && attachments.length === 0) {
    return { ok: false, error: 'Write a message, attach a photo/video, or record a voice message.' };
  }
  return { ok: true, message, attachments };
}

export function buildChatConversationPreview(
  message: string,
  attachments: ReadonlyArray<Pick<ChatAttachment, 'kind'>>
): string {
  const clean = message.trim();
  if (clean) return clean.slice(0, 180);
  if (!attachments.length) return '';
  if (attachments.length === 1) {
    const kind = attachments[0].kind;
    if (kind === 'image') return '[Photo]';
    if (kind === 'video') return '[Video]';
    if (kind === 'audio') return '[Voice message]';
  }
  const hasAudio = attachments.some((a) => a.kind === 'audio');
  const hasVideo = attachments.some((a) => a.kind === 'video');
  const hasImage = attachments.some((a) => a.kind === 'image');
  const labels = [
    hasImage ? 'Photo' : '',
    hasVideo ? 'Video' : '',
    hasAudio ? 'Voice note' : '',
  ].filter(Boolean);
  return `[${labels.join(' & ') || 'Media'} · ${attachments.length}]`;
}

export function formatAudioDuration(seconds?: number): string {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
