export type SocialPlatformId =
  | 'instagram'
  | 'youtube'
  | 'tiktok'
  | 'facebook'
  | 'whatsapp'
  | 'telegram'
  | 'x_twitter'
  | 'snapchat'
  | 'linkedin'
  | 'threads'
  | 'pinterest'
  | 'twitch'
  | 'discord'
  | 'other';

export type SocialListingType =
  | 'account_page'
  | 'monetized_channel'
  | 'group_community'
  | 'shoutout_promo'
  | 'growth_toolkit';

export type SocialAccountHealth = 'clean' | 'monetized' | 'verified' | 'brand_new';

export interface SocialPlatformMeta {
  id: SocialPlatformId;
  name: string;
  shortName: string;
  bg: string;
  color: string;
  audienceLabel: string;
  linkPlaceholder: string;
  handlePlaceholder: string;
  listingHint: string;
}

export interface SocialMediaListingDetails {
  platform: SocialPlatformId;
  customPlatformName?: string;
  listingType: SocialListingType;
  accountLink: string;
  handleOrUsername?: string;
  followersCount?: string;
  monthlyReachOrViews?: string;
  niche?: string;
  accountAge?: string;
  audienceCountry?: string;
  monetized?: boolean;
  ogEmailIncluded?: boolean;
  accountHealth?: SocialAccountHealth;
  screenshots: string[];
  screenshotPaths?: string[];
  transferFeatures: string[];
  handoverInstructions?: string;
}

export const MAX_SOCIAL_SCREENSHOTS = 8;
export const MAX_SOCIAL_FEATURES = 12;

export const POPULAR_SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  {
    id: 'instagram',
    name: 'Instagram',
    shortName: 'IG',
    bg: 'linear-gradient(135deg, #f58529 0%, #dd2a7b 55%, #8134af 100%)',
    color: '#ffffff',
    audienceLabel: 'Followers',
    linkPlaceholder: 'https://instagram.com/yourpage',
    handlePlaceholder: '@yourpage',
    listingHint: 'Pages, creator accounts, theme pages & Reels promos',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    shortName: 'YT',
    bg: '#FF0000',
    color: '#ffffff',
    audienceLabel: 'Subscribers',
    linkPlaceholder: 'https://youtube.com/@yourchannel',
    handlePlaceholder: '@yourchannel',
    listingHint: 'Monetized channels, automation channels & Shorts hubs',
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TT',
    bg: '#111827',
    color: '#ffffff',
    audienceLabel: 'Followers',
    linkPlaceholder: 'https://tiktok.com/@yourhandle',
    handlePlaceholder: '@yourhandle',
    listingHint: 'Creator Rewards accounts, viral niche pages & shops',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    shortName: 'FB',
    bg: '#1877F2',
    color: '#ffffff',
    audienceLabel: 'Followers / Members',
    linkPlaceholder: 'https://facebook.com/yourpage',
    handlePlaceholder: 'Page or Group Name',
    listingHint: 'Monetized pages, active groups & Reels bonus pages',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    shortName: 'WA',
    bg: '#25D366',
    color: '#ffffff',
    audienceLabel: 'Channel / Group Members',
    linkPlaceholder: 'https://whatsapp.com/channel/...',
    handlePlaceholder: 'Channel or Group Title',
    listingHint: 'Active broadcast channels, TV hubs & niche groups',
  },
  {
    id: 'telegram',
    name: 'Telegram',
    shortName: 'TG',
    bg: '#229ED9',
    color: '#ffffff',
    audienceLabel: 'Subscribers / Members',
    linkPlaceholder: 'https://t.me/yourchannel',
    handlePlaceholder: '@yourchannel',
    listingHint: 'Verified channels, signal hubs & community groups',
  },
  {
    id: 'x_twitter',
    name: 'X (Twitter)',
    shortName: 'X',
    bg: '#0F172A',
    color: '#ffffff',
    audienceLabel: 'Followers',
    linkPlaceholder: 'https://x.com/yourhandle',
    handlePlaceholder: '@yourhandle',
    listingHint: 'Aged accounts, creator revenue profiles & niche handles',
  },
  {
    id: 'snapchat',
    name: 'Snapchat',
    shortName: 'SC',
    bg: '#FACC15',
    color: '#111827',
    audienceLabel: 'Subscribers / Snap Score',
    linkPlaceholder: 'https://snapchat.com/add/yourhandle',
    handlePlaceholder: '@yourhandle',
    listingHint: 'High-score accounts & Spotlight creator profiles',
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    shortName: 'IN',
    bg: '#0A66C2',
    color: '#ffffff',
    audienceLabel: 'Connections / Followers',
    linkPlaceholder: 'https://linkedin.com/company/yourbrand',
    handlePlaceholder: 'Profile or Company Page',
    listingHint: 'B2B brand pages, aged profiles & niche networks',
  },
  {
    id: 'threads',
    name: 'Threads',
    shortName: 'TH',
    bg: '#18181B',
    color: '#ffffff',
    audienceLabel: 'Followers',
    linkPlaceholder: 'https://threads.net/@yourhandle',
    handlePlaceholder: '@yourhandle',
    listingHint: 'Active creator discussion pages & brand feeds',
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    shortName: 'PI',
    bg: '#E60023',
    color: '#ffffff',
    audienceLabel: 'Followers / Monthly Views',
    linkPlaceholder: 'https://pinterest.com/yourprofile',
    handlePlaceholder: '@yourprofile',
    listingHint: 'High-traffic boards, e-commerce pins & creator hubs',
  },
  {
    id: 'twitch',
    name: 'Twitch',
    shortName: 'TW',
    bg: '#9146FF',
    color: '#ffffff',
    audienceLabel: 'Followers',
    linkPlaceholder: 'https://twitch.tv/yourchannel',
    handlePlaceholder: 'Channel Name',
    listingHint: 'Affiliate/Partner streaming channels & gaming hubs',
  },
  {
    id: 'discord',
    name: 'Discord',
    shortName: 'DC',
    bg: '#5865F2',
    color: '#ffffff',
    audienceLabel: 'Server Members',
    linkPlaceholder: 'https://discord.gg/yourinvite',
    handlePlaceholder: 'Server Name',
    listingHint: 'Boosted servers, gaming communities & member hubs',
  },
  {
    id: 'other',
    name: 'Other Platform',
    shortName: 'OT',
    bg: '#475569',
    color: '#ffffff',
    audienceLabel: 'Followers / Members',
    linkPlaceholder: 'https://...',
    handlePlaceholder: '@handle or channel name',
    listingHint: 'Reddit, Rumble, Kick, Medium, Substack & other socials',
  },
];

export const SOCIAL_LISTING_TYPES: Array<{
  id: SocialListingType;
  label: string;
  description: string;
}> = [
  { id: 'account_page', label: 'Account / Page', description: 'Transfer full ownership of an established page or profile' },
  { id: 'monetized_channel', label: 'Monetized Channel', description: 'Creator-monetized channel ready for ad or creator payouts' },
  { id: 'group_community', label: 'Group / Community', description: 'Active WhatsApp, Telegram, Facebook, or Discord community' },
  { id: 'shoutout_promo', label: 'Shoutout / Promo', description: 'Sponsored post, story feature, or pinned ad placement' },
  { id: 'growth_toolkit', label: 'Setup / Growth Pack', description: 'Verified setup service, branding pack, or audience growth' },
];

export const SOCIAL_HEALTH_OPTIONS: Array<{ id: SocialAccountHealth; label: string }> = [
  { id: 'clean', label: '100% Clean Standing (No Strikes)' },
  { id: 'monetized', label: 'Monetized & Ad-Eligible' },
  { id: 'verified', label: 'Aged / Verification Eligible' },
  { id: 'brand_new', label: 'Fresh / Custom Built Setup' },
];

export const SOCIAL_SELLING_FEATURE_PRESETS: string[] = [
  'Original Email (OG) Included',
  'Monetization Enabled',
  'No Strikes / Clean History',
  'Active Real Audience',
  'Escrow Handover via Order Chat',
  '2FA Reset Ready',
  '7-Day Transfer Support',
  'Full Admin Rights Transfer',
  'Brand Assets & Content Included',
];

const PLATFORM_IDS = new Set<SocialPlatformId>(POPULAR_SOCIAL_PLATFORMS.map((p) => p.id));
const LISTING_TYPE_IDS = new Set<SocialListingType>(SOCIAL_LISTING_TYPES.map((t) => t.id));
const HEALTH_IDS = new Set<SocialAccountHealth>(SOCIAL_HEALTH_OPTIONS.map((h) => h.id));

export function getSocialPlatformMeta(
  platformId?: string,
  customPlatformName?: string
): SocialPlatformMeta {
  const key = String(platformId || 'instagram').trim().toLowerCase() as SocialPlatformId;
  const found = POPULAR_SOCIAL_PLATFORMS.find((p) => p.id === key) || POPULAR_SOCIAL_PLATFORMS[0];
  if (found.id === 'other' && customPlatformName && customPlatformName.trim()) {
    return { ...found, name: customPlatformName.trim().slice(0, 48) };
  }
  return found;
}

export function getSocialListingTypeLabel(listingType?: string): string {
  const found = SOCIAL_LISTING_TYPES.find((item) => item.id === listingType);
  return found ? found.label : 'Account / Page';
}

export function getSocialHealthLabel(health?: string): string {
  const found = SOCIAL_HEALTH_OPTIONS.find((item) => item.id === health);
  return found ? found.label : 'Clean Standing';
}

export function createDefaultSocialMediaDetails(): SocialMediaListingDetails {
  return {
    platform: 'instagram',
    customPlatformName: '',
    listingType: 'account_page',
    accountLink: '',
    handleOrUsername: '',
    followersCount: '',
    monthlyReachOrViews: '',
    niche: '',
    accountAge: '',
    audienceCountry: '',
    monetized: false,
    ogEmailIncluded: true,
    accountHealth: 'clean',
    screenshots: [],
    screenshotPaths: [],
    transferFeatures: ['Original Email (OG) Included', 'No Strikes / Clean History', 'Escrow Handover via Order Chat'],
    handoverInstructions: '',
  };
}

export function sanitizeSocialAccountUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (/[\s<>"{}|\\^`]/.test(trimmed)) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return '';
  }
  const candidate =
    lower.startsWith('https://') || lower.startsWith('http://')
      ? trimmed
      : /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)
        ? `https://${trimmed}`
        : '';
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
    return parsed.toString().slice(0, 320);
  } catch {
    return '';
  }
}

export function isValidScreenshotStoragePath(rawPath: string): boolean {
  const p = String(rawPath || '').trim();
  if (!p || p.includes('..')) return false;
  if (p.startsWith('market-media/')) return true;
  if (p.startsWith('/_storage/market-media/')) return true;
  if (p.startsWith('https://') || p.startsWith('http://')) {
    try {
      const parsed = new URL(p);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }
  return false;
}

export function sanitizeSocialMediaDetails(
  raw: unknown
): SocialMediaListingDetails | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;

  const rawPlatform = String(obj.platform || '').trim().toLowerCase() as SocialPlatformId;
  const platform: SocialPlatformId = PLATFORM_IDS.has(rawPlatform) ? rawPlatform : 'instagram';

  const rawType = String(obj.listingType || '').trim().toLowerCase() as SocialListingType;
  const listingType: SocialListingType = LISTING_TYPE_IDS.has(rawType) ? rawType : 'account_page';

  const rawHealth = String(obj.accountHealth || '').trim().toLowerCase() as SocialAccountHealth;
  const accountHealth: SocialAccountHealth = HEALTH_IDS.has(rawHealth) ? rawHealth : 'clean';

  const accountLink = sanitizeSocialAccountUrl(String(obj.accountLink || ''));
  const customPlatformName =
    platform === 'other' ? String(obj.customPlatformName || '').trim().slice(0, 48) : '';
  const handleOrUsername = String(obj.handleOrUsername || '').trim().slice(0, 90);
  const followersCount = String(obj.followersCount || '').trim().slice(0, 40);
  const monthlyReachOrViews = String(obj.monthlyReachOrViews || '').trim().slice(0, 60);
  const niche = String(obj.niche || '').trim().slice(0, 60);
  const accountAge = String(obj.accountAge || '').trim().slice(0, 48);
  const audienceCountry = String(obj.audienceCountry || '').trim().slice(0, 80);
  const monetized = Boolean(obj.monetized);
  const ogEmailIncluded = Boolean(obj.ogEmailIncluded);
  const handoverInstructions = String(obj.handoverInstructions || '').trim().slice(0, 600);

  const rawScreenshots = Array.isArray(obj.screenshotPaths)
    ? obj.screenshotPaths
    : Array.isArray(obj.screenshots)
      ? obj.screenshots
      : [];
  const screenshots: string[] = [];
  const seenShots = new Set<string>();
  for (const item of rawScreenshots) {
    const val = String(item || '').trim();
    if (!val || seenShots.has(val) || !isValidScreenshotStoragePath(val)) continue;
    seenShots.add(val);
    screenshots.push(val);
    if (screenshots.length >= MAX_SOCIAL_SCREENSHOTS) break;
  }

  const rawFeatures = Array.isArray(obj.transferFeatures) ? obj.transferFeatures : [];
  const transferFeatures: string[] = [];
  const seenFeat = new Set<string>();
  for (const feat of rawFeatures) {
    const label = String(feat || '').trim().slice(0, 72);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seenFeat.has(key)) continue;
    seenFeat.add(key);
    transferFeatures.push(label);
    if (transferFeatures.length >= MAX_SOCIAL_FEATURES) break;
  }

  return {
    platform,
    ...(customPlatformName ? { customPlatformName } : {}),
    listingType,
    accountLink,
    ...(handleOrUsername ? { handleOrUsername } : {}),
    ...(followersCount ? { followersCount } : {}),
    ...(monthlyReachOrViews ? { monthlyReachOrViews } : {}),
    ...(niche ? { niche } : {}),
    ...(accountAge ? { accountAge } : {}),
    ...(audienceCountry ? { audienceCountry } : {}),
    monetized,
    ogEmailIncluded,
    accountHealth,
    screenshots,
    transferFeatures,
    ...(handoverInstructions ? { handoverInstructions } : {}),
  };
}

export function validateSocialMediaListingForPublish(
  category: string,
  details?: SocialMediaListingDetails | null
): { ok: true } | { ok: false; error: string } {
  if (String(category || '').trim().toLowerCase() !== 'social media') {
    return { ok: true };
  }
  if (!details || !PLATFORM_IDS.has(details.platform)) {
    return { ok: false, error: 'Select the popular social media platform you are selling.' };
  }
  if (details.platform === 'other' && !String(details.customPlatformName || '').trim()) {
    return { ok: false, error: 'Enter the social platform name.' };
  }
  if (!details.accountLink || !sanitizeSocialAccountUrl(details.accountLink)) {
    return {
      ok: false,
      error: `Enter a valid ${getSocialPlatformMeta(details.platform, details.customPlatformName).name} profile, channel, or group link (starting with https://).`,
    };
  }
  return { ok: true };
}

export function summarizeSocialMediaBadge(details?: SocialMediaListingDetails | null): string {
  if (!details) return '';
  const meta = getSocialPlatformMeta(details.platform, details.customPlatformName);
  const parts: string[] = [meta.name];
  if (details.followersCount) {
    parts.push(`${details.followersCount} ${meta.audienceLabel.split('/')[0].trim()}`);
  } else {
    parts.push(getSocialListingTypeLabel(details.listingType));
  }
  if (details.monetized) parts.push('Monetized');
  return parts.join(' · ');
}
