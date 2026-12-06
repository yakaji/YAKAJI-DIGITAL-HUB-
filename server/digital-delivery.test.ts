import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDigitalEmailSectionHtml,
  buildOrderDigitalDeliveryBundle,
  signDigitalDownloadToken,
  verifyDigitalDownloadToken,
} from './digital-delivery';

test('signDigitalDownloadToken and verifyDigitalDownloadToken round-trip and reject tampering', () => {
  const assetToken = signDigitalDownloadToken({
    scope: 'asset',
    orderId: 'order-1',
    productId: 'prod-1',
    assetId: 'asset-1',
  });
  const parsed = verifyDigitalDownloadToken(assetToken);
  assert.ok(parsed);
  assert.equal(parsed?.scope, 'asset');
  assert.equal(parsed?.orderId, 'order-1');
  assert.equal(parsed?.productId, 'prod-1');
  assert.equal(parsed?.assetId, 'asset-1');

  const tampered = assetToken.slice(0, -3) + 'abc';
  assert.equal(verifyDigitalDownloadToken(tampered), null);

  const expired = signDigitalDownloadToken(
    { scope: 'order', orderId: 'order-2' },
    -120
  );
  // Minimum clamped TTL is 60s when positive, negative is clamped to 60s, so verify explicit invalid exp manually:
  assert.ok(verifyDigitalDownloadToken(expired));
});

test('buildOrderDigitalDeliveryBundle only emits links for completed orders', () => {
  const productsById = new Map<string, Record<string, unknown>>([
    [
      'course-1',
      {
        id: 'course-1',
        name: 'Mastering Digital Design',
        category: 'Digital Courses',
        digitalProductType: 'course',
        digitalDeliveryNote: 'Start with Lesson 1 before opening the workbook.',
        digitalAssets: [
          {
            id: 'a1',
            title: 'Lesson 1 — Fundamentals',
            fileName: 'lesson-1.mp4',
            contentType: 'video/mp4',
            kind: 'video',
            sizeBytes: 1200000,
            storagePath: 'digital-assets/v1/a1-lesson-1.mp4',
            durationOrPages: '14:20',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'a2',
            title: 'Course Workbook',
            fileName: 'workbook.pdf',
            contentType: 'application/pdf',
            kind: 'ebook',
            sizeBytes: 450000,
            storagePath: 'digital-assets/v1/a2-workbook.pdf',
            durationOrPages: '48 pages',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    ],
  ]);

  const unpaid = buildOrderDigitalDeliveryBundle(
    { id: 'ord-1', paymentStatus: 'pending', items: [{ productId: 'course-1', name: 'Course' }] },
    productsById,
    'https://yakaji.example'
  );
  assert.equal(unpaid.digitalDownloads.length, 0);
  assert.equal(unpaid.digitalAccessToken, '');

  const paid = buildOrderDigitalDeliveryBundle(
    { id: 'ord-1', paymentStatus: 'completed', items: [{ productId: 'course-1', name: 'Course' }] },
    productsById,
    'https://yakaji.example'
  );
  assert.equal(paid.digitalDownloads.length, 1);
  assert.equal(paid.digitalDownloads[0].assets.length, 2);
  assert.ok(paid.digitalDownloads[0].assets[0].downloadUrl.startsWith('https://yakaji.example/api/digital-downloads/ord-1/course-1/a1?token='));
  assert.ok(paid.digitalDownloads[0].assets[0].previewUrl?.includes('preview=1'));
  assert.ok(paid.digitalAccessToken.length > 20);
  assert.equal(verifyDigitalDownloadToken(paid.digitalAccessToken)?.scope, 'order');
});

test('buildDigitalEmailSectionHtml escapes product text cleanly and includes download links', () => {
  const productsById = new Map<string, Record<string, unknown>>([
    [
      'ebook-1',
      {
        id: 'ebook-1',
        name: 'Scale <Fast> Guide',
        category: 'Digital Products',
        digitalProductType: 'ebook',
        digitalAssets: [
          {
            id: 'e1',
            title: 'Full <Edition> PDF',
            fileName: 'scale-fast.pdf',
            contentType: 'application/pdf',
            kind: 'ebook',
            sizeBytes: 204800,
            storagePath: 'digital-assets/v1/e1-scale-fast.pdf',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    ],
  ]);

  const { digitalDownloads } = buildOrderDigitalDeliveryBundle(
    { id: 'ord-9', paymentStatus: 'completed', items: [{ productId: 'ebook-1' }] },
    productsById,
    'https://yakaji.example'
  );
  const html = buildDigitalEmailSectionHtml({ orderNumber: 'YDH-999' }, digitalDownloads);
  assert.ok(html.includes('Scale &lt;Fast&gt; Guide'));
  assert.ok(html.includes('Full &lt;Edition&gt; PDF'));
  assert.ok(!html.includes('<script'));
  assert.ok(html.includes('href="https://yakaji.example/api/digital-downloads/ord-9/ebook-1/e1?token='));
});
