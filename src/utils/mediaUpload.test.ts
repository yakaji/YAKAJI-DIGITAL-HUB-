import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyProductMediaFile,
  detectMediaMimeFromBase64,
  detectMediaMimeFromBytes,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_VIDEO_BYTES,
  PRODUCT_MEDIA_ALL_ACCEPT,
  PRODUCT_MEDIA_IMAGE_ONLY_ACCEPT,
} from './mediaUpload';

test('classifyProductMediaFile accepts any common and modern photo format', () => {
  const formats = [
    ['photo.png', 'image/png', 'image/png'],
    ['photo.jpg', 'image/jpeg', 'image/jpeg'],
    ['photo.jfif', '', 'image/jpeg'],
    ['photo.webp', 'image/webp', 'image/webp'],
    ['photo.heic', 'image/heic', 'image/heic'],
    ['photo.heif', '', 'image/heif'],
    ['photo.avif', '', 'image/avif'],
    ['photo.bmp', '', 'image/bmp'],
    ['photo.tiff', '', 'image/tiff'],
    ['logo.svg', 'image/svg+xml', 'image/svg+xml'],
    ['favicon.ico', '', 'image/x-icon'],
    ['camera.dng', 'application/octet-stream', 'image/x-adobe-dng'],
    ['mystery-mime', 'image/x-custom-camera', 'image/x-custom-camera'],
  ] as const;

  for (const [fileName, contentType, expectedMime] of formats) {
    const res = classifyProductMediaFile({ fileName, contentType });
    assert.ok(res, `Expected ${fileName} (${contentType}) to be accepted`);
    assert.equal(res.kind, 'image');
    assert.equal(res.resolvedMime, expectedMime);
  }
});

test('classifyProductMediaFile accepts common mobile and desktop video formats', () => {
  const formats = [
    ['clip.mp4', 'video/mp4', 'video/mp4'],
    ['clip.mov', '', 'video/quicktime'],
    ['clip.m4v', 'application/octet-stream', 'video/x-m4v'],
    ['clip.webm', 'video/webm', 'video/webm'],
    ['clip.mkv', '', 'video/x-matroska'],
    ['clip.3gp', '', 'video/3gpp'],
  ] as const;

  for (const [fileName, contentType, expectedMime] of formats) {
    const res = classifyProductMediaFile({ fileName, contentType });
    assert.ok(res, `Expected ${fileName} to be accepted as video`);
    assert.equal(res.kind, 'video');
    assert.equal(res.resolvedMime, expectedMime);
  }
});

test('detectMediaMimeFromBytes and base64 sniff extensionless mobile uploads accurately', () => {
  // JPEG bytes with no extension and empty MIME
  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const jpegB64 = Buffer.from(jpegBytes).toString('base64');
  assert.equal(detectMediaMimeFromBytes(jpegBytes), 'image/jpeg');
  assert.equal(detectMediaMimeFromBase64(jpegB64), 'image/jpeg');

  const classifiedJpeg = classifyProductMediaFile({
    fileName: 'IMG_20261210_194200',
    contentType: 'application/octet-stream',
    base64: jpegB64,
  });
  assert.deepEqual(classifiedJpeg, { kind: 'image', resolvedMime: 'image/jpeg' });

  // PNG bytes
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  assert.equal(detectMediaMimeFromBytes(pngBytes), 'image/png');

  // AVIF ftyp box
  const avifBytes = new Uint8Array([
    0x00, 0x00, 0x00, 0x18,
    0x66, 0x74, 0x79, 0x70, // ftyp
    0x61, 0x76, 0x69, 0x66, // avif
  ]);
  assert.equal(detectMediaMimeFromBytes(avifBytes), 'image/avif');

  // SVG XML
  const svgB64 = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', 'utf8').toString('base64');
  assert.equal(detectMediaMimeFromBase64(svgB64), 'image/svg+xml');
});

test('classifyProductMediaFile rejects non-media executables and documents', () => {
  assert.equal(classifyProductMediaFile({ fileName: 'invoice.pdf', contentType: 'application/pdf' }), null);
  assert.equal(classifyProductMediaFile({ fileName: 'script.js', contentType: 'text/javascript' }), null);
  assert.equal(classifyProductMediaFile({ fileName: 'payload.exe', contentType: 'application/octet-stream' }), null);
  assert.ok(MAX_PRODUCT_IMAGE_BYTES >= 15 * 1024 * 1024);
  assert.ok(MAX_PRODUCT_VIDEO_BYTES >= 35 * 1024 * 1024);
  assert.equal(PRODUCT_MEDIA_IMAGE_ONLY_ACCEPT, 'image/*');
  assert.equal(PRODUCT_MEDIA_ALL_ACCEPT, 'image/*,video/*');
});

test('mergeSelectedMediaFiles appends new files and deduplicates repeats', async () => {
  const { mergeSelectedMediaFiles, formatMediaBytesLabel } = await import('./mediaUpload');
  const f1 = { name: 'a.jpg', size: 1024, lastModified: 100 } as File;
  const f2 = { name: 'b.png', size: 2048, lastModified: 200 } as File;
  const f1Dup = { name: 'a.jpg', size: 1024, lastModified: 100 } as File;
  const v1 = { name: 'demo.mp4', size: 5 * 1024 * 1024, lastModified: 300 } as File;

  const first = mergeSelectedMediaFiles([], [f1, f2]);
  assert.equal(first.length, 2);

  const second = mergeSelectedMediaFiles(first, [f1Dup, v1]);
  assert.equal(second.length, 3);
  assert.equal(second[2].name, 'demo.mp4');
  assert.equal(formatMediaBytesLabel(1024), '1 KB');
  assert.equal(formatMediaBytesLabel(2.5 * 1024 * 1024), '2.5 MB');
});

