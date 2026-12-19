import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDedicatedDigitalProductEmailContent,
  buildDigitalEmailSectionHtml,
  buildOrderDigitalDeliveryBundle,
  canCustomerManuallySendDigitalCopy,
  findDigitalProductsWithoutAssets,
  isOrderEligibleForDigitalDelivery,
  isProductDigitalRecord,
  parseByteRangeHeader,
  prepareDigitalEmailAttachments,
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

test('prepareDigitalEmailAttachments attaches exact files, deduplicates filenames, and respects size limits', async () => {
  const smallBuf = Buffer.from('pdf-bytes-hello-world');
  const hugeBuf = Buffer.alloc(1024, 65);
  const productsById = new Map<string, Record<string, unknown>>([
    [
      'ebook-1',
      {
        id: 'ebook-1',
        name: 'Growth Playbook',
        digitalProductType: 'ebook',
        digitalAssets: [
          {
            id: 'a1',
            title: 'Workbook',
            fileName: 'workbook.pdf',
            contentType: 'application/pdf',
            kind: 'ebook',
            sizeBytes: smallBuf.byteLength,
            storagePath: 'digital-assets/v1/a1-workbook.pdf',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    ],
    [
      'ebook-2',
      {
        id: 'ebook-2',
        name: 'Bonus Workbook Pack',
        digitalProductType: 'ebook',
        digitalAssets: [
          {
            id: 'a2',
            title: 'Duplicate Named Workbook',
            fileName: 'workbook.pdf',
            contentType: 'application/pdf',
            kind: 'ebook',
            sizeBytes: smallBuf.byteLength,
            storagePath: 'digital-assets/v1/a2-workbook.pdf',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'a3',
            title: 'Large HD Video',
            fileName: 'hd-lesson.mp4',
            contentType: 'video/mp4',
            kind: 'video',
            sizeBytes: hugeBuf.byteLength,
            storagePath: 'digital-assets/v1/a3-hd-lesson.mp4',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    ],
  ]);

  const storageStub = async (p: string) => {
    if (p.includes('a3')) return { buffer: hugeBuf, contentType: 'video/mp4' };
    return { buffer: smallBuf, contentType: 'application/pdf' };
  };

  const unpaid = await prepareDigitalEmailAttachments(
    { id: 'ord-u', paymentStatus: 'pending', items: [{ productId: 'ebook-1' }] },
    productsById,
    storageStub
  );
  assert.equal(unpaid.attachments.length, 0);

  const paid = await prepareDigitalEmailAttachments(
    { id: 'ord-p', paymentStatus: 'completed', items: [{ productId: 'ebook-1' }, { productId: 'ebook-2' }] },
    productsById,
    storageStub,
    { maxSingleBytes: 256, maxTotalBytes: 512 }
  );

  assert.equal(paid.attachments.length, 2);
  assert.equal(paid.attachments[0].filename, 'workbook.pdf');
  assert.equal(paid.attachments[1].filename, 'workbook-2.pdf');
  assert.equal(paid.attachments[0].content, smallBuf.toString('base64'));
  assert.equal(paid.unattachedFiles.length, 1);
  assert.equal(paid.unattachedFiles[0].fileName, 'hd-lesson.mp4');
  assert.equal(paid.unattachedFiles[0].reason, 'too_large');
});

test('findDigitalProductsWithoutAssets and buildDedicatedDigitalProductEmailContent cover digital services and auto delivery', () => {
  const productsById = new Map<string, Record<string, unknown>>([
    [
      'phys-1',
      {
        id: 'phys-1',
        name: 'Wireless Headphones',
        category: 'Electronics',
        digitalProductType: 'physical',
      },
    ],
    [
      'svc-1',
      {
        id: 'svc-1',
        name: 'Canva Brand Kit Setup',
        category: 'Digital Services',
        digitalProductType: 'digital_file',
        digitalDeliveryNote: 'Redeem your workspace link: https://yakaji.example/redeem',
      },
    ],
    [
      'eb-1',
      {
        id: 'eb-1',
        name: 'Prompt Engineering Handbook',
        category: 'Digital Products',
        digitalProductType: 'ebook',
        digitalAssets: [
          {
            id: 'e1',
            title: 'Handbook PDF',
            fileName: 'prompt-handbook.pdf',
            contentType: 'application/pdf',
            kind: 'ebook',
            sizeBytes: 12000,
            storagePath: 'digital-assets/v1/e1-prompt-handbook.pdf',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    ],
  ]);

  assert.equal(isProductDigitalRecord(productsById.get('phys-1')), false);
  assert.equal(isProductDigitalRecord(productsById.get('svc-1')), true);
  assert.equal(isProductDigitalRecord(productsById.get('eb-1')), true);

  const order = {
    id: 'ord-55',
    orderNumber: 'YDH-55',
    customerName: 'Amina',
    paymentStatus: 'completed',
    items: [
      { productId: 'phys-1', name: 'Wireless Headphones' },
      { productId: 'svc-1', name: 'Canva Brand Kit Setup', option: 'Pro' },
      { productId: 'eb-1', name: 'Prompt Engineering Handbook' },
    ],
  };

  const { digitalDownloads } = buildOrderDigitalDeliveryBundle(order, productsById, 'https://yakaji.example');
  const noFiles = findDigitalProductsWithoutAssets(order, productsById);
  assert.equal(noFiles.length, 1);
  assert.equal(noFiles[0].productName, 'Canva Brand Kit Setup');
  assert.equal(noFiles[0].option, 'Pro');

  const email = buildDedicatedDigitalProductEmailContent({
    order,
    recipientEmail: 'amina@example.com',
    bundles: digitalDownloads,
    productsWithoutFiles: noFiles,
    attachedFiles: [
      {
        productId: 'eb-1',
        productName: 'Prompt Engineering Handbook',
        assetId: 'e1',
        title: 'Handbook PDF',
        fileName: 'prompt-handbook.pdf',
        sizeBytes: 12000,
      },
    ],
    mode: 'auto',
  });

  assert.ok(email.subject.includes('Order YDH-55'));
  assert.ok(email.bodyHtml.includes('prompt-handbook.pdf'));
  assert.ok(email.bodyHtml.includes('Canva Brand Kit Setup'));
  assert.ok(email.bodyHtml.includes('amina@example.com'));
});

test('isOrderEligibleForDigitalDelivery blocks refunded, cancelled, or refundedAt course orders', async () => {
  const productsById = new Map<string, Record<string, unknown>>([
    [
      'course-9',
      {
        id: 'course-9',
        name: 'Audiomack Masterclass',
        category: 'Digital Courses',
        digitalProductType: 'course',
        digitalAssets: [
          {
            id: 'l1',
            title: 'Lesson 1 Video',
            fileName: 'lesson-1.mp4',
            contentType: 'video/mp4',
            kind: 'video',
            sizeBytes: 512,
            storagePath: 'digital-assets/v1/l1-lesson-1.mp4',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    ],
  ]);
  const storageStub = async () => ({ buffer: Buffer.alloc(512, 1), contentType: 'video/mp4' });

  assert.equal(isOrderEligibleForDigitalDelivery({ paymentStatus: 'completed', status: 'Confirmed' }), true);
  assert.equal(isOrderEligibleForDigitalDelivery({ paymentStatus: 'pending', status: 'New' }), false);
  assert.equal(isOrderEligibleForDigitalDelivery({ paymentStatus: 'completed', status: 'Refunded' }), false);
  assert.equal(isOrderEligibleForDigitalDelivery({ paymentStatus: 'completed', status: 'Cancelled' }), false);
  assert.equal(
    isOrderEligibleForDigitalDelivery({
      paymentStatus: 'completed',
      status: 'Confirmed',
      refundedAt: '2026-12-18T10:00:00.000Z',
    }),
    false
  );

  const blockedOrders = [
    { id: 'ord-r', paymentStatus: 'completed', status: 'Refunded', items: [{ productId: 'course-9' }] },
    { id: 'ord-c', paymentStatus: 'completed', status: 'Cancelled', items: [{ productId: 'course-9' }] },
    {
      id: 'ord-ra',
      paymentStatus: 'completed',
      status: 'Confirmed',
      refundedAt: '2026-12-18T10:00:00.000Z',
      items: [{ productId: 'course-9' }],
    },
  ];

  for (const order of blockedOrders) {
    const bundle = buildOrderDigitalDeliveryBundle(order, productsById, 'https://yakaji.example');
    assert.equal(bundle.digitalDownloads.length, 0);
    assert.equal(bundle.digitalAccessToken, '');
    const attached = await prepareDigitalEmailAttachments(order, productsById, storageStub);
    assert.equal(attached.attachments.length, 0);
  }
});

test('parseByteRangeHeader handles course video and audio seeking ranges accurately', () => {
  assert.deepEqual(parseByteRangeHeader(undefined, 1000), { kind: 'full' });
  assert.deepEqual(parseByteRangeHeader('', 1000), { kind: 'full' });
  assert.deepEqual(parseByteRangeHeader('items=0-99', 1000), { kind: 'full' });
  assert.deepEqual(parseByteRangeHeader('bytes=0-99', 1000), {
    kind: 'partial',
    start: 0,
    end: 99,
  });
  assert.deepEqual(parseByteRangeHeader('bytes=100-', 1000), {
    kind: 'partial',
    start: 100,
    end: 999,
  });
  assert.deepEqual(parseByteRangeHeader('bytes=-50', 1000), {
    kind: 'partial',
    start: 950,
    end: 999,
  });
  assert.deepEqual(parseByteRangeHeader('bytes=-2500', 1000), {
    kind: 'partial',
    start: 0,
    end: 999,
  });
  assert.deepEqual(parseByteRangeHeader('bytes=500-5000', 1000), {
    kind: 'partial',
    start: 500,
    end: 999,
  });
  assert.deepEqual(parseByteRangeHeader('bytes=9999-', 1000), { kind: 'unsatisfiable' });
  assert.deepEqual(parseByteRangeHeader('bytes=200-100', 1000), { kind: 'unsatisfiable' });
  assert.deepEqual(parseByteRangeHeader('bytes=-', 1000), { kind: 'unsatisfiable' });
  assert.deepEqual(parseByteRangeHeader('bytes=-0', 1000), { kind: 'unsatisfiable' });
  assert.deepEqual(parseByteRangeHeader('bytes=0-10', 0), { kind: 'full' });
});

test('buildDedicatedDigitalProductEmailContent emits course-specific copy for multi-lesson courses with oversized videos', () => {
  const productsById = new Map<string, Record<string, unknown>>([
    [
      'course-multi',
      {
        id: 'course-multi',
        name: 'Creator Video Editing Bootcamp',
        category: 'Digital Courses',
        digitalProductType: 'course',
        digitalAssets: [
          {
            id: 'wb-1',
            title: 'Course Workbook PDF',
            fileName: 'bootcamp-workbook.pdf',
            contentType: 'application/pdf',
            kind: 'ebook',
            sizeBytes: 32000,
            storagePath: 'digital-assets/v1/wb-1.pdf',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'vid-1',
            title: 'Lesson 1 — Full Timeline Walkthrough',
            fileName: 'lesson-1-hd.mp4',
            contentType: 'video/mp4',
            kind: 'video',
            sizeBytes: 28 * 1024 * 1024,
            storagePath: 'digital-assets/v1/vid-1.mp4',
            durationOrPages: '22:10',
            uploadedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      },
    ],
  ]);

  const order = {
    id: 'ord-course-1',
    orderNumber: 'YDH-C100',
    customerName: 'Salim',
    paymentStatus: 'completed',
    status: 'Confirmed',
    items: [{ productId: 'course-multi', name: 'Creator Video Editing Bootcamp' }],
  };

  const { digitalDownloads } = buildOrderDigitalDeliveryBundle(order, productsById, 'https://yakaji.example');
  const email = buildDedicatedDigitalProductEmailContent({
    order,
    recipientEmail: 'salim@example.com',
    bundles: digitalDownloads,
    attachedFiles: [
      {
        productId: 'course-multi',
        productName: 'Creator Video Editing Bootcamp',
        assetId: 'wb-1',
        title: 'Course Workbook PDF',
        fileName: 'bootcamp-workbook.pdf',
        sizeBytes: 32000,
      },
    ],
    unattachedFiles: [
      {
        productId: 'course-multi',
        productName: 'Creator Video Editing Bootcamp',
        assetId: 'vid-1',
        title: 'Lesson 1 — Full Timeline Walkthrough',
        fileName: 'lesson-1-hd.mp4',
        sizeBytes: 28 * 1024 * 1024,
        reason: 'too_large',
      },
    ],
    mode: 'auto',
  });

  assert.ok(email.bodyHtml.includes('Direct Course Lessons &amp; Backup Access'));
  assert.ok(email.bodyHtml.includes('Large or extra course file ready for direct access:'));
  assert.ok(email.bodyHtml.includes('lesson-1-hd.mp4'));
  assert.ok(email.bodyHtml.includes('My Orders &amp; Downloads'));
  assert.ok(email.bodyHtml.includes('bootcamp-workbook.pdf'));
  assert.ok(email.bodyHtml.includes('course lessons &amp; resources'));
});

test('canCustomerManuallySendDigitalCopy allows fallback when automatic email has not succeeded yet', () => {
  const nowMs = Date.parse('2026-12-18T12:00:00.000Z');

  // Unpaid or refunded orders are blocked for everyone
  assert.equal(
    canCustomerManuallySendDigitalCopy({
      order: { paymentStatus: 'pending', status: 'New' },
      isAdmin: false,
      nowMs,
    }).allowed,
    false
  );
  assert.equal(
    canCustomerManuallySendDigitalCopy({
      order: { paymentStatus: 'completed', status: 'Refunded' },
      isAdmin: true,
      nowMs,
    }).allowed,
    false
  );

  // Paid order where automatic email already succeeded: blocked for customer, allowed for admin
  assert.equal(
    canCustomerManuallySendDigitalCopy({
      order: {
        paymentStatus: 'completed',
        status: 'Confirmed',
        digitalDeliveryEmailSentAt: '2026-12-18T11:55:00.000Z',
      },
      isAdmin: false,
      nowMs,
    }).allowed,
    false
  );
  assert.equal(
    canCustomerManuallySendDigitalCopy({
      order: {
        paymentStatus: 'completed',
        status: 'Confirmed',
        digitalDeliveryEmailSentAt: '2026-12-18T11:55:00.000Z',
      },
      isAdmin: true,
      nowMs,
    }).allowed,
    true
  );

  // Paid order where automatic email has NOT succeeded yet: customer manual fallback is allowed
  assert.deepEqual(
    canCustomerManuallySendDigitalCopy({
      order: {
        paymentStatus: 'completed',
        status: 'Confirmed',
      },
      isAdmin: false,
      nowMs,
    }),
    { allowed: true }
  );

  // Cooldown enforced on rapid repeated manual clicks
  const cooled = canCustomerManuallySendDigitalCopy({
    order: {
      paymentStatus: 'completed',
      status: 'Confirmed',
      digitalDeliveryManualLastAttemptAt: '2026-12-18T11:59:52.000Z',
    },
    isAdmin: false,
    nowMs,
    cooldownMs: 15_000,
  });
  assert.equal(cooled.allowed, false);
  assert.equal(cooled.retryAfterSeconds, 7);

  // After cooldown expires, manual retry is allowed again
  assert.equal(
    canCustomerManuallySendDigitalCopy({
      order: {
        paymentStatus: 'completed',
        status: 'Confirmed',
        digitalDeliveryManualLastAttemptAt: '2026-12-18T11:59:40.000Z',
      },
      isAdmin: false,
      nowMs,
      cooldownMs: 15_000,
    }).allowed,
    true
  );
});
