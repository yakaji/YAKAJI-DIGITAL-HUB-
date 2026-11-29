import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChatConversationPreview,
  formatAudioDuration,
  normalizeChatAttachments,
  parseNotificationTarget,
  validateChatMediaUpload,
  validateChatMessageInput,
} from './notificationAndChat';

test('parseNotificationTarget routes admin order, payment, wallet, vendor, affiliate, chat, and support alerts to exact targets', () => {
  assert.deepEqual(
    parseNotificationTarget({
      kind: 'order',
      link: '/?view=admin&section=admin-payments&orderId=ord-99',
    }),
    {
      destination: 'admin',
      orderId: 'ord-99',
      conversationId: '',
      shopId: '',
      productId: '',
      section: 'admin-payments',
      tab: '',
      announcementId: '',
    }
  );

  assert.deepEqual(
    parseNotificationTarget({
      kind: 'vendor_verification',
      link: '/?view=vendor&tab=verification',
    }),
    {
      destination: 'vendor',
      orderId: '',
      conversationId: '',
      shopId: '',
      productId: '',
      section: '',
      tab: 'verification',
      announcementId: '',
    }
  );

  assert.deepEqual(
    parseNotificationTarget({
      kind: 'wallet',
      link: '/?view=wallet',
    }),
    {
      destination: 'wallet',
      orderId: '',
      conversationId: '',
      shopId: '',
      productId: '',
      section: '',
      tab: '',
      announcementId: '',
    }
  );

  assert.deepEqual(
    parseNotificationTarget({
      kind: 'affiliate',
      link: '/?view=affiliate',
    }),
    {
      destination: 'affiliate',
      orderId: '',
      conversationId: '',
      shopId: '',
      productId: '',
      section: '',
      tab: '',
      announcementId: '',
    }
  );

  assert.deepEqual(
    parseNotificationTarget({
      kind: 'announcement',
      link: '/shop/vendor-123?announcementId=ann-1',
    }),
    {
      destination: 'shop',
      orderId: '',
      conversationId: '',
      shopId: 'vendor-123',
      productId: '',
      section: '',
      tab: '',
      announcementId: 'ann-1',
    }
  );

  assert.equal(
    parseNotificationTarget({ kind: 'chat', link: '/?view=chat&conversationId=chat_1' }).destination,
    'chat'
  );
  assert.equal(
    parseNotificationTarget({ kind: 'support', link: '/?view=support&conversationId=sup_1' }).destination,
    'support'
  );
  assert.equal(
    parseNotificationTarget({ kind: 'vendor_verification', link: '/' }).tab,
    'verification'
  );
});

test('validateChatMediaUpload accepts photo, video, and codec-qualified voice notes while rejecting invalid files', () => {
  const photo = validateChatMediaUpload({
    fileName: 'receipt photo (1).png',
    contentType: 'image/png',
    base64: Buffer.from('hello-png-bytes').toString('base64'),
  });
  assert.equal(photo.ok, true);
  if (photo.ok) {
    assert.equal(photo.kind, 'image');
    assert.equal(photo.fileName, 'receipt_photo__1_.png');
  }

  const voice = validateChatMediaUpload({
    fileName: 'voice-note.webm',
    contentType: 'audio/webm;codecs=opus',
    base64: Buffer.from('webm-audio-data').toString('base64'),
    durationSec: 14.4,
  });
  assert.equal(voice.ok, true);
  if (voice.ok) {
    assert.equal(voice.kind, 'audio');
    assert.equal(voice.mimeType, 'audio/webm');
    assert.equal(voice.durationSec, 14);
  }

  const video = validateChatMediaUpload({
    fileName: 'unboxing.mp4',
    contentType: 'video/mp4',
    base64: Buffer.from('mp4-video-data').toString('base64'),
  });
  assert.equal(video.ok, true);
  if (video.ok) assert.equal(video.kind, 'video');

  const badType = validateChatMediaUpload({
    fileName: 'script.exe',
    contentType: 'application/x-msdownload',
    base64: Buffer.from('nope').toString('base64'),
  });
  assert.equal(badType.ok, false);
});

test('validateChatMessageInput supports attachment-only voice/photo messages and builds clean previews', () => {
  const empty = validateChatMessageInput({ message: '   ', attachments: [] });
  assert.equal(empty.ok, false);

  const voiceOnly = validateChatMessageInput({
    message: '',
    attachments: [{ path: 'chat-media/u1/voice.webm', kind: 'audio', mimeType: 'audio/webm', fileName: 'voice.webm', durationSec: 9 }],
  });
  assert.equal(voiceOnly.ok, true);
  if (voiceOnly.ok) {
    assert.equal(buildChatConversationPreview(voiceOnly.message, voiceOnly.attachments), '[Voice message]');
  }

  const unsafePath = normalizeChatAttachments([
    { path: '../etc/passwd', kind: 'image', mimeType: 'image/png', fileName: 'bad.png' },
    { path: 'chat-media/u1/good.jpg', kind: 'image', mimeType: 'image/jpeg', fileName: 'good.jpg' },
  ]);
  assert.equal(unsafePath.length, 1);
  assert.equal(unsafePath[0].path, 'chat-media/u1/good.jpg');
  assert.equal(formatAudioDuration(75), '1:15');
});
