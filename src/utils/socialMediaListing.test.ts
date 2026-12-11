import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POPULAR_SOCIAL_PLATFORMS,
  createDefaultSocialMediaDetails,
  getSocialPlatformMeta,
  sanitizeSocialAccountUrl,
  sanitizeSocialMediaDetails,
  summarizeSocialMediaBadge,
  validateSocialMediaListingForPublish,
} from './socialMediaListing';

test('POPULAR_SOCIAL_PLATFORMS includes major networks with labels and placeholders', () => {
  const ids = POPULAR_SOCIAL_PLATFORMS.map((p) => p.id);
  for (const expected of ['instagram', 'youtube', 'tiktok', 'facebook', 'whatsapp', 'telegram', 'x_twitter']) {
    assert.equal(ids.includes(expected as never), true);
  }
  assert.equal(getSocialPlatformMeta('youtube').audienceLabel, 'Subscribers');
  assert.equal(getSocialPlatformMeta('other', 'Rumble').name, 'Rumble');
});

test('sanitizeSocialAccountUrl normalizes valid URLs and rejects unsafe schemes', () => {
  assert.equal(sanitizeSocialAccountUrl('https://instagram.com/yakajihub'), 'https://instagram.com/yakajihub');
  assert.equal(sanitizeSocialAccountUrl('youtube.com/@yakajiacademy'), 'https://youtube.com/@yakajiacademy');
  assert.equal(sanitizeSocialAccountUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSocialAccountUrl('data:text/html,<script>'), '');
  assert.equal(sanitizeSocialAccountUrl('not a url'), '');
});

test('sanitizeSocialMediaDetails cleans paths, caps screenshots, and drops unsafe links', () => {
  const cleaned = sanitizeSocialMediaDetails({
    platform: 'tiktok',
    listingType: 'monetized_channel',
    accountLink: 'javascript:evil()',
    handleOrUsername: '@trendhub_ng',
    followersCount: '125,000',
    monetized: true,
    ogEmailIncluded: true,
    screenshots: [
      'market-media/u1/shot1.png',
      'market-media/u1/shot1.png',
      '../etc/passwd',
      'javascript:alert(1)',
      'market-media/u1/shot2.jpg',
    ],
    transferFeatures: ['Original Email (OG) Included', 'original email (og) included', '2FA Reset Ready'],
  });

  assert.ok(cleaned);
  assert.equal(cleaned.platform, 'tiktok');
  assert.equal(cleaned.accountLink, '');
  assert.equal(cleaned.monetized, true);
  assert.deepEqual(cleaned.screenshots, ['market-media/u1/shot1.png', 'market-media/u1/shot2.jpg']);
  assert.deepEqual(cleaned.transferFeatures, ['Original Email (OG) Included', '2FA Reset Ready']);
});

test('validateSocialMediaListingForPublish keeps social link and second-step details optional', () => {
  assert.deepEqual(validateSocialMediaListingForPublish('Digital Products', null), { ok: true });
  assert.deepEqual(validateSocialMediaListingForPublish('Social Media', null), { ok: true });

  const withoutLink = validateSocialMediaListingForPublish('Social Media', {
    ...createDefaultSocialMediaDetails(),
    platform: 'tiktok',
    accountLink: '',
  });
  assert.deepEqual(withoutLink, { ok: true });

  const otherWithoutNameOrLink = validateSocialMediaListingForPublish('Social Media', {
    ...createDefaultSocialMediaDetails(),
    platform: 'other',
    customPlatformName: '',
    accountLink: '',
  });
  assert.deepEqual(otherWithoutNameOrLink, { ok: true });

  const invalidPlatform = validateSocialMediaListingForPublish('Social Media', {
    ...createDefaultSocialMediaDetails(),
    platform: 'invalid_network' as never,
    accountLink: '',
  });
  assert.equal(invalidPlatform.ok, false);

  const valid = validateSocialMediaListingForPublish('Social Media', {
    ...createDefaultSocialMediaDetails(),
    platform: 'youtube',
    accountLink: 'https://youtube.com/@yakajihub',
    followersCount: '48K',
    monetized: true,
  });
  assert.deepEqual(valid, { ok: true });
  assert.equal(
    summarizeSocialMediaBadge({
      ...createDefaultSocialMediaDetails(),
      platform: 'youtube',
      accountLink: 'https://youtube.com/@yakajihub',
      followersCount: '48K',
      monetized: true,
    }),
    'YouTube · 48K Subscribers · Monetized'
  );
  assert.equal(
    summarizeSocialMediaBadge({
      ...createDefaultSocialMediaDetails(),
      platform: 'tiktok',
      accountLink: '',
      followersCount: '',
      monetized: false,
    }),
    'TikTok · Account / Page'
  );
});
