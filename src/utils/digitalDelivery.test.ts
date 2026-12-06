import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canPreviewDigitalAssetInline,
  classifyDigitalAsset,
  formatDigitalFileSize,
  getDigitalProductSummaryLine,
  isValidRecipientEmail,
  resolveDigitalProductType,
  sanitizeDigitalAssetsForPublic,
  sanitizeDigitalAssetsInput,
  sanitizeDownloadFilename,
} from './digitalDelivery';

test('classifyDigitalAsset supports ebooks, course videos, audio, documents, and zip archives while blocking unsafe scripts', () => {
  const pdf = classifyDigitalAsset('Startup-Playbook.pdf', 'application/pdf', 2_400_000);
  assert.equal(pdf.allowed, true);
  assert.equal(pdf.kind, 'ebook');

  const epub = classifyDigitalAsset('Novel.epub', 'application/epub+zip', 1_100_000);
  assert.equal(epub.allowed, true);
  assert.equal(epub.kind, 'ebook');

  const mp4 = classifyDigitalAsset('Lesson-01.mp4', 'video/mp4', 18_000_000);
  assert.equal(mp4.allowed, true);
  assert.equal(mp4.kind, 'video');

  const mp3 = classifyDigitalAsset('Podcast-Module.mp3', 'audio/mpeg', 8_000_000);
  assert.equal(mp3.allowed, true);
  assert.equal(mp3.kind, 'audio');

  const zip = classifyDigitalAsset('Templates.zip', 'application/zip', 4_500_000);
  assert.equal(zip.allowed, true);
  assert.equal(zip.kind, 'archive');

  const oversizedVideo = classifyDigitalAsset('Huge.mp4', 'video/mp4', 42 * 1024 * 1024);
  assert.equal(oversizedVideo.allowed, false);

  const html = classifyDigitalAsset('payload.html', 'text/html', 1200);
  assert.equal(html.allowed, false);

  const svg = classifyDigitalAsset('icon.svg', 'image/svg+xml', 900);
  assert.equal(svg.allowed, false);

  const exe = classifyDigitalAsset('installer.exe', 'application/octet-stream', 5000);
  assert.equal(exe.allowed, false);
});

test('sanitizeDigitalAssetsInput validates digital-assets/ storage paths and sanitizeDigitalAssetsForPublic strips private storagePath', () => {
  const validAsset = {
    id: 'asset-1',
    title: 'Chapter 1-10 eBook',
    fileName: 'guide.pdf',
    contentType: 'application/pdf',
    kind: 'ebook',
    sizeBytes: 1500000,
    storagePath: 'digital-assets/vendor-1/asset-1-guide.pdf',
    durationOrPages: '96 pages',
    uploadedAt: '2026-12-04T10:00:00.000Z',
  };
  const unsafePath = {
    ...validAsset,
    id: 'asset-2',
    storagePath: '../vendor-kyc/secret.pdf',
  };
  const externalUrl = {
    ...validAsset,
    id: 'asset-3',
    storagePath: 'https://evil.example/file.pdf',
  };

  const sanitized = sanitizeDigitalAssetsInput([validAsset, unsafePath, externalUrl]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].storagePath, 'digital-assets/vendor-1/asset-1-guide.pdf');

  const publicMeta = sanitizeDigitalAssetsForPublic(sanitized);
  assert.equal(publicMeta.length, 1);
  assert.equal(publicMeta[0].title, 'Chapter 1-10 eBook');
  assert.equal(publicMeta[0].durationOrPages, '96 pages');
  assert.equal('storagePath' in publicMeta[0], false);
});

test('resolveDigitalProductType infers course, ebook, digital_file, and physical accurately', () => {
  assert.equal(
    resolveDigitalProductType({
      category: 'Digital Courses',
      digitalProductType: 'physical',
      digitalAssets: [{ kind: 'video' }],
    }),
    'course'
  );
  assert.equal(
    resolveDigitalProductType({
      category: 'Digital Products',
      digitalAssets: [{ kind: 'ebook' }],
    }),
    'ebook'
  );
  assert.equal(
    resolveDigitalProductType({
      category: 'Fashion',
    }),
    'physical'
  );
});

test('formatting, inline preview capability, filename sanitization, and email checks work as expected', () => {
  assert.equal(formatDigitalFileSize(512), '512 B');
  assert.equal(formatDigitalFileSize(20480), '20 KB');
  assert.equal(formatDigitalFileSize(3 * 1024 * 1024), '3.0 MB');
  assert.equal(getDigitalProductSummaryLine('course', 3), 'Course · 3 lessons & resources');
  assert.equal(getDigitalProductSummaryLine('ebook', 1), 'eBook · Instant download');
  assert.equal(canPreviewDigitalAssetInline('ebook', 'guide.pdf', 'application/pdf'), true);
  assert.equal(canPreviewDigitalAssetInline('ebook', 'novel.epub', 'application/epub+zip'), false);
  assert.equal(canPreviewDigitalAssetInline('video', 'lesson.mp4'), true);
  assert.equal(canPreviewDigitalAssetInline('archive', 'pack.zip'), false);
  assert.equal(sanitizeDownloadFilename('../../bad"name?.pdf'), '____bad_name_.pdf');
  assert.equal(isValidRecipientEmail('buyer@example.com'), true);
  assert.equal(isValidRecipientEmail('not-an-email'), false);
});
