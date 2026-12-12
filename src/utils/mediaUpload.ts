export type ProductMediaKind = 'image' | 'video';

export const MAX_PRODUCT_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_PRODUCT_VIDEO_BYTES = 35 * 1024 * 1024;

// Base64 expands bytes by ~4/3; leave modest padding headroom.
export const MAX_IMAGE_BASE64_LENGTH = Math.ceil(MAX_PRODUCT_IMAGE_BYTES * 1.38);
export const MAX_VIDEO_BASE64_LENGTH = Math.ceil(MAX_PRODUCT_VIDEO_BYTES * 1.38);

// Pure MIME wildcards ensure Android Chrome & iOS Safari open the native
// Photos / Media Gallery picker directly instead of falling back to a generic file browser.
export const PRODUCT_MEDIA_IMAGE_ONLY_ACCEPT = 'image/*';

export const PRODUCT_MEDIA_VIDEO_ONLY_ACCEPT = 'video/*';

export const PRODUCT_MEDIA_ALL_ACCEPT = 'image/*,video/*';

export function mergeSelectedMediaFiles(existing: File[], incoming: File[]): File[] {
  if (!incoming.length) return existing;
  const seen = new Set(
    existing.map((f) => `${f.name}::${f.size}::${f.lastModified}`)
  );
  const merged = [...existing];
  for (const file of incoming) {
    const key = `${file.name}::${file.size}::${file.lastModified}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(file);
    }
  }
  return merged;
}

export function formatMediaBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const IMAGE_EXTENSION_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  jfif: 'image/jpeg',
  pjpeg: 'image/jpeg',
  pjp: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
  avif: 'image/avif',
  bmp: 'image/bmp',
  dib: 'image/bmp',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  svg: 'image/svg+xml',
  ico: 'image/x-icon',
  cur: 'image/x-icon',
  dng: 'image/x-adobe-dng',
  raw: 'image/x-raw',
  cr2: 'image/x-canon-cr2',
  nef: 'image/x-nikon-nef',
  arw: 'image/x-sony-arw',
  orf: 'image/x-olympus-orf',
  rw2: 'image/x-panasonic-rw2',
};

const VIDEO_EXTENSION_TO_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
  qt: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  '3gp': 'video/3gpp',
  '3g2': 'video/3gpp2',
  wmv: 'video/x-ms-wmv',
  flv: 'video/x-flv',
  mpeg: 'video/mpeg',
  mpg: 'video/mpeg',
  ogv: 'video/ogg',
  ts: 'video/mp2t',
  m2ts: 'video/mp2t',
};

const GENERIC_BINARY_MIMES = new Set([
  '',
  'application/octet-stream',
  'binary/octet-stream',
  'application/unknown',
  'unknown/unknown',
]);

export function normalizeBaseMime(rawMime: unknown): string {
  return String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
}

export function stripBase64DataPrefix(rawBase64: unknown): string {
  const str = String(rawBase64 || '').trim();
  const commaIdx = str.indexOf(',');
  if (str.startsWith('data:') && commaIdx !== -1) {
    return str.slice(commaIdx + 1).replace(/\s+/g, '');
  }
  return str.replace(/\s+/g, '');
}

export function extractFileExtension(fileName: unknown): string {
  const clean = String(fileName || '').trim().split(/[?#]/)[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot + 1).toLowerCase();
}

function decodeBase64Prefix(rawBase64: string, maxBytes = 96): Uint8Array {
  const clean = stripBase64DataPrefix(rawBase64);
  if (!clean) return new Uint8Array(0);
  // 4 base64 chars represent 3 bytes; slice aligned chunk
  const neededChars = Math.ceil((maxBytes * 4) / 3);
  const alignedLength = Math.min(clean.length, Math.ceil(neededChars / 4) * 4);
  const chunk = clean.slice(0, alignedLength);
  try {
    if (typeof atob === 'function') {
      const binary = atob(chunk);
      const out = new Uint8Array(Math.min(binary.length, maxBytes));
      for (let i = 0; i < out.length; i++) {
        out[i] = binary.charCodeAt(i);
      }
      return out;
    }
    const buf = Buffer.from(chunk, 'base64');
    return new Uint8Array(buf.subarray(0, maxBytes));
  } catch {
    return new Uint8Array(0);
  }
}

function asciiAt(bytes: Uint8Array, offset: number, length: number): string {
  if (bytes.length < offset + length) return '';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(bytes[offset + i]);
  }
  return out;
}

export function detectMediaMimeFromBytes(bytes: Uint8Array): string | null {
  if (!bytes || bytes.length < 2) return null;

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  // GIF87a / GIF89a
  if (bytes.length >= 6 && (asciiAt(bytes, 0, 6) === 'GIF87a' || asciiAt(bytes, 0, 6) === 'GIF89a')) {
    return 'image/gif';
  }
  // RIFF container: WebP or AVI
  if (bytes.length >= 12 && asciiAt(bytes, 0, 4) === 'RIFF') {
    const fourcc = asciiAt(bytes, 8, 4);
    if (fourcc === 'WEBP') return 'image/webp';
    if (fourcc === 'AVI ') return 'video/x-msvideo';
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return 'image/bmp';
  }
  // TIFF: II*\0 or MM\0*
  if (
    bytes.length >= 4 &&
    ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))
  ) {
    return 'image/tiff';
  }
  // ICO: 00 00 01 00
  if (bytes.length >= 4 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) {
    return 'image/x-icon';
  }
  // ISO BMFF (`ftyp` box): AVIF, HEIC/HEIF, QuickTime MOV, 3GP, MP4/M4V
  if (bytes.length >= 12 && asciiAt(bytes, 4, 4) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 4).toLowerCase();
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    if (brand === 'heic' || brand === 'heix' || brand === 'hevc' || brand === 'hevx' || brand === 'mif1' || brand === 'msf1') {
      return 'image/heic';
    }
    if (brand === 'qt  ') return 'video/quicktime';
    if (brand.startsWith('3gp') || brand.startsWith('3g2')) return 'video/3gpp';
    return 'video/mp4';
  }
  // EBML (WebM / MKV)
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    const headerSlice = asciiAt(bytes, 0, Math.min(bytes.length, 64)).toLowerCase();
    if (headerSlice.includes('matroska')) return 'video/x-matroska';
    return 'video/webm';
  }
  // FLV
  if (bytes.length >= 4 && asciiAt(bytes, 0, 3) === 'FLV') {
    return 'video/x-flv';
  }
  // SVG text check
  const textPrefix = asciiAt(bytes, 0, Math.min(bytes.length, 96)).trimStart().toLowerCase();
  if (textPrefix.startsWith('<svg') || (textPrefix.startsWith('<?xml') && textPrefix.includes('<svg'))) {
    return 'image/svg+xml';
  }

  return null;
}

export function detectMediaMimeFromBase64(rawBase64: unknown): string | null {
  const bytes = decodeBase64Prefix(String(rawBase64 || ''), 96);
  return detectMediaMimeFromBytes(bytes);
}

export interface ProductMediaClassification {
  kind: ProductMediaKind;
  resolvedMime: string;
}

export function classifyProductMediaFile(input: {
  fileName?: unknown;
  contentType?: unknown;
  firstBytes?: Uint8Array;
  base64?: unknown;
}): ProductMediaClassification | null {
  const declaredMime = normalizeBaseMime(input.contentType);
  const ext = extractFileExtension(input.fileName);

  const sniffedMime = input.firstBytes
    ? detectMediaMimeFromBytes(input.firstBytes)
    : input.base64
      ? detectMediaMimeFromBase64(input.base64)
      : null;

  if (sniffedMime) {
    if (sniffedMime.startsWith('image/')) {
      return { kind: 'image', resolvedMime: sniffedMime };
    }
    if (sniffedMime.startsWith('video/')) {
      return { kind: 'video', resolvedMime: sniffedMime };
    }
  }

  if (declaredMime && !GENERIC_BINARY_MIMES.has(declaredMime)) {
    if (declaredMime.startsWith('image/')) {
      return { kind: 'image', resolvedMime: declaredMime };
    }
    if (declaredMime.startsWith('video/')) {
      return { kind: 'video', resolvedMime: declaredMime };
    }
  }

  if (ext && IMAGE_EXTENSION_TO_MIME[ext]) {
    return { kind: 'image', resolvedMime: IMAGE_EXTENSION_TO_MIME[ext] };
  }
  if (ext && VIDEO_EXTENSION_TO_MIME[ext]) {
    return { kind: 'video', resolvedMime: VIDEO_EXTENSION_TO_MIME[ext] };
  }

  return null;
}
