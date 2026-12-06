export type DigitalProductType = 'physical' | 'ebook' | 'course' | 'digital_file';
export type DigitalAssetKind = 'ebook' | 'video' | 'audio' | 'document' | 'archive';

export interface DigitalAssetRecord {
  id: string;
  title: string;
  fileName: string;
  contentType: string;
  kind: DigitalAssetKind;
  sizeBytes: number;
  storagePath: string;
  durationOrPages?: string;
  uploadedAt: string;
}

export interface PublicDigitalAssetMeta {
  id: string;
  title: string;
  fileName: string;
  kind: DigitalAssetKind;
  sizeBytes: number;
  durationOrPages?: string;
}

export interface OrderDigitalAssetLink extends PublicDigitalAssetMeta {
  downloadUrl: string;
  previewUrl?: string;
  canPreviewInline: boolean;
}

export interface OrderDigitalProductBundle {
  productId: string;
  productName: string;
  digitalProductType: DigitalProductType;
  digitalDeliveryNote?: string;
  assets: OrderDigitalAssetLink[];
}

export const DIGITAL_UPLOAD_ACCEPT =
  '.pdf,.epub,.mobi,.azw3,.docx,.doc,.pptx,.xlsx,.txt,.md,.csv,.mp4,.webm,.mov,.m4v,.mp3,.wav,.m4a,.aac,.ogg,.zip';

const BLOCKED_EXTENSIONS = new Set([
  'html',
  'htm',
  'svg',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'php',
  'py',
  'rb',
  'pl',
  'sh',
  'bash',
  'bat',
  'cmd',
  'ps1',
  'exe',
  'msi',
  'dll',
  'apk',
  'jar',
]);

const EBOOK_EXTENSIONS: Record<string, { mime: string; label: string; kind: DigitalAssetKind }> = {
  pdf: { mime: 'application/pdf', label: 'PDF eBook / Guide', kind: 'ebook' },
  epub: { mime: 'application/epub+zip', label: 'EPUB eBook', kind: 'ebook' },
  mobi: { mime: 'application/x-mobipocket-ebook', label: 'MOBI eBook', kind: 'ebook' },
  azw3: { mime: 'application/vnd.amazon.ebook', label: 'Kindle AZW3 eBook', kind: 'ebook' },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    label: 'Word Document',
    kind: 'document',
  },
  doc: { mime: 'application/msword', label: 'Word Document', kind: 'document' },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    label: 'Presentation Slides',
    kind: 'document',
  },
  xlsx: {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    label: 'Spreadsheet',
    kind: 'document',
  },
  txt: { mime: 'text/plain', label: 'Text Guide', kind: 'document' },
  md: { mime: 'text/markdown', label: 'Markdown Guide', kind: 'document' },
  csv: { mime: 'text/csv', label: 'CSV Data File', kind: 'document' },
};

const VIDEO_EXTENSIONS: Record<string, { mime: string; label: string }> = {
  mp4: { mime: 'video/mp4', label: 'MP4 Video Lesson' },
  webm: { mime: 'video/webm', label: 'WebM Video Lesson' },
  mov: { mime: 'video/quicktime', label: 'MOV Video Lesson' },
  m4v: { mime: 'video/x-m4v', label: 'M4V Video Lesson' },
};

const AUDIO_EXTENSIONS: Record<string, { mime: string; label: string }> = {
  mp3: { mime: 'audio/mpeg', label: 'MP3 Audio Lesson' },
  wav: { mime: 'audio/wav', label: 'WAV Audio Lesson' },
  m4a: { mime: 'audio/mp4', label: 'M4A Audio Lesson' },
  aac: { mime: 'audio/aac', label: 'AAC Audio Lesson' },
  ogg: { mime: 'audio/ogg', label: 'OGG Audio Lesson' },
};

const ARCHIVE_EXTENSIONS: Record<string, { mime: string; label: string }> = {
  zip: { mime: 'application/zip', label: 'ZIP Resource Pack' },
};

export const DIGITAL_MAX_VIDEO_BYTES = 35 * 1024 * 1024;
export const DIGITAL_MAX_AUDIO_BYTES = 30 * 1024 * 1024;
export const DIGITAL_MAX_DOCUMENT_BYTES = 35 * 1024 * 1024;
export const MAX_DIGITAL_ASSETS_PER_PRODUCT = 20;

export function getFileExtension(fileName: string): string {
  const clean = String(fileName || '').trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  if (idx < 0 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1).replace(/[^a-z0-9]/g, '');
}

export function classifyDigitalAsset(
  fileName: string,
  contentType: string,
  sizeBytes = 0
): {
  allowed: boolean;
  kind: DigitalAssetKind;
  normalizedMime: string;
  maxBytes: number;
  label: string;
  reason?: string;
} {
  const ext = getFileExtension(fileName);
  const mime = String(contentType || '').trim().toLowerCase().split(';')[0];

  if (
    BLOCKED_EXTENSIONS.has(ext) ||
    mime === 'text/html' ||
    mime === 'image/svg+xml' ||
    mime === 'application/javascript' ||
    mime === 'text/javascript'
  ) {
    return {
      allowed: false,
      kind: 'document',
      normalizedMime: mime || 'application/octet-stream',
      maxBytes: DIGITAL_MAX_DOCUMENT_BYTES,
      label: 'Unsupported file',
      reason: 'Executable scripts and raw web HTML/SVG files cannot be attached. Bundle code templates inside a .zip archive instead.',
    };
  }

  if (ext in VIDEO_EXTENSIONS || mime.startsWith('video/')) {
    const info = VIDEO_EXTENSIONS[ext] || {
      mime: mime.startsWith('video/') ? mime : 'video/mp4',
      label: 'Video Lesson',
    };
    if (sizeBytes > DIGITAL_MAX_VIDEO_BYTES) {
      return {
        allowed: false,
        kind: 'video',
        normalizedMime: info.mime,
        maxBytes: DIGITAL_MAX_VIDEO_BYTES,
        label: info.label,
        reason: 'Course video files must be 35MB or smaller per file.',
      };
    }
    return {
      allowed: true,
      kind: 'video',
      normalizedMime: info.mime,
      maxBytes: DIGITAL_MAX_VIDEO_BYTES,
      label: info.label,
    };
  }

  if (ext in AUDIO_EXTENSIONS || mime.startsWith('audio/')) {
    const info = AUDIO_EXTENSIONS[ext] || {
      mime: mime.startsWith('audio/') ? mime : 'audio/mpeg',
      label: 'Audio Lesson',
    };
    if (sizeBytes > DIGITAL_MAX_AUDIO_BYTES) {
      return {
        allowed: false,
        kind: 'audio',
        normalizedMime: info.mime,
        maxBytes: DIGITAL_MAX_AUDIO_BYTES,
        label: info.label,
        reason: 'Course audio files must be 30MB or smaller per file.',
      };
    }
    return {
      allowed: true,
      kind: 'audio',
      normalizedMime: info.mime,
      maxBytes: DIGITAL_MAX_AUDIO_BYTES,
      label: info.label,
    };
  }

  if (ext in ARCHIVE_EXTENSIONS || mime === 'application/zip' || mime === 'application/x-zip-compressed') {
    if (sizeBytes > DIGITAL_MAX_DOCUMENT_BYTES) {
      return {
        allowed: false,
        kind: 'archive',
        normalizedMime: 'application/zip',
        maxBytes: DIGITAL_MAX_DOCUMENT_BYTES,
        label: 'ZIP Resource Pack',
        reason: 'ZIP packages must be 35MB or smaller.',
      };
    }
    return {
      allowed: true,
      kind: 'archive',
      normalizedMime: 'application/zip',
      maxBytes: DIGITAL_MAX_DOCUMENT_BYTES,
      label: 'ZIP Resource Pack',
    };
  }

  if (ext in EBOOK_EXTENSIONS || mime === 'application/pdf' || mime === 'application/epub+zip') {
    const info = EBOOK_EXTENSIONS[ext] || {
      mime: mime === 'application/epub+zip' ? 'application/epub+zip' : 'application/pdf',
      label: mime === 'application/epub+zip' ? 'EPUB eBook' : 'PDF Document',
      kind: 'ebook' as DigitalAssetKind,
    };
    if (sizeBytes > DIGITAL_MAX_DOCUMENT_BYTES) {
      return {
        allowed: false,
        kind: info.kind,
        normalizedMime: info.mime,
        maxBytes: DIGITAL_MAX_DOCUMENT_BYTES,
        label: info.label,
        reason: 'eBook and document files must be 35MB or smaller.',
      };
    }
    return {
      allowed: true,
      kind: info.kind,
      normalizedMime: info.mime,
      maxBytes: DIGITAL_MAX_DOCUMENT_BYTES,
      label: info.label,
    };
  }

  return {
    allowed: false,
    kind: 'document',
    normalizedMime: mime || 'application/octet-stream',
    maxBytes: DIGITAL_MAX_DOCUMENT_BYTES,
    label: 'Unsupported file',
    reason: 'Supported digital deliverables: PDF, EPUB, MOBI, DOCX, PPTX, XLSX, TXT, MP4, WebM, MOV, MP3, WAV, M4A, AAC, OGG, or ZIP.',
  };
}

export function isDigitalCategory(category: string): boolean {
  const c = String(category || '').trim().toLowerCase();
  return c === 'digital products' || c === 'digital courses' || c === 'digital services';
}

export function getDefaultDigitalProductType(category: string): DigitalProductType {
  const c = String(category || '').trim().toLowerCase();
  if (c === 'digital courses') return 'course';
  if (c === 'digital products') return 'ebook';
  return 'physical';
}

export function resolveDigitalProductType(input: {
  category?: string;
  digitalProductType?: string;
  digitalAssets?: unknown[];
}): DigitalProductType {
  const explicit = String(input.digitalProductType || '').trim().toLowerCase();
  if (explicit === 'ebook' || explicit === 'course' || explicit === 'digital_file' || explicit === 'physical') {
    if (explicit === 'physical' && Array.isArray(input.digitalAssets) && input.digitalAssets.length > 0) {
      const hasMedia = input.digitalAssets.some(
        (a) => a && typeof a === 'object' && ((a as { kind?: string }).kind === 'video' || (a as { kind?: string }).kind === 'audio')
      );
      return hasMedia ? 'course' : 'digital_file';
    }
    return explicit;
  }
  if (Array.isArray(input.digitalAssets) && input.digitalAssets.length > 0) {
    const hasVideoOrAudio = input.digitalAssets.some(
      (a) => a && typeof a === 'object' && ((a as { kind?: string }).kind === 'video' || (a as { kind?: string }).kind === 'audio')
    );
    if (hasVideoOrAudio) return 'course';
    const hasEbook = input.digitalAssets.some(
      (a) => a && typeof a === 'object' && (a as { kind?: string }).kind === 'ebook'
    );
    return hasEbook ? 'ebook' : 'digital_file';
  }
  return getDefaultDigitalProductType(String(input.category || ''));
}

export function sanitizeDigitalAssetsInput(raw: unknown): DigitalAssetRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: DigitalAssetRecord[] = [];
  const seenIds = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const id = String(item.id || '').trim().slice(0, 80);
    const storagePath = String(item.storagePath || '').trim();
    const fileName = String(item.fileName || '').trim().slice(0, 180);
    if (!id || !storagePath || !fileName) continue;
    if (!storagePath.startsWith('digital-assets/') || storagePath.includes('..') || storagePath.includes('://')) {
      continue;
    }
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const classified = classifyDigitalAsset(fileName, String(item.contentType || ''), Number(item.sizeBytes || 0));
    const kindRaw = String(item.kind || classified.kind);
    const kind: DigitalAssetKind =
      kindRaw === 'ebook' || kindRaw === 'video' || kindRaw === 'audio' || kindRaw === 'document' || kindRaw === 'archive'
        ? kindRaw
        : classified.kind;

    const title = String(item.title || fileName.replace(/\.[^.]+$/, '')).trim().slice(0, 140) || fileName;
    const sizeBytes = Math.max(0, Math.floor(Number(item.sizeBytes || 0)));
    const durationOrPages = String(item.durationOrPages || '').trim().slice(0, 60);
    const uploadedAt = String(item.uploadedAt || new Date().toISOString());

    out.push({
      id,
      title,
      fileName,
      contentType: classified.normalizedMime || String(item.contentType || 'application/octet-stream'),
      kind,
      sizeBytes,
      storagePath,
      ...(durationOrPages ? { durationOrPages } : {}),
      uploadedAt,
    });
    if (out.length >= MAX_DIGITAL_ASSETS_PER_PRODUCT) break;
  }
  return out;
}

export function sanitizeDigitalAssetsForPublic(raw: unknown): PublicDigitalAssetMeta[] {
  return sanitizeDigitalAssetsInput(raw).map((asset) => ({
    id: asset.id,
    title: asset.title,
    fileName: asset.fileName,
    kind: asset.kind,
    sizeBytes: asset.sizeBytes,
    ...(asset.durationOrPages ? { durationOrPages: asset.durationOrPages } : {}),
  }));
}

export function formatDigitalFileSize(bytes: number): string {
  const n = Number(bytes || 0);
  if (!Number.isFinite(n) || n <= 0) return 'Digital file';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function getDigitalKindLabel(kind: DigitalAssetKind): string {
  switch (kind) {
    case 'ebook':
      return 'eBook';
    case 'video':
      return 'Video';
    case 'audio':
      return 'Audio';
    case 'archive':
      return 'ZIP Kit';
    default:
      return 'PDF / File';
  }
}

export function getDigitalProductSummaryLine(productType: DigitalProductType, assetsCount: number): string {
  if (productType === 'ebook') {
    return assetsCount > 1
      ? `eBook · ${assetsCount} downloadable files`
      : 'eBook · Instant download';
  }
  if (productType === 'course') {
    return assetsCount > 0
      ? `Course · ${assetsCount} lesson${assetsCount === 1 ? '' : 's'} & resource${assetsCount === 1 ? '' : 's'}`
      : 'Course · Instant digital access';
  }
  if (productType === 'digital_file') {
    return assetsCount > 0
      ? `Digital Download · ${assetsCount} file${assetsCount === 1 ? '' : 's'}`
      : 'Digital · Instant delivery';
  }
  return '';
}

export function canPreviewDigitalAssetInline(kind: DigitalAssetKind, fileName: string, contentType = ''): boolean {
  const ext = getFileExtension(fileName);
  const mime = String(contentType || '').toLowerCase();
  if (kind === 'video' || kind === 'audio') return true;
  if (ext === 'pdf' || mime === 'application/pdf') return true;
  return false;
}

export function sanitizeDownloadFilename(name: string): string {
  const base = String(name || 'digital-file')
    .replace(/\.\./g, '_')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .trim();
  return base || 'digital-file';
}

export function isValidRecipientEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}
