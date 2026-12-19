import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { auth, api, exchangeSupabaseSession, multiAdminApi, notifications, propertyApi, verifyPasswordResetToken, ws } from './lib/appdeploy-client';
import { readCachedCatalog, resolveInitialCatalogState, writeCachedCatalog } from './utils/catalogBootstrap';
import { supabase } from './lib/supabase';
import type { RecoveryTokens } from './components/AuthPage';
import type { MultiAdminTab } from './components/AdminOwnerControlCenter';
import { resolveWalletTabFromTarget, type WalletWorkspaceTab } from './utils/walletWorkspace';
import {
  PRIMARY_OWNER_EMAIL,
  countEnabledPermissions,
  hasPermission,
  type PermissionAction,
  type PermissionCategory,
  type ResolvedAdminContext,
} from './utils/multiAdmin';
import {
  computeWorkspaceBadgeCount,
  createAdminWorkspaceChecker,
  getVisibleAdminWorkspaces,
  resolveWorkspaceForAdminTarget,
  type AdminAttentionCounts,
  type AdminWorkspaceId,
} from './utils/adminDashboardNav';
import { parseAuthUrlCallback } from './utils/supabaseAuth';
import {
  LISTING_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  formatPropertySpecsLine,
  type PropertyListingType,
  type PropertyRecord,
  type PropertyType,
} from './utils/properties';
import { ORDER_FORMSPREE_ENDPOINT, submitOrderToFormspree } from './utils/formspreeCheckout';
import heroWomanBannerImg from './assets/images/hero_yakaji_woman_showcase_1797453660959.webp';
import heroCoursesImg from './assets/images/hero_online_courses_1795438758229.webp';
import heroServicesImg from './assets/images/hero_digital_services_1795438758557.webp';
import heroDealsImg from './assets/images/hero_curated_deals_1795438758085.webp';
import promoBestDealsImg from './assets/images/promo_best_deals_headphones_1797453662363.webp';
import promoElectronicsPurpleImg from './assets/images/promo_electronics_laptop_purple_1797453661524.webp';
import bannerSmartTvImg from './assets/images/banner_smart_tv_emerald_1797453660933.webp';
import bannerFashionGoldImg from './assets/images/banner_fashion_hoodie_gold_1797453662854.webp';
import bannerDigitalGreenImg from './assets/images/banner_digital_laptop_green_1797453661541.webp';
import { MarketplaceLogo } from './components/MarketplaceLogo';
import {
  curateHomepageSections,
  getProductDiscountBadgeText,
  getProductSavingsAmount,
  getRelatedProducts,
} from './utils/storefrontSections';
import {
  shopShowcaseCategories,
  extraCategoryPages,
  allCategoryPages,
  resolveCategoryMeta,
  catalogBannerImage,
  CategoryLogoCluster,
  CategoryHighlightIcon
} from './data/categoryShowcase';
import type { AdminOrderPatchPayload, AdminOrderRecord } from './components/AdminOrderRow';
import {
  BULK_ORDER_STATUSES,
  areAllVisibleOrdersSelected,
  areSomeVisibleOrdersSelected,
  getSelectedVisibleOrderIds,
  pruneSelectedOrderIds,
  toggleOrderSelection,
  toggleSelectAllVisibleOrders,
} from './utils/bulkOrderActions';
import type { VendorAccount, VendorProfileFormState, VendorTab, VendorWithdrawFormState } from './components/VendorDashboard';
import type { BoostCreatePayload, BoostCreateResponse } from './components/VendorProductBoostManager';
import {
  circulateFeedWithBoosts,
  interleavePromotedByPriority,
  isProductBoostActive,
  selectPromotedShowcaseProducts,
  sortProductsWithActiveBoosts,
  type ProductBoostRecord,
} from './utils/productBoost';
import { PromotedShowcaseCarousel } from './components/PromotedShowcaseCarousel';
import { SponsoredAdBanner } from './components/SponsoredAdBanner';
import type { AdminBoostRow } from './components/AdminBoostQueue';
import { ShopAvatar } from './components/ShopAvatar';
import { VerifiedShopBadge } from './components/VerifiedShopBadge';
import type { AdminVerificationRow } from './components/AdminVerificationQueue';
import { filterAndSortShops, type PublicShop } from './utils/shopDirectory';
import {
  getEntitlementsForPlan,
  getVendorEntitlements,
  isVendorVerificationActive,
  type VendorVerificationKycPayload,
  type VendorVerificationRecord,
  type VerificationBillingCycle,
  type VerificationDurationUnit,
  type VerificationPaymentMethod,
  type VerificationTierId,
} from './utils/vendorVerification';
import type { AdminEmailStatusData } from './components/AdminSendGridPanel';
import { type PaystackStatusSummary } from './utils/paystack';
import { DictateComposerButton, DictationStatusBar } from './components/DictateComposerButton';
import { useSpeechDictation } from './hooks/useSpeechDictation';
import { formatPaymentStatusLabel, type EmailActivitySettings } from './utils/cryptoQrAndEmail';
import { formatPaystackChannelLabel, resolveOrderPaymentReference } from './utils/paymentReceipts';
import {
  parseNotificationTarget,
  type ChatAttachment,
  type ParsedNotificationTarget,
} from './utils/notificationAndChat';
import {
  CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT,
  DEFAULT_CRYPTO_SETTINGS,
  DEFAULT_CRYPTO_TRANSFER_FEE_USDT,
  DEFAULT_USDT_NGN_RATE,
  calculateCryptoCheckoutBreakdown,
  convertNgnToUsdt,
  formatUsdt,
  getActiveCryptoWallets,
  getEnabledWithdrawalUsdtNetworks,
  normalizeCryptoSettings,
  sanitizeCryptoSettingsForPublic,
  type CryptoSettings,
  type PublicCryptoSettings,
} from './utils/cryptoPayments';
import {
  ANNOUNCEMENT_AUDIENCE_OPTIONS,
  formatAnnouncementAudienceLabel,
  isAnnouncementActive,
  type MarketplaceAnnouncement,
} from './utils/announcements';
import {
  ArrowLeft, ArrowRight, Award, BarChart3, Bell, BookOpen, Briefcase, Building2, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  Code2, Coins, Copy, Download, Droplets, ExternalLink, Eye, FileArchive, FileText, Film, Globe, GraduationCap, Headphones, Heart, History, Home, Laptop, LayoutDashboard,
  Lock, LogIn, LogOut, MapPin, Megaphone, Menu, MessageCircle, MessageSquare, Package,
  PlayCircle, Plus, Rocket, Search, Share2, ShieldCheck, Shirt, ShoppingBag, Star, Store, Tag,
  Trash2, TrendingUp, Truck, UploadCloud, UserRound, Users, Utensils, Wallet, X, Zap
} from 'lucide-react';
import { SocialPlatformIcon } from './components/SocialPlatformIcon';
import {
  formatCategorySpecEntries,
  summarizeCategorySpecsLine,
  type CategorySpecsRecord,
} from './utils/categoryListingDetails';
import {
  CRYPTO_WITHDRAWAL_MAX_USDT,
  CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT,
  CUSTOMER_NGN_WITHDRAWAL_FEE,
  CUSTOMER_NGN_WITHDRAWAL_MAX,
  VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT,
  VENDOR_NGN_WITHDRAWAL_FEE,
} from './utils/withdrawalRules';
import {
  formatDigitalFileSize,
  getDefaultDigitalProductType,
  getDigitalKindLabel,
  getDigitalProductSummaryLine,
  isDigitalCategory,
  resolveDigitalProductType,
  type DigitalAssetRecord,
  type DigitalProductType,
  type OrderDigitalProductBundle,
  type PublicDigitalAssetMeta,
} from './utils/digitalDelivery';
import {
  POPULAR_SOCIAL_PLATFORMS,
  createDefaultSocialMediaDetails,
  getSocialHealthLabel,
  getSocialListingTypeLabel,
  getSocialPlatformMeta,
  sanitizeSocialAccountUrl,
  summarizeSocialMediaBadge,
  validateSocialMediaListingForPublish,
  type SocialMediaListingDetails,
} from './utils/socialMediaListing';
import { peekFileHeaderBytes, readFileToBase64 } from './utils/fileBase64';
import {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_VIDEO_BYTES,
  classifyProductMediaFile,
} from './utils/mediaUpload';
import { PRIVACY_POLICY_META, isPrivacyPolicyPath } from './utils/privacyPolicy';
import { TERMS_OF_SERVICE_META, isTermsOfServicePath } from './utils/termsOfService';

const AuthPage = lazy(() => import('./components/AuthPage').then(m => ({ default: m.AuthPage })));
const AdminInviteAcceptView = lazy(() => import('./components/AdminInviteAcceptView').then(m => ({ default: m.AdminInviteAcceptView })));
const AdminOwnerControlCenter = lazy(() => import('./components/AdminOwnerControlCenter').then(m => ({ default: m.AdminOwnerControlCenter })));
const AdminManagementConsole = lazy(() => import('./components/AdminManagementConsole').then(m => ({ default: m.AdminManagementConsole })));
const AdminNotificationsCenter = lazy(() => import('./components/AdminNotificationsCenter').then(m => ({ default: m.AdminNotificationsCenter })));
const PropertiesPage = lazy(() => import('./components/PropertiesPage').then(m => ({ default: m.PropertiesPage })));
const UserProfilePage = lazy(() => import('./components/UserProfilePage').then(m => ({ default: m.UserProfilePage })));
const CustomerWalletWorkspace = lazy(() => import('./components/CustomerWalletWorkspace').then(m => ({ default: m.CustomerWalletWorkspace })));
const NetlifyContactForm = lazy(() => import('./components/NetlifyContactForm').then(m => ({ default: m.NetlifyContactForm })));
const AdminProfitCalendar = lazy(() => import('./components/AdminProfitCalendar').then(m => ({ default: m.AdminProfitCalendar })));
const AdminOrderRow = lazy(() => import('./components/AdminOrderRow').then(m => ({ default: m.AdminOrderRow })));
const AdminOrderDetailsModal = lazy(() => import('./components/AdminOrderDetailsModal').then(m => ({ default: m.AdminOrderDetailsModal })));
const VendorDashboard = lazy(() => import('./components/VendorDashboard').then(m => ({ default: m.VendorDashboard })));
const AffiliateDashboard = lazy(() => import('./components/AffiliateDashboard').then(m => ({ default: m.AffiliateDashboard })));
const OrderHistoryChart = lazy(() => import('./components/OrderHistoryChart').then(m => ({ default: m.OrderHistoryChart })));
const ShopDirectoryPage = lazy(() => import('./components/ShopDirectoryView').then(m => ({ default: m.ShopDirectoryPage })));
const ShopStorefrontPage = lazy(() => import('./components/ShopDirectoryView').then(m => ({ default: m.ShopStorefrontPage })));
const AdminVerificationQueue = lazy(() => import('./components/AdminVerificationQueue').then(m => ({ default: m.AdminVerificationQueue })));
const AdminBoostQueue = lazy(() => import('./components/AdminBoostQueue').then(m => ({ default: m.AdminBoostQueue })));
const AnnouncementBoard = lazy(() => import('./components/AnnouncementBoard').then(m => ({ default: m.AnnouncementBoard })));
const AdminCryptoPanel = lazy(() => import('./components/AdminCryptoPanel').then(m => ({ default: m.AdminCryptoPanel })));
const CryptoTxVerificationTracker = lazy(() => import('./components/CryptoTxVerificationTracker').then(m => ({ default: m.CryptoTxVerificationTracker })));
const CryptoWalletQrPanel = lazy(() => import('./components/CryptoWalletQrPanel').then(m => ({ default: m.CryptoWalletQrPanel })));
const AdminSendGridPanel = lazy(() => import('./components/AdminSendGridPanel').then(m => ({ default: m.AdminSendGridPanel })));
const AdminPaystackPanel = lazy(() => import('./components/AdminPaystackPanel').then(m => ({ default: m.AdminPaystackPanel })));
const DirectChatModal = lazy(() => import('./components/DirectChatModal').then(m => ({ default: m.DirectChatModal })));
const DigitalAssetsEditor = lazy(() => import('./components/DigitalAssetsEditor').then(m => ({ default: m.DigitalAssetsEditor })));
const CustomerDigitalDownloadsBlock = lazy(() => import('./components/CustomerDigitalDelivery').then(m => ({ default: m.CustomerDigitalDownloadsBlock })));
const DigitalPurchaseSuccessModal = lazy(() => import('./components/CustomerDigitalDelivery').then(m => ({ default: m.DigitalPurchaseSuccessModal })));
const SocialMediaListingEditor = lazy(() => import('./components/SocialMediaListingEditor').then(m => ({ default: m.SocialMediaListingEditor })));
const CategorySpecsEditor = lazy(() => import('./components/CategorySpecsEditor').then(m => ({ default: m.CategorySpecsEditor })));
const ProductMediaPicker = lazy(() => import('./components/ProductMediaPicker').then(m => ({ default: m.ProductMediaPicker })));
const PrivacyPolicyPage = lazy(() => import('./components/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsOfServicePage = lazy(() => import('./components/TermsOfServicePage').then(m => ({ default: m.TermsOfServicePage })));

const isFulfilledOrderStatus = (status?: string) =>
  ['Completed', 'Cancelled', 'Refunded', 'Returned'].includes(String(status || ''));

type User = {
  userId: string;
  email?: string;
  name?: string;
  picture?: string;
  role?: string;
  isAdmin?: boolean;
  isPrimaryOwner?: boolean;
  adminId?: string;
  adminRoleId?: string;
  adminRoleName?: string;
  sessionVersion?: number;
  adminProfile?: ResolvedAdminContext;
  supabaseAuthId?: string;
  redirectTo?: string;
};
type Media = { path: string; url: string; type: 'image' | 'video' };
type Product = {
  id: string; name: string; category: string; price: number; description: string;
  tag: string; images: string[]; videos: string[]; imagePaths?: string[]; videoPaths?: string[]; stock: number;
  options: string[]; vendorId: string; vendorName: string; vendorVerified?: boolean; vendorVerificationTier?: string; vendorBadgeScope?: string; status: string; affiliateCommissionPercent?: number; marketplaceCommissionPercent?: number;
  standardPrice?: number; discountPrice?: number; discountPercent?: number; discountActive?: boolean; discountStartAt?: string; discountEndAt?: string;
  averageRating?: number; reviewCount?: number;
  isDigital?: boolean;
  digitalProductType?: DigitalProductType;
  digitalDeliveryNote?: string;
  digitalAssets?: DigitalAssetRecord[];
  digitalAssetsMeta?: PublicDigitalAssetMeta[];
  socialMediaDetails?: SocialMediaListingDetails;
  categorySpecs?: CategorySpecsRecord;
  isBoosted?: boolean;
  boostId?: string;
  boostTier?: string;
  boostTierName?: string;
  boostPriorityRank?: number;
  boostExpiresAt?: string;
  createdAt?: string;
};
type Vendor = VendorAccount;
type MarketSettings = {
  customerTransferFee: number;
  withdrawalFee: number;
  customerWithdrawalFee?: number;
  customerNairaMaxWithdrawal?: number;
  vendorCryptoWithdrawalFeeUsdt?: number;
  customerCryptoWithdrawalFeeUsdt?: number;
  cryptoWithdrawalMaxUsdt?: number;
  walletFundingFee: number;
  commissionPercent: number;
  cashbackPercent: number;
};
type Order = AdminOrderRecord;
type ProductDraft = {
  id?: string; name: string; category: string; price: string; description: string;
  stock: string; tag: string; options: string; images: string[]; videos: string[]; affiliateCommissionPercent: string; marketplaceCommissionPercent: string;
  discountMode: string; discountValue: string; discountStartAt: string; discountEndAt: string;
  digitalProductType: DigitalProductType;
  digitalAssets: DigitalAssetRecord[];
  digitalDeliveryNote: string;
  socialMediaDetails?: SocialMediaListingDetails;
  categorySpecs?: CategorySpecsRecord;
};
const blankDraft: ProductDraft = { name: '', category: 'Digital Products', price: '', description: '', stock: '10', tag: 'New', options: '', images: [], videos: [], affiliateCommissionPercent: '5', marketplaceCommissionPercent: '', discountMode: 'none', discountValue: '', discountStartAt: '', discountEndAt: '', digitalProductType: 'ebook', digitalAssets: [], digitalDeliveryNote: '', socialMediaDetails: undefined, categorySpecs: undefined };
const categories = ['Digital Products', 'Electronics', 'Fashion', 'Beauty & Personal Care', 'Home & Living', 'Food & Groceries', 'Digital Courses', 'Social Media', 'Digital Services', 'Other'];
const heroSlides = [
  {
    eyebrow: '',
    title: '',
    highlight: 'Yakaji Digital Hub',
    ending: 'Premium International Marketplace',
    description: 'Shop Smart. Live Better.',
    button: 'Shop Now',
    category: 'All',
    action: 'shop',
    trust: ['100% Secure', 'Fast Delivery', 'Easy Return'],
    visualTitle: 'SHOP · SELL · GROW',
    visualSubtitle: 'Curated products from verified independent sellers',
    footnote: 'Trusted Marketplace',
    image: heroWomanBannerImg,
    fullBleedScene: true
  },
  {
    eyebrow: 'LEARN · BUILD · SUCCEED',
    title: 'Advance Your',
    highlight: 'Skills with',
    ending: 'Expert Courses',
    description: 'Master practical digital skills through structured video courses, AI workflows, and creator-led training programmes built for real-world results.',
    button: 'Explore Courses',
    category: 'Digital Courses',
    action: 'category',
    trust: ['Self-Paced Learning', 'Instant Delivery', 'Creator Verified'],
    visualTitle: 'LEARN · BUILD · ACHIEVE',
    visualSubtitle: 'Structured training from independent educators',
    footnote: 'Digital Academy',
    image: heroCoursesImg
  },
  {
    eyebrow: 'TOOLS FOR YOUR NEXT MOVE',
    title: 'Scale Your',
    highlight: 'Business with',
    ending: 'Digital Services',
    description: 'Source vetted creative, technical, and growth services—from brand templates and software to business registration and marketing support.',
    button: 'Discover Services',
    category: 'Digital Services',
    action: 'category',
    trust: ['Business Solutions', 'Skilled Specialists', 'Direct Vendor Chat'],
    visualTitle: 'CREATE · CONNECT · SCALE',
    visualSubtitle: 'Professional services tailored for modern teams',
    footnote: 'Service Providers',
    image: heroServicesImg
  },
  {
    eyebrow: 'SMART FINDS · GREAT VALUE',
    title: 'Explore',
    highlight: 'Seasonal Deals',
    ending: '& Best Value Offers',
    description: 'Compare verified vendor listings, apply marketplace coupons at checkout, and pay seamlessly via Wallet, Paystack, or Bank Transfer.',
    button: 'Shop Deals',
    category: 'All',
    action: 'shop',
    trust: ['Transparent Pricing', 'Flexible Checkout', '24/7 Live Support'],
    visualTitle: 'FIND · SAVE · ENJOY',
    visualSubtitle: 'Limited-time discounts across active storefronts',
    footnote: 'Marketplace Offers',
    image: heroDealsImg
  }
];
const money = (n: number) => new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n || 0);
const paymentStatusLabel = (status?: string) => formatPaymentStatusLabel(status);
const errorText = (e: unknown) => {
  const err = e as { response?: { data?: { error?: string; message?: string } }; message?: string };
  return err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Something went wrong. Please try again.';
};
async function fileToBase64(file: File): Promise<string> {
  return readFileToBase64(file);
}
const DEFAULT_MARKET_SETTINGS: MarketSettings = {
  customerTransferFee: 100,
  withdrawalFee: VENDOR_NGN_WITHDRAWAL_FEE,
  customerWithdrawalFee: CUSTOMER_NGN_WITHDRAWAL_FEE,
  customerNairaMaxWithdrawal: CUSTOMER_NGN_WITHDRAWAL_MAX,
  vendorCryptoWithdrawalFeeUsdt: VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT,
  customerCryptoWithdrawalFeeUsdt: CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT,
  cryptoWithdrawalMaxUsdt: CRYPTO_WITHDRAWAL_MAX_USDT,
  walletFundingFee: 100,
  commissionPercent: 8,
  cashbackPercent: 1,
};
function normalizeMarketSettings(next: unknown, prev?: MarketSettings): MarketSettings {
  const base = prev || DEFAULT_MARKET_SETTINGS;
  if (!next || typeof next !== 'object') return base;
  const obj = next as Partial<MarketSettings>;
  return {
    customerTransferFee: Number(obj.customerTransferFee ?? base.customerTransferFee ?? 100),
    withdrawalFee: VENDOR_NGN_WITHDRAWAL_FEE,
    customerWithdrawalFee: CUSTOMER_NGN_WITHDRAWAL_FEE,
    customerNairaMaxWithdrawal: CUSTOMER_NGN_WITHDRAWAL_MAX,
    vendorCryptoWithdrawalFeeUsdt: VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT,
    customerCryptoWithdrawalFeeUsdt: CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT,
    cryptoWithdrawalMaxUsdt: CRYPTO_WITHDRAWAL_MAX_USDT,
    walletFundingFee: Number(obj.walletFundingFee ?? base.walletFundingFee ?? 100),
    commissionPercent: Number(obj.commissionPercent ?? base.commissionPercent ?? 8),
    cashbackPercent: Number(obj.cashbackPercent ?? base.cashbackPercent ?? 1)
  };
}
function App() {
  const [user, setUser] = useState<User | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userNotifications, setUserNotifications] = useState<any[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatConversations, setChatConversations] = useState<any[]>([]);
  const [activeChatId, setActiveChatId] = useState('');
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const chatOpenRef = useRef(false);
  chatOpenRef.current = chatOpen;
  const activeChatIdRef = useRef('');
  activeChatIdRef.current = activeChatId;
  const [announcement, setAnnouncement] = useState({ title: '', message: '', audience: 'all' });
  const [announcementHistory, setAnnouncementHistory] = useState<any[]>([]);
  const [initialCatalogBootstrap] = useState(() => {
    const win = typeof window !== 'undefined'
      ? (window as Window & { __YAKAJI_INITIAL_CATALOG__?: unknown }).__YAKAJI_INITIAL_CATALOG__
      : undefined;
    const storage = typeof localStorage !== 'undefined' ? localStorage : null;
    const resolved = resolveInitialCatalogState<Product, PublicShop>({
      windowBootstrap: win,
      cachedCatalog: readCachedCatalog<Product, PublicShop>(storage),
    });
    const hasFreshWindowPayload = Boolean(
      win &&
        typeof win === 'object' &&
        Array.isArray((win as { products?: unknown[] }).products) &&
        'publicSettings' in win &&
        'paystackStatus' in win
    );
    return { ...resolved, hasFreshWindowPayload };
  });
  const initialPaystackStatus = (initialCatalogBootstrap.paystackStatus as PaystackStatusSummary | null) || null;
  const initialPaystackReady = Boolean(initialPaystackStatus?.paystackConfigured && initialPaystackStatus?.paystackValid);
  const [marketAnnouncements, setMarketAnnouncements] = useState<MarketplaceAnnouncement[]>(() =>
    Array.isArray(initialCatalogBootstrap.announcements)
      ? (initialCatalogBootstrap.announcements as unknown as MarketplaceAnnouncement[])
      : []
  );
  const [dismissedAnnouncementIds, setDismissedAnnouncementIds] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('yakaji-dismissed-announcements') || '[]');
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });
  const [dismissAnnouncementBusyId, setDismissAnnouncementBusyId] = useState('');
  const [cancellingAnnouncementId, setCancellingAnnouncementId] = useState('');
  const [vendorAnnouncements, setVendorAnnouncements] = useState<any[]>([]);
  const [vendorFollowerCount, setVendorFollowerCount] = useState(0);
  const [vendorAnnouncementForm, setVendorAnnouncementForm] = useState({ title: '', message: '' });
  const [vendorAnnouncementBusy, setVendorAnnouncementBusy] = useState(false);
  const [cancellingVendorAnnouncementId, setCancellingVendorAnnouncementId] = useState('');
  const [cryptoSettings, setCryptoSettings] = useState<CryptoSettings>(DEFAULT_CRYPTO_SETTINGS);
  const [publicCrypto, setPublicCrypto] = useState<PublicCryptoSettings>(() =>
    initialCatalogBootstrap.publicCrypto ? normalizeCryptoSettings(initialCatalogBootstrap.publicCrypto) : DEFAULT_CRYPTO_SETTINGS
  );
  const [cryptoSettingsBusy, setCryptoSettingsBusy] = useState(false);
  const [cryptoRateSyncBusy, setCryptoRateSyncBusy] = useState(false);
  const [submittingCryptoTxOrderId, setSubmittingCryptoTxOrderId] = useState('');
  const [cryptoWalletId, setCryptoWalletId] = useState(() => {
    const crypto = initialCatalogBootstrap.publicCrypto ? normalizeCryptoSettings(initialCatalogBootstrap.publicCrypto) : DEFAULT_CRYPTO_SETTINGS;
    return getActiveCryptoWallets(crypto)[0]?.id || '';
  });
  const [cryptoTxHash, setCryptoTxHash] = useState('');
  const [cryptoPaymentOrder, setCryptoPaymentOrder] = useState<{
    orderNumber: string;
    total: number;
    coin: string;
    symbol: string;
    network: string;
    address: string;
    instructions?: string;
    txHash?: string;
    usdtNgnRate: number;
    itemsUsdt: number;
    transferFeeUsdt: number;
    transferFeeNgn: number;
    totalUsdt: number;
  } | null>(null);
  const [products, setProducts] = useState<Product[]>(() => initialCatalogBootstrap.products);
  const [catalogReady, setCatalogReady] = useState<boolean>(() => initialCatalogBootstrap.hasPreloadedProducts);
  const [recentlyAddedIds, setRecentlyAddedIds] = useState<Record<string, boolean>>({});
  const addedTimersRef = useRef<Record<string, number>>({});
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [vendorReports, setVendorReports] = useState<any>(null);
  const [adminAnalytics, setAdminAnalytics] = useState<any>(null);
  const [settings, setSettings] = useState<MarketSettings>(() =>
    normalizeMarketSettings(initialCatalogBootstrap.publicSettings, DEFAULT_MARKET_SETTINGS)
  );
  const [wallet,setWallet]=useState<any>(null);
  const [walletSummary,setWalletSummary]=useState<any>(null);
  const [walletTab, setWalletTab] = useState<WalletWorkspaceTab>('overview');
  const [walletTopupAmount,setWalletTopupAmount]=useState('');
  const [walletTopupMethod,setWalletTopupMethod]=useState(() => initialPaystackReady ? 'Paystack' : 'Bank transfer');
  const [walletTopupEmail,setWalletTopupEmail]=useState('');
  const [walletTopupCryptoWalletId,setWalletTopupCryptoWalletId]=useState('');
  const [walletTopupCryptoTxHash,setWalletTopupCryptoTxHash]=useState('');
  const [walletCryptoTxDrafts,setWalletCryptoTxDrafts]=useState<Record<string,string>>({});
  const [walletCryptoTxBusyId,setWalletCryptoTxBusyId]=useState('');
  const [walletTopupBusy,setWalletTopupBusy]=useState(false);
  const [customerWithdrawalBusy,setCustomerWithdrawalBusy]=useState(false);
  const [walletTransferDetails,setWalletTransferDetails]=useState<{reference:string;amount:number;fee:number;total:number}|null>(null);
  const [walletCryptoDetails,setWalletCryptoDetails]=useState<{
    topupId:string;reference:string;amount:number;coin:string;symbol:string;network:string;address:string;instructions?:string;txHash?:string;usdtNgnRate:number;depositUsdt:number;feeUsdt:number;feeNgn:number;totalUsdt:number;totalNgn:number;
  }|null>(null);
  const [walletTopups,setWalletTopups]=useState<any[]>([]);
  const [customerWithdrawals,setCustomerWithdrawals]=useState<any[]>([]);
  const [customerWithdrawalForm,setCustomerWithdrawalForm]=useState<{
    withdrawMethod:'bank'|'crypto';amount:string;amountUsdt:string;bankName:string;accountNumber:string;accountName:string;cryptoCoin:string;cryptoSymbol:string;cryptoNetwork:string;cryptoAddress:string;cryptoMemo:string;
  }>({withdrawMethod:'bank',amount:'',amountUsdt:'',bankName:'',accountNumber:'',accountName:'',cryptoCoin:'Tether USD',cryptoSymbol:'USDT',cryptoNetwork:'TRC-20 (Tron)',cryptoAddress:'',cryptoMemo:''});
  const [vendorCreditForm,setVendorCreditForm]=useState({vendorId:'',amount:''});
  const [customerCreditForm,setCustomerCreditForm]=useState({customerId:'',amount:''});
  const [withdrawForm,setWithdrawForm]=useState<VendorWithdrawFormState>({withdrawMethod:'bank',amount:'',amountUsdt:'',bankName:'',accountNumber:'',accountName:'',cryptoCoin:'Tether USD',cryptoSymbol:'USDT',cryptoNetwork:'TRC-20 (Tron)',cryptoAddress:'',cryptoMemo:''});
  const [withdrawals,setWithdrawals]=useState<any[]>([]);
  const [adminUsers,setAdminUsers]=useState<any[]>([]);
  const [affiliateData,setAffiliateData]=useState<any>({affiliates:[],commissions:[],withdrawals:[],summary:{}});
  const [profile,setProfile]=useState<any>(null);
  const [avatarFile,setAvatarFile]=useState<File|null>(null);
  const [selectedProduct,setSelectedProduct]=useState<Product|null>(null);
  const deepLinkRequestRef = useRef('');
  const [selectedProductOption,setSelectedProductOption]=useState('');
  const [selectedImageIndex,setSelectedImageIndex]=useState(0);

  const [photoViewerOpen,setPhotoViewerOpen]=useState(false);
  const [touchStartX,setTouchStartX]=useState<number|null>(null);
  const [reviewSubmitting,setReviewSubmitting]=useState(false);
  const [detailQuantity,setDetailQuantity]=useState(1);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'day' | 'week' | 'month' | 'year'>('day');
  const [vendor, setVendor] = useState<Vendor | null>(null);
  const [shops, setShops] = useState<PublicShop[]>(() => initialCatalogBootstrap.shops);
  const [shopsLoading, setShopsLoading] = useState(false);
  const [followedShopIds, setFollowedShopIds] = useState<string[]>(() =>
    initialCatalogBootstrap.shops.filter(item => item.isFollowed).map(item => item.id)
  );
  const [followBusyId, setFollowBusyId] = useState('');
  const [shopsInitialMode, setShopsInitialMode] = useState<'all' | 'following'>('all');
  const [activeShopId, setActiveShopId] = useState('');
  const [activeShopDetail, setActiveShopDetail] = useState<PublicShop | null>(null);
  const [activeShopProducts, setActiveShopProducts] = useState<Product[]>([]);
  const [activeShopLoading, setActiveShopLoading] = useState(false);
  const [shopMediaBusy, setShopMediaBusy] = useState<'' | 'icon' | 'cover' | 'profile'>('');
  const [vendorVerification, setVendorVerification] = useState<VendorVerificationRecord | null>(null);
  const [vendorVerifyPaystackReady, setVendorVerifyPaystackReady] = useState(false);
  const [vendorVerificationBusy, setVendorVerificationBusy] = useState(false);
  const [vendorVerificationDocBusy, setVendorVerificationDocBusy] = useState<'' | 'cac' | 'national_id'>('');
  const [vendorRequestedTab, setVendorRequestedTab] = useState<VendorTab | ''>('');
  const [vendorBoosts, setVendorBoosts] = useState<ProductBoostRecord[]>([]);
  const [vendorBoostWalletBalance, setVendorBoostWalletBalance] = useState(0);
  const [vendorBoostBusy, setVendorBoostBusy] = useState(false);
  const [adminVerifications, setAdminVerifications] = useState<AdminVerificationRow[]>([]);
  const [adminVerifyBusy, setAdminVerifyBusy] = useState(false);
  const [adminBoosts, setAdminBoosts] = useState<AdminBoostRow[]>([]);
  const [adminBoostBusy, setAdminBoostBusy] = useState(false);
  const trackedBoostImpressionsRef = useRef<Set<string>>(new Set());
  const [vendorProfileForm, setVendorProfileForm] = useState<VendorProfileFormState>({
    shopName: '',
    phone: '',
    whatsapp: '',
    tagline: '',
    specialty: '',
    location: '',
    city: '',
    state: '',
    description: '',
    returnPolicy: '',
  });
  const [page, setPage] = useState<'home' | 'catalog' | 'category' | 'properties' | 'shops' | 'shop' | 'vendor' | 'admin' | 'admin-history' | 'admin-invite' | 'profile' | 'wallet' | 'support' | 'privacy' | 'terms' | 'orders' | 'affiliate' | 'login' | 'signup' | 'reset-password'>('home');
  const [adminProfile, setAdminProfile] = useState<ResolvedAdminContext | null>(null);
  const [inviteToken, setInviteToken] = useState('');
  const [multiAdminTab, setMultiAdminTab] = useState<MultiAdminTab>('all');
  const [adminWorkspace, setAdminWorkspace] = useState<AdminWorkspaceId>('overview');
  const [ownerControlRefreshKey, setOwnerControlRefreshKey] = useState(0);
  const [properties, setProperties] = useState<PropertyRecord[]>([]);
  const [likedPropertyIds, setLikedPropertyIds] = useState<string[]>([]);
  const [propertiesLoading, setPropertiesLoading] = useState(false);
  const [profileLikedProperties, setProfileLikedProperties] = useState<PropertyRecord[]>([]);
  const [profileListedProperties, setProfileListedProperties] = useState<PropertyRecord[]>([]);
  const [profilePropertiesLoading, setProfilePropertiesLoading] = useState(false);
  const [propertyBusyId, setPropertyBusyId] = useState('');
  const [openCreatePropertyOnMount, setOpenCreatePropertyOnMount] = useState(false);
  const [recoveryTokens, setRecoveryTokens] = useState<RecoveryTokens | null>(null);
  const [recoveryResolving, setRecoveryResolving] = useState(false);
  const [authRouteError, setAuthRouteError] = useState('');
  const [authRouteNotice, setAuthRouteNotice] = useState('');
  const [adminSupportCollapsed, setAdminSupportCollapsed] = useState(false);
  const [adminSupportFilter, setAdminSupportFilter] = useState<'all' | 'waiting' | 'human' | 'active' | 'closed'>('all');
  const supportAdminMessagesRef = useRef<HTMLDivElement | null>(null);
  const [adminOrderSearch, setAdminOrderSearch] = useState('');
  const [adminOrderFilter, setAdminOrderFilter] = useState<'all' | 'New' | 'processing' | 'delivery' | 'unpaid'>('all');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [bulkOrderStatus, setBulkOrderStatus] = useState<string>('Ready for Shipping');
  const [bulkOrderBusy, setBulkOrderBusy] = useState(false);
  const selectAllOrdersCheckboxRef = useRef<HTMLInputElement | null>(null);
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({});
  const [expandedPaymentIds, setExpandedPaymentIds] = useState<Record<string, boolean>>({});
  const [showPaidInPayments, setShowPaidInPayments] = useState(false);
  const [adminHistorySearch, setAdminHistorySearch] = useState('');
  const [adminHistoryStatus, setAdminHistoryStatus] = useState<'all' | 'Completed' | 'Cancelled' | 'Refunded' | 'Returned'>('all');
  const [adminHistoryFrom, setAdminHistoryFrom] = useState('');
  const [adminHistoryTo, setAdminHistoryTo] = useState('');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [detailOrderId, setDetailOrderId] = useState('');
  const [detailOrderFallback, setDetailOrderFallback] = useState<Order | null>(null);
  const [emailStatus, setEmailStatus] = useState<AdminEmailStatusData | null>(null);
  const [resendingOrderId, setResendingOrderId] = useState<string | null>(null);
  const [adminSecurity, setAdminSecurity] = useState<{ ownerEmail?: string; hasEnvOverride?: boolean; hasSavedHash?: boolean; lastLoginAt?: string | null; serverlessMode?: boolean; hasPersistentSessionSecret?: boolean; supabasePrimaryReady?: boolean } | null>(null);
  const [adminPwForm, setAdminPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [adminPwBusy, setAdminPwBusy] = useState(false);
  const [adminBackups, setAdminBackups] = useState<Array<{ id: string; backupType: string; status: string; verified: boolean; checksumSha256: string; recordCount: number; retentionDays: number; createdAt: string }>>([]);
  const [backupBusy, setBackupBusy] = useState(false);
  const [activeCategorySlug, setActiveCategorySlug] = useState('digital-products');
  const [socialPlatformFilter, setSocialPlatformFilter] = useState<string>('all');
  const [affiliateApplication, setAffiliateApplication] = useState<any>(null);
  const [affiliateDashboard, setAffiliateDashboard] = useState<any>({ commissions: [], withdrawals: [], summary: {} });
  const [affiliateTransfer, setAffiliateTransfer] = useState<any>(null);
  const [affiliateCryptoDetails, setAffiliateCryptoDetails] = useState<any>(null);
  const [affiliateCryptoTxHash, setAffiliateCryptoTxHash] = useState('');
  const [affiliateForm, setAffiliateForm] = useState({ fullName: '', phone: '', whatsapp: '', address: '', city: '', state: '', socialHandle: '', promotionMethod: 'WhatsApp and social media', paymentMethod: 'Wallet', cryptoWalletId: '', cryptoTxHash: '' });
  const [affiliateProducts, setAffiliateProducts] = useState<Product[]>([]);
  const [affiliateWithdrawForm, setAffiliateWithdrawForm] = useState({ amount: '', bankName: '', accountNumber: '', accountName: '' });
  const [affiliateWithdrawBusy, setAffiliateWithdrawBusy] = useState(false);
  const [category, setCategory] = useState('All');
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroTouchStart, setHeroTouchStart] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [allCategoriesOpen, setAllCategoriesOpen] = useState(false);
  const navCatWrapRef = useRef<HTMLDivElement | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showDiscountedOnly, setShowDiscountedOnly] = useState(false);
  const [homeCuratedTab, setHomeCuratedTab] = useState<'bestSellers' | 'recentlyAdded' | 'recommended'>('bestSellers');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('yakaji-market-favorites') || '[]'); }
    catch { return []; }
  });
  const [cart, setCart] = useState<Array<{ product: Product; quantity: number; option: string }>>([]);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [vendorCoupons, setVendorCoupons] = useState<any[]>([]);
  const [adminCoupons, setAdminCoupons] = useState<any[]>([]);
  const [adminCouponDraft, setAdminCouponDraft] = useState({ code: '', discountType: 'percentage', discountValue: '10', productIds: [] as string[], minOrderAmount: '', maxDiscount: '', usageLimit: '0', startsAt: '', expiresAt: '' });
  const [couponDraft, setCouponDraft] = useState({ code: '', discountType: 'percentage', discountValue: '10', productIds: [] as string[], minOrderAmount: '', maxDiscount: '', usageLimit: '0', startsAt: '', expiresAt: '' });
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [manualTransferOrder, setManualTransferOrder] = useState<{orderNumber:string;total:number;creditAmount?:number;fee?:number}|null>(null);
  const [paystackReady, setPaystackReady] = useState(() => initialPaystackReady);
  const [paystackMode, setPaystackMode] = useState(() => String(initialPaystackStatus?.mode || ''));
  const [paystackStatus, setPaystackStatus] = useState<PaystackStatusSummary | null>(() => initialPaystackStatus);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [customerOrdersLoading, setCustomerOrdersLoading] = useState(false);
  const [emailDeliveryConfigured, setEmailDeliveryConfigured] = useState<boolean | undefined>(undefined);
  const [digitalSuccessOrder, setDigitalSuccessOrder] = useState<{
    orderId: string;
    orderNumber: string;
    email?: string;
    digitalDownloads: OrderDigitalProductBundle[];
    digitalAccessToken?: string;
    autoEmailSent?: boolean;
    autoEmailedTo?: string;
    autoAttachedCount?: number;
    autoEmailError?: string;
    emailServiceConfigured?: boolean;
  } | null>(null);
  const [highlightedOrderId, setHighlightedOrderId] = useState('');
  const notificationDeepLinkHandledRef = useRef(false);
  const [supportConversation, setSupportConversation] = useState('');
  const supportConversationRef = useRef('');
  supportConversationRef.current = supportConversation;
  const [supportStatus, setSupportStatus] = useState<any>({ online: true, offlineMessage: '' });
  const [supportAdminSettings, setSupportAdminSettings] = useState<any>({ online: true, maxConcurrent: 1, offlineMessage: 'Live support is currently offline. Leave a message and our team will reply, or use WhatsApp or email.' });
  const supportSocketRef = useRef<any>(null);
  const [supportMessages, setSupportMessages] = useState<any[]>([]);
  const [supportDraft, setSupportDraft] = useState('');
  const [supportConversations, setSupportConversations] = useState<any[]>([]);
  const [activeSupportConversation, setActiveSupportConversation] = useState('');
  const [adminReply, setAdminReply] = useState('');
  const [productReviews, setProductReviews] = useState<any[]>([]);
  const [reviewAverage, setReviewAverage] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [adminUserSearch, setAdminUserSearch] = useState('');
  const [adminUserFilter, setAdminUserFilter] = useState<'all' | 'customers' | 'vendors' | 'affiliates'>('all');
  const [expandedUserIds, setExpandedUserIds] = useState<Record<string, boolean>>({});
  const [adminUserPwDrafts, setAdminUserPwDrafts] = useState<Record<string, string>>({});
  const [adminUserPwBusyId, setAdminUserPwBusyId] = useState('');
  const [adminUserResetCodes, setAdminUserResetCodes] = useState<Record<string, { code: string; expiresAt: string; emailed: boolean }>>({});
  const detailGalleryImages = selectedProduct
    ? [
        ...(selectedProduct.images || []),
        ...((selectedProduct.socialMediaDetails?.screenshots || []).filter(
          (url) => !(selectedProduct.images || []).includes(url)
        )),
      ]
    : [];
  const photoCount = detailGalleryImages.length;
  const activePhoto = detailGalleryImages[selectedImageIndex] || '';
  const [draft, setDraft] = useState<ProductDraft>(blankDraft);
  const [editing, setEditing] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [customer, setCustomer] = useState({ name: '', phone: '', email: '', address: '', paymentMethod: initialPaystackReady ? 'Paystack' : 'Bank transfer' });
  const [shopForm, setShopForm] = useState({ shopName: '', phone: '', description: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const isPrimaryOwner = Boolean(
    adminProfile?.isPrimaryOwner ||
    user?.isPrimaryOwner ||
    user?.email?.toLowerCase() === PRIMARY_OWNER_EMAIL
  );
  const isAdmin = Boolean(
    isPrimaryOwner ||
    (adminProfile ? adminProfile.isAdmin && adminProfile.status === 'active' : user?.isAdmin)
  );
  function canAdmin(category: PermissionCategory, action: PermissionAction = 'view'): boolean {
    if (!isAdmin) return false;
    if (isPrimaryOwner) return true;
    const effective = adminProfile || user?.adminProfile || null;
    if (!effective) return false;
    return hasPermission(effective, category, action);
  }
  const adminWorkspacePerms = useMemo(
    () => createAdminWorkspaceChecker(isPrimaryOwner, adminProfile || user?.adminProfile || null),
    [isPrimaryOwner, adminProfile, user?.adminProfile]
  );
  const visibleAdminWorkspaces = useMemo(
    () => getVisibleAdminWorkspaces(adminWorkspacePerms),
    [adminWorkspacePerms]
  );
  const activeAdminWorkspace: AdminWorkspaceId = useMemo(() => {
    if (visibleAdminWorkspaces.some((w) => w.id === adminWorkspace)) {
      return adminWorkspace;
    }
    return visibleAdminWorkspaces[0]?.id || 'overview';
  }, [visibleAdminWorkspaces, adminWorkspace]);

  function switchAdminWorkspace(wsId: AdminWorkspaceId, scrollToId?: string) {
    setAdminWorkspace(wsId);
    if (scrollToId) {
      window.setTimeout(() => {
        document.getElementById(scrollToId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function jumpToAdminSection(sectionOrHash: string) {
    const clean = String(sectionOrHash || '').replace(/^#/, '');
    const targetWs = resolveWorkspaceForAdminTarget(clean, adminWorkspacePerms);
    setAdminWorkspace(targetWs);
    if (clean) scrollToElementSoon(clean);
  }
  async function refreshMyAdminProfile(): Promise<ResolvedAdminContext | null> {
    try {
      const res = await multiAdminApi.getMe();
      const next = res.data?.adminProfile || null;
      setAdminProfile(next);
      return next;
    } catch {
      return adminProfile || user?.adminProfile || null;
    }
  }
  const supportDictation = useSpeechDictation({
    value: supportDraft,
    onChange: setSupportDraft,
    disabled: page !== 'support' || !supportConversation || supportStatus.conversation?.status === 'closed',
    maxLength: 1500,
    onError: (msg) => setError(msg),
  });
  const adminSupportDictation = useSpeechDictation({
    value: adminReply,
    onChange: setAdminReply,
    disabled: page !== 'admin' || !activeSupportConversation,
    maxLength: 1500,
    onError: (msg) => setError(msg),
  });

  function markImageFailed(key: string) {
    setFailedImages(current => (current[key] ? current : { ...current, [key]: true }));
  }
  function pushCleanPath(pathname: string) {
    const url = new URL(window.location.href);
    url.pathname = pathname;
    url.search = '';
    url.hash = '';
    window.history.pushState({}, '', url.pathname);
  }
  function navigateHome() {
    setCategory('All');
    setShowFavoritesOnly(false);
    setShowDiscountedOnly(false);
    setPage('home');
    setMobileMenuOpen(false);
    setAllCategoriesOpen(false);
    if (window.location.pathname !== '/') pushCleanPath('/');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigateCatalog(opts?: { sort?: string; favoritesOnly?: boolean; categoryFilter?: string; discountedOnly?: boolean }) {
    setCategory(opts?.categoryFilter ?? 'All');
    setSocialPlatformFilter('all');
    setShowFavoritesOnly(Boolean(opts?.favoritesOnly));
    setShowDiscountedOnly(Boolean(opts?.discountedOnly));
    if (opts?.sort) setSortBy(opts.sort);
    setPage('catalog');
    setMobileMenuOpen(false);
    setAllCategoriesOpen(false);
    if (window.location.pathname !== '/catalog') pushCleanPath('/catalog');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigateCategory(catNameOrSlug: string) {
    const meta = resolveCategoryMeta(catNameOrSlug);
    setActiveCategorySlug(meta.slug);
    setCategory(meta.filterCategory);
    setSocialPlatformFilter('all');
    setShowFavoritesOnly(false);
    setShowDiscountedOnly(meta.slug === 'special-offers' ? false : false);
    setSortBy(meta.defaultSort || 'featured');
    setPage('category');
    setMobileMenuOpen(false);
    setAllCategoriesOpen(false);
    const targetPath = '/category/' + meta.slug;
    if (window.location.pathname !== targetPath) pushCleanPath(targetPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigateLogin() {
    setAuthRouteError('');
    setAuthRouteNotice('');
    setPage('login');
    setMobileMenuOpen(false);
    setAllCategoriesOpen(false);
    if (window.location.pathname !== '/login') pushCleanPath('/login');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigateSignup() {
    setAuthRouteError('');
    setAuthRouteNotice('');
    setPage('signup');
    setMobileMenuOpen(false);
    setAllCategoriesOpen(false);
    if (window.location.pathname !== '/signup') pushCleanPath('/signup');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigateProperties() {
    setPage('properties');
    setMobileMenuOpen(false);
    setAllCategoriesOpen(false);
    if (window.location.pathname !== '/properties') pushCleanPath('/properties');
    void loadProperties();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigatePrivacy() {
    setPage('privacy');
    setMobileMenuOpen(false);
    if (!isPrivacyPolicyPath(window.location.pathname)) {
      pushCleanPath(PRIVACY_POLICY_META.canonicalPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigateTerms() {
    setPage('terms');
    setMobileMenuOpen(false);
    if (!isTermsOfServicePath(window.location.pathname)) {
      pushCleanPath(TERMS_OF_SERVICE_META.canonicalPath);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function navigateListProperty() {
    if (!user || !user.supabaseAuthId) {
      requireAuthForPropertyAction('Sign in with your Supabase account to list a property.');
      return;
    }
    setOpenCreatePropertyOnMount(true);
    navigateProperties();
  }
  function requireAuthForPropertyAction(noticeMsg: string) {
    setAuthRouteError('');
    setAuthRouteNotice(noticeMsg);
    setPage('login');
    setMobileMenuOpen(false);
    if (window.location.pathname !== '/login') pushCleanPath('/login');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function syncVendorProfileForm(nextVendor: Vendor | null) {
    if (!nextVendor) {
      setVendorProfileForm({
        shopName: '',
        phone: '',
        whatsapp: '',
        tagline: '',
        specialty: '',
        location: '',
        city: '',
        state: '',
        description: '',
        returnPolicy: '',
      });
      return;
    }
    setVendorProfileForm({
      shopName: nextVendor.shopName || '',
      phone: nextVendor.phone || '',
      whatsapp: nextVendor.whatsapp || '',
      tagline: nextVendor.tagline || '',
      specialty: nextVendor.specialty || '',
      location: nextVendor.location || '',
      city: nextVendor.city || '',
      state: nextVendor.state || '',
      description: nextVendor.description || '',
      returnPolicy: nextVendor.returnPolicy || '',
    });
  }
  async function loadShops() {
    setShopsLoading(true);
    try {
      const r = await api.get('/api/shops');
      const nextShops = Array.isArray(r.data?.shops) ? (r.data.shops as PublicShop[]) : [];
      const nextFollowed = Array.isArray(r.data?.followedShopIds)
        ? (r.data.followedShopIds as string[])
        : nextShops.filter(s => s.isFollowed).map(s => s.id);
      setShops(nextShops);
      setFollowedShopIds(nextFollowed);
    } catch {
      /* public directory fallback */
    } finally {
      setShopsLoading(false);
    }
  }
  async function loadShopDetail(shopId: string, silent = false) {
    if (!shopId) return;
    if (!silent) setActiveShopLoading(true);
    try {
      const r = await api.get('/api/shops/' + encodeURIComponent(shopId));
      setActiveShopDetail((r.data?.shop as PublicShop) || null);
      setActiveShopProducts(Array.isArray(r.data?.products) ? (r.data.products as Product[]) : []);
    } catch (e) {
      if (!silent) {
        setActiveShopDetail(null);
        setActiveShopProducts([]);
        setError(errorText(e));
      }
    } finally {
      if (!silent) setActiveShopLoading(false);
    }
  }
  function navigateShops(mode: 'all' | 'following' = 'all') {
    setShopsInitialMode(mode);
    setPage('shops');
    setMobileMenuOpen(false);
    if (window.location.pathname !== '/shops') pushCleanPath('/shops');
    window.scrollTo({ top: 0, behavior: 'auto' });
    void loadShops();
  }
  function openPublicShop(shopId: string) {
    if (!shopId) return;
    const fromCache = shops.find(s => s.id === shopId) || null;
    const cachedProducts = approvedProducts.filter(p => p.vendorId === shopId);
    setActiveShopId(shopId);
    setActiveShopDetail(fromCache);
    setActiveShopProducts(cachedProducts);
    setSelectedProduct(null);
    setPage('shop');
    setMobileMenuOpen(false);
    const targetPath = '/shop/' + encodeURIComponent(shopId);
    if (window.location.pathname !== targetPath) pushCleanPath(targetPath);
    window.scrollTo({ top: 0, behavior: 'auto' });
    void loadShopDetail(shopId, Boolean(fromCache));
  }
  async function toggleFollowShop(shop: PublicShop) {
    if (!user) {
      flash('Please sign in to follow your favorite vendor shops.');
      await signIn('login');
      return;
    }
    const currentlyFollowed = followedShopIds.includes(shop.id) || shop.isFollowed;
    setFollowBusyId(shop.id);
    setError('');
    try {
      const r = currentlyFollowed
        ? await api.delete('/api/shops/' + encodeURIComponent(shop.id) + '/follow')
        : await api.post('/api/shops/' + encodeURIComponent(shop.id) + '/follow', {});
      const followed = Boolean(r.data?.followed);
      const followerCount = Number(r.data?.followerCount ?? (followed ? shop.followerCount + 1 : Math.max(0, shop.followerCount - 1)));
      setFollowedShopIds(current => {
        if (followed) return current.includes(shop.id) ? current : [...current, shop.id];
        return current.filter(id => id !== shop.id);
      });
      setShops(current =>
        current.map(item =>
          item.id === shop.id ? { ...item, isFollowed: followed, followerCount } : item
        )
      );
      setActiveShopDetail(current =>
        current && current.id === shop.id ? { ...current, isFollowed: followed, followerCount } : current
      );
      void loadMarketAnnouncements();
      flash(followed ? `You are now following ${shop.shopName}.` : `Unfollowed ${shop.shopName}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setFollowBusyId('');
    }
  }
  function copyShopLink(shop: PublicShop) {
    const link = `${window.location.origin}/shop/${encodeURIComponent(shop.id)}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(link).then(
        () => flash('Storefront link copied!'),
        () => window.prompt('Copy this storefront link:', link)
      );
    } else {
      window.prompt('Copy this storefront link:', link);
    }
  }
  function flash(message: string) { setNotice(message); window.setTimeout(() => setNotice(''), 4000); }
  async function loadMarketAnnouncements() {
    try {
      const r = await api.get('/api/announcements');
      const next = Array.isArray(r.data?.announcements)
        ? (r.data.announcements as MarketplaceAnnouncement[])
        : [];
      setMarketAnnouncements(next);
      if (Array.isArray(r.data?.dismissedIds) && r.data.dismissedIds.length) {
        setDismissedAnnouncementIds((current) => {
          const merged = [...new Set([...current, ...r.data.dismissedIds.map(String)])];
          localStorage.setItem('yakaji-dismissed-announcements', JSON.stringify(merged));
          return merged;
        });
      }
    } catch {
      /* announcement board is optional on offline startup */
    }
  }
  async function loadNotifications() {
    if (!user) return;
    try { const r = await api.get('/api/notifications'); setUserNotifications(r.data.notifications || []); setUnreadNotifications(Number(r.data.unreadCount || 0)); } catch { /* optional account feature */ }
  }
  async function openNotifications() { if (!user) { await signIn(); return; } await Promise.all([loadNotifications(), loadMarketAnnouncements()]); setNotificationsOpen(true); }
  function scrollToElementSoon(elementId: string) {
    if (!elementId) return;
    window.setTimeout(() => {
      document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 180);
  }
  async function navigateToParsedTarget(target: ParsedNotificationTarget) {
    if (target.destination === 'support') {
      if (target.conversationId) {
        window.history.replaceState(
          {},
          '',
          window.location.pathname + '?view=support&conversationId=' + encodeURIComponent(target.conversationId)
        );
      }
      setSupportConversation(target.conversationId);
      if (target.conversationId) {
        try {
          const thread = await api.get('/api/support/messages?conversationId=' + encodeURIComponent(target.conversationId));
          setSupportMessages(thread.data.messages || []);
          setSupportStatus((current: any) => ({ ...current, conversation: thread.data.conversation }));
        } catch (e) {
          setError(errorText(e));
        }
      }
      setPage('support');
      return;
    }
    if (target.destination === 'chat') {
      await openChatInbox(undefined, target.conversationId);
      return;
    }
    if (target.destination === 'orders') {
      setHighlightedOrderId(target.orderId);
      setPage('orders');
      await loadCustomerOrders();
      return;
    }
    if (target.destination === 'wallet') {
      await openWallet(target.section || undefined);
      if (target.section) scrollToElementSoon(target.section);
      return;
    }
    if (target.destination === 'vendor') {
      if (target.tab) setVendorRequestedTab(target.tab);
      await openVendor();
      return;
    }
    if (target.destination === 'affiliate') {
      await openAffiliate();
      return;
    }
    if (target.destination === 'admin-history') {
      if (isAdmin) {
        await openAdminOrderHistory();
      } else {
        navigateHome();
      }
      return;
    }
    if (target.destination === 'admin') {
      if (!isAdmin) {
        navigateHome();
        return;
      }
      await openAdmin(target.section || undefined);
      if (target.orderId) {
        let matched = orders.find((o) => o.id === target.orderId) || null;
        if (!matched) {
          try {
            const adminOrdersRes = await api.get('/api/admin/orders');
            const list = Array.isArray(adminOrdersRes.data?.orders) ? (adminOrdersRes.data.orders as Order[]) : [];
            if (list.length) setOrders(list);
            matched = list.find((o) => o.id === target.orderId) || null;
          } catch {
            /* fall back to section scroll */
          }
        }
        if (matched) {
          setDetailOrderFallback(matched);
          setDetailOrderId(matched.id);
        }
      }
      if (target.section) {
        setAdminWorkspace(resolveWorkspaceForAdminTarget(target.section, adminWorkspacePerms));
        scrollToElementSoon(target.section);
      }
      return;
    }
    if (target.destination === 'shop') {
      if (target.shopId) openPublicShop(target.shopId);
      else navigateShops('all');
      return;
    }
    if (target.destination === 'product') {
      let targetProduct = target.productId ? products.find((p) => p.id === target.productId) || null : null;
      if (!targetProduct && target.productId) {
        try {
          const pr = await api.get('/api/products/' + encodeURIComponent(target.productId));
          if (pr.data?.product) {
            targetProduct = pr.data.product as Product;
          }
        } catch {
          /* product may no longer be public */
        }
      }
      if (targetProduct) {
        openProduct(targetProduct);
      } else if (isAdmin) {
        await openAdmin();
        scrollToElementSoon('admin-products');
      } else {
        navigateCatalog();
      }
      return;
    }
    if (target.destination === 'profile') {
      await openProfile();
      return;
    }
    if (target.destination === 'announcements') {
      navigateHome();
      await loadMarketAnnouncements();
      window.setTimeout(() => {
        document.querySelector('.announcement-board-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
      return;
    }
    navigateHome();
  }
  async function openNotificationTarget(notification: any) {
    const id = String(notification?.id || '');
    if (id) void markNotificationRead(id);
    setNotificationsOpen(false);
    const target = parseNotificationTarget(notification);
    await navigateToParsedTarget(target);
  }
  async function enablePushNotifications() {
    try {
      await notifications.subscribe();
      if (typeof window === 'undefined' || !('Notification' in window)) {
        flash('Live in-app alerts are active. Browser popup alerts are not supported in this view.');
        return;
      }
      if (Notification.permission === 'granted') {
        flash('Device & live marketplace alerts are enabled.');
      } else if (Notification.permission === 'denied') {
        setError('Browser notifications are blocked in your browser settings. Live in-app alerts remain active.');
      } else {
        flash('Live in-app alerts are active. Allow notifications in your browser prompt for background alerts.');
      }
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function markNotificationRead(id: string) {
    try { await api.put('/api/notifications/read', { ids: [id] }); await loadNotifications(); }
    catch (e) { setError(errorText(e)); }
  }
  async function markAllNotificationsRead() {
    try { await api.put('/api/notifications/read', { all: true }); await loadNotifications(); }
    catch (e) { setError(errorText(e)); }
  }
  async function openChatInbox(product?: Product, requestedConversationId = '') {
    if (!user) { flash('Please sign in with your customer account, then tap Chat with vendor again.'); await signIn(); return; }
    if (product && product.vendorId === user.userId) {
      setError('This is your own product. To test customer chat, sign out and open this product using a different customer account.');
      return;
    }
    setError(''); setChatMessages([]); setChatDraft(''); setActiveChatId(''); setChatOpen(true);
    try {
      let conversationId = '';
      if (product) {
        const started = await api.post('/api/chat/conversations', { productId: product.id });
        conversationId = String(started.data.conversationId || '');
        if (!conversationId) throw new Error('The conversation could not be opened. Please try again.');
      }
      const r = await api.get('/api/chat/conversations');
      const rows = r.data.conversations || []; setChatConversations(rows);
      const nextId = conversationId || requestedConversationId || (rows.length ? String(rows[0].id) : '');
      if (requestedConversationId && !rows.some((row: any) => String(row.id) === requestedConversationId)) throw new Error('This chat is no longer available to your account.');
      setActiveChatId(nextId);
      if (nextId) await loadChatMessages(nextId);
    } catch (e) { setChatOpen(false); setError(errorText(e)); }
  }
  async function loadChatMessages(id: string) {
    if (!id) { setChatMessages([]); return; }
    try { const r = await api.get('/api/chat/messages?conversationId='+encodeURIComponent(id)); setChatMessages(r.data.messages || []); }
    catch (e) { setError(errorText(e)); }
  }
  async function uploadChatMedia(payload: {
    conversationId: string;
    fileName: string;
    contentType: string;
    base64: string;
    durationSec?: number;
  }): Promise<ChatAttachment> {
    const r = await api.post('/api/chat/media', payload);
    if (!r.data?.attachment) {
      throw new Error('Could not upload attachment.');
    }
    return r.data.attachment as ChatAttachment;
  }
  async function sendChatMessage(payload: {
    conversationId: string;
    message: string;
    attachments: ChatAttachment[];
  }) {
    if (!payload.conversationId || chatBusy) return;
    if (!payload.message.trim() && payload.attachments.length === 0) return;
    setChatBusy(true);
    try {
      await api.post('/api/chat/messages', {
        conversationId: payload.conversationId,
        message: payload.message.trim(),
        attachments: payload.attachments,
      });
      setChatDraft('');
      await loadChatMessages(payload.conversationId);
      const r = await api.get('/api/chat/conversations');
      setChatConversations(r.data.conversations || []);
      flash(
        payload.attachments.some((a) => a.kind === 'audio')
          ? 'Voice message sent.'
          : payload.attachments.length
            ? 'Media message sent.'
            : 'Message sent successfully.'
      );
    } catch (e) {
      setError(errorText(e));
      throw e;
    } finally {
      setChatBusy(false);
    }
  }
  async function sendAnnouncement(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api.post('/api/admin/announcements', announcement);
      setAnnouncementHistory(current => [r.data.announcement, ...current].filter(Boolean).slice(0, 100));
      flash(r.data.message || 'Announcement published.');
      setAnnouncement({ title: '', message: '', audience: 'all' });
      void loadMarketAnnouncements();
      void loadNotifications();
    }
    catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  async function cancelAdminAnnouncement(id: string) {
    if (!id) return;
    setCancellingAnnouncementId(id);
    setError('');
    try {
      const r = await api.post('/api/admin/announcements/' + encodeURIComponent(id) + '/cancel', {});
      const updated = r.data?.announcement;
      setAnnouncementHistory((current) =>
        current.map((item) =>
          item.id === id
            ? { ...(updated || item), status: 'cancelled', cancelledAt: updated?.cancelledAt || new Date().toISOString() }
            : item
        )
      );
      setMarketAnnouncements((current) => current.filter((item) => item.id !== id));
      void loadMarketAnnouncements();
      void loadNotifications();
      flash(r.data?.message || 'Announcement cancelled from board.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setCancellingAnnouncementId('');
    }
  }
  async function dismissBoardAnnouncement(id: string) {
    if (!id) return;
    setDismissedAnnouncementIds((current) => {
      const next = current.includes(id) ? current : [...current, id];
      localStorage.setItem('yakaji-dismissed-announcements', JSON.stringify(next));
      return next;
    });
    setMarketAnnouncements((current) => current.filter((item) => item.id !== id));
    if (user) {
      setDismissAnnouncementBusyId(id);
      try {
        await api.post('/api/announcements/' + encodeURIComponent(id) + '/dismiss', {});
      } catch {
        /* local dismissal already persisted */
      } finally {
        setDismissAnnouncementBusyId('');
      }
    }
    flash('Announcement removed from your board.');
  }
  async function loadProducts() {
    const r = await api.get('/api/products');
    const nextProducts = Array.isArray(r.data?.products) ? (r.data.products as Product[]) : [];
    setProducts(nextProducts);
    setCatalogReady(true);
    writeCachedCatalog(
      { products: nextProducts, shops },
      typeof localStorage !== 'undefined' ? localStorage : null
    );
  }
  async function loadCustomerOrders() {
    if (!user) { setCustomerOrders([]); return; }
    setCustomerOrdersLoading(true);
    try {
      const r = await api.get('/api/customer/orders');
      setCustomerOrders(r.data.orders || []);
      if (typeof r.data?.emailDeliveryConfigured === 'boolean') {
        setEmailDeliveryConfigured(r.data.emailDeliveryConfigured);
      }
    } catch (e) { setError(errorText(e)); }
    finally { setCustomerOrdersLoading(false); }
  }
  async function loadVendor(): Promise<Vendor | null> {
    if (!user) { setVendor(null); syncVendorProfileForm(null); return null; }
    try {
      const r = await api.get('/api/vendor/me');
      const current = (r.data.vendor || null) as Vendor | null;
      setVendor(current);
      syncVendorProfileForm(current);
      return current;
    } catch { setVendor(null); syncVendorProfileForm(null); return null; }
  }
  async function loadVendorAnnouncements() {
    if (!user) return;
    try {
      const r = await api.get('/api/vendor/announcements');
      setVendorAnnouncements(Array.isArray(r.data?.announcements) ? r.data.announcements : []);
      setVendorFollowerCount(Number(r.data?.followerCount || 0));
    } catch {
      /* optional until vendor is approved */
    }
  }
  async function publishVendorAnnouncement(e: FormEvent) {
    e.preventDefault();
    setVendorAnnouncementBusy(true);
    setError('');
    try {
      const r = await api.post('/api/vendor/announcements', vendorAnnouncementForm);
      if (r.data?.announcement) {
        setVendorAnnouncements((current) => [r.data.announcement, ...current].slice(0, 60));
      }
      if (typeof r.data?.followerCount === 'number') {
        setVendorFollowerCount(r.data.followerCount);
      }
      setVendorAnnouncementForm({ title: '', message: '' });
      flash(r.data?.message || 'Announcement published to your shop followers.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setVendorAnnouncementBusy(false);
    }
  }
  async function cancelVendorAnnouncement(id: string) {
    if (!id) return;
    setCancellingVendorAnnouncementId(id);
    setError('');
    try {
      const r = await api.post('/api/vendor/announcements/' + encodeURIComponent(id) + '/cancel', {});
      const updated = r.data?.announcement;
      setVendorAnnouncements((current) =>
        current.map((item) =>
          item.id === id
            ? { ...(updated || item), status: 'cancelled', cancelledAt: updated?.cancelledAt || new Date().toISOString() }
            : item
        )
      );
      void loadMarketAnnouncements();
      flash(r.data?.message || 'Follower announcement cancelled from board.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setCancellingVendorAnnouncementId('');
    }
  }
  async function loadVendorWorkspace() {
    const [p, o, c, walletResult, verResult, vendorAnnResult, boostsResult] = await Promise.all([
      api.get('/api/vendor/products'),
      api.get('/api/vendor/orders'),
      api.get('/api/vendor/coupons'),
      api.get('/api/vendor/wallet'),
      api.get('/api/vendor/verification').catch(() => ({ data: null })),
      api.get('/api/vendor/announcements').catch(() => ({ data: { announcements: [], followerCount: 0 } })),
      api.get('/api/vendor/boosts').catch(() => ({ data: null })),
    ]);
    const vendorProducts = Array.isArray(p.data?.products) ? p.data.products : [];
    setVendorCoupons(c.data?.coupons || []);
    setProducts(current => [...current.filter(x => !vendorProducts.some((v: Product) => v.id === x.id)), ...vendorProducts]);
    setOrders(o.data?.orders || []);
    setVendorReports(o.data?.summary || null);
    setWallet(walletResult.data || null);
    setVendorAnnouncements(Array.isArray(vendorAnnResult?.data?.announcements) ? vendorAnnResult.data.announcements : []);
    setVendorFollowerCount(Number(vendorAnnResult?.data?.followerCount || 0));
    if (verResult?.data) {
      setVendorVerification(verResult.data.verification || null);
      setVendorVerifyPaystackReady(Boolean(verResult.data.paystackConfigured));
      if (verResult.data.vendor) {
        setVendor(verResult.data.vendor as Vendor);
        syncVendorProfileForm(verResult.data.vendor as Vendor);
      }
    }
    if (boostsResult?.data) {
      setVendorBoosts(Array.isArray(boostsResult.data.boosts) ? boostsResult.data.boosts : []);
      setVendorBoostWalletBalance(
        Number(boostsResult.data.spendableWalletBalance ?? walletResult.data?.walletBalance ?? 0)
      );
      if (boostsResult.data.publicCrypto) {
        setPublicCrypto(normalizeCryptoSettings(boostsResult.data.publicCrypto));
      }
    } else if (walletResult.data?.walletBalance !== undefined) {
      setVendorBoostWalletBalance(Number(walletResult.data.walletBalance || 0));
    }
  }
  async function loadAdmin(overrideProfile?: ResolvedAdminContext | null) {
    let activeProfile = overrideProfile || adminProfile || user?.adminProfile || null;
    if (!activeProfile) {
      activeProfile = await refreshMyAdminProfile();
    }
    const owner = Boolean(
      activeProfile?.isPrimaryOwner ||
      user?.isPrimaryOwner ||
      user?.email?.toLowerCase() === PRIMARY_OWNER_EMAIL
    );
    const checkPerm = (category: PermissionCategory, action: PermissionAction = 'view') =>
      owner || (activeProfile ? hasPermission(activeProfile, category, action) : false);

    if (owner) {
      void api.post('/api/admin/products/affiliate-default', {}).catch(() => null);
    }

    const canVendors = checkPerm('vendors', 'view');
    const canOrders = checkPerm('orders', 'view');
    const canProducts = checkPerm('products', 'view');
    const canAnalytics = checkPerm('analytics', 'view') || checkPerm('dashboard', 'view');
    const canSettings = checkPerm('settings', 'view');
    const canWithdrawals = checkPerm('withdrawals', 'view') || checkPerm('financial', 'view');
    const canCustomers = checkPerm('customers', 'view');
    const canDeposits = checkPerm('deposits', 'view') || checkPerm('financial', 'view');
    const canMarketing = checkPerm('marketing', 'view');
    const canAnnouncements = canMarketing || checkPerm('notifications', 'view');
    const canAffiliates = checkPerm('affiliates', 'view');
    const canBoosts = canMarketing || canVendors || checkPerm('financial', 'view');

    const [v, o, p, a, s, w, u, t, c, af, announcements, mailStatus, secStatus, bkpRes, verRes, boostsRes, cryptoRes, payStatusRes] = await Promise.all([
      canVendors ? api.get('/api/admin/vendors') : Promise.resolve({ data: { vendors: [] } }),
      canOrders ? api.get('/api/admin/orders') : Promise.resolve({ data: { orders: [] } }),
      canProducts ? api.get('/api/admin/products') : Promise.resolve({ data: { products: [] } }),
      canAnalytics ? api.get('/api/admin/analytics') : Promise.resolve({ data: null }),
      canSettings ? api.get('/api/admin/settings') : Promise.resolve({ data: null }),
      canWithdrawals ? api.get('/api/admin/withdrawals') : Promise.resolve({ data: { withdrawals: [] } }),
      canCustomers ? api.get('/api/admin/users') : Promise.resolve({ data: { users: [] } }),
      canDeposits ? api.get('/api/admin/wallet-topups') : Promise.resolve({ data: { topups: [] } }),
      canMarketing ? api.get('/api/admin/coupons') : Promise.resolve({ data: { coupons: [] } }),
      canAffiliates ? api.get('/api/admin/affiliates') : Promise.resolve({ data: { affiliates: [], commissions: [], withdrawals: [], summary: {} } }),
      canAnnouncements ? api.get('/api/admin/announcements') : Promise.resolve({ data: { announcements: [] } }),
      canSettings ? api.get('/api/admin/email-status').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      owner ? api.get('/api/admin/security').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      owner ? api.get('/api/admin/backups').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      canVendors ? api.get('/api/admin/verifications').catch(() => ({ data: { verifications: [] } })) : Promise.resolve({ data: { verifications: [] } }),
      canBoosts ? api.get('/api/admin/boosts').catch(() => ({ data: { boosts: [] } })) : Promise.resolve({ data: { boosts: [] } }),
      canSettings ? api.get('/api/admin/crypto-settings').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      canSettings ? api.get('/api/payments/status').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
    ]);

    setAdminCoupons(c.data?.coupons || []);
    setAffiliateData(af.data || { affiliates: [], commissions: [], withdrawals: [], summary: {} });
    if (s.data?.settings) setSettings(current => normalizeMarketSettings(s.data?.settings, current));
    setWithdrawals(w.data?.withdrawals || []);
    setAdminUsers(u.data?.users || []);
    setWalletTopups(t.data?.topups || []);
    setVendors(v.data?.vendors || []);
    setOrders(o.data?.orders || []);
    setProducts(p.data?.products || []);
    setAdminAnalytics(a.data || null);
    setAnnouncementHistory(announcements.data?.announcements || []);
    if (mailStatus?.data) setEmailStatus(mailStatus.data);
    if (secStatus?.data) setAdminSecurity(secStatus.data);
    if (bkpRes?.data?.backups) setAdminBackups(bkpRes.data.backups);
    setAdminVerifications(verRes?.data?.verifications || []);
    setAdminBoosts(boostsRes?.data?.boosts || []);
    if (cryptoRes?.data?.crypto) {
      setCryptoSettings(normalizeCryptoSettings(cryptoRes.data.crypto));
    }
    if (payStatusRes?.data) {
      const nextStatus = payStatusRes.data as PaystackStatusSummary;
      const ready = Boolean(nextStatus.paystackConfigured && nextStatus.paystackValid);
      setPaystackStatus(nextStatus);
      setPaystackReady(ready);
      setPaystackMode(String(nextStatus.mode || ''));
    }
    if (owner) {
      setOwnerControlRefreshKey(k => k + 1);
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setHeroSlide(current => (current + 1) % heroSlides.length), 6000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    const persistCache = (payload: {
      products: Product[];
      shops: PublicShop[];
      publicSettings?: Record<string, unknown> | null;
      publicCrypto?: Record<string, unknown> | null;
      announcements?: Array<Record<string, unknown>>;
      paystackStatus?: Record<string, unknown> | null;
    }) => {
      writeCachedCatalog(
        payload,
        typeof localStorage !== 'undefined' ? localStorage : null
      );
    };

    const loadPublicCatalogAndConfig = async () => {
      if (initialCatalogBootstrap.hasFreshWindowPayload && initialCatalogBootstrap.hasPreloadedProducts) {
        persistCache({
          products: initialCatalogBootstrap.products,
          shops: initialCatalogBootstrap.shops,
          publicSettings: initialCatalogBootstrap.publicSettings || null,
          publicCrypto: initialCatalogBootstrap.publicCrypto || null,
          announcements: initialCatalogBootstrap.announcements,
          paystackStatus: initialCatalogBootstrap.paystackStatus || null,
        });
        window.setTimeout(() => {
          if (active) void loadProperties();
        }, 600);
        return;
      }
      try {
        const [r, s, sh, ann] = await Promise.all([
          api.get('/api/products'),
          api.get('/api/settings/public'),
          api.get('/api/shops').catch(() => ({ data: { shops: [], followedShopIds: [] } })),
          api.get('/api/announcements').catch(() => ({ data: { announcements: [], dismissedIds: [] } })),
        ]);
        if (!active) return;
        const freshProducts = Array.isArray(r.data?.products) ? (r.data.products as Product[]) : [];
        const loadedShops = Array.isArray(sh.data?.shops) ? (sh.data.shops as PublicShop[]) : [];
        const nextAnns = Array.isArray(ann.data?.announcements) ? ann.data.announcements : [];
        setProducts(freshProducts);
        setCatalogReady(true);
        setSettings(current => normalizeMarketSettings(s.data?.settings, current));
        if (s.data?.crypto) {
          const normalizedCrypto = normalizeCryptoSettings(s.data.crypto);
          setPublicCrypto(normalizedCrypto);
          const activeWallets = getActiveCryptoWallets(normalizedCrypto);
          if (activeWallets.length) {
            setCryptoWalletId((curr) => curr && activeWallets.some((w) => w.id === curr) ? curr : activeWallets[0].id);
          }
        }
        setShops(loadedShops);
        setFollowedShopIds(
          Array.isArray(sh.data?.followedShopIds)
            ? (sh.data.followedShopIds as string[])
            : loadedShops.filter(item => item.isFollowed).map(item => item.id)
        );
        setMarketAnnouncements(nextAnns);
        persistCache({
          products: freshProducts,
          shops: loadedShops,
          publicSettings: (s.data?.settings as Record<string, unknown>) || null,
          publicCrypto: (s.data?.crypto as Record<string, unknown>) || null,
          announcements: nextAnns as Array<Record<string, unknown>>,
          paystackStatus: initialCatalogBootstrap.paystackStatus || null,
        });
        if (Array.isArray(ann.data?.dismissedIds) && ann.data.dismissedIds.length) {
          setDismissedAnnouncementIds((current) => {
            const merged = [...new Set([...current, ...ann.data.dismissedIds.map(String)])];
            localStorage.setItem('yakaji-dismissed-announcements', JSON.stringify(merged));
            return merged;
          });
        }
        void loadProperties();
      } catch (e) {
        if (active) {
          setCatalogReady(true);
          setError(errorText(e));
        }
      }
    };

    const scheduleIdlePrefetch = () => {
      const prefetchCommonRoutes = () => {
        if (!active) return;
        void import('./components/ShopDirectoryView');
        void import('./components/AuthPage');
        void import('./components/CustomerWalletWorkspace');
        void import('./components/UserProfilePage');
      };
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
      if (typeof ric === 'function') {
        ric(prefetchCommonRoutes, { timeout: 2200 });
      } else {
        window.setTimeout(prefetchCommonRoutes, 900);
      }
    };
    scheduleIdlePrefetch();

    const restoreSignedInAccount = async () => {
      try {
        let restored = await auth.getUser();
        if (supabase && (!restored || !restored.supabaseAuthId)) {
          try {
            const { data: sessionData } = await supabase.auth.getSession();
            if (sessionData?.session?.access_token) {
              const syncedUser = await exchangeSupabaseSession(
                sessionData.session.access_token,
                { refreshToken: sessionData.session.refresh_token }
              );
              if (syncedUser) restored = syncedUser;
            }
          } catch {
            // keep existing session if Supabase session exchange cannot complete
          }
        }
        if (!active) return;
        setUser(restored);
        setAdminProfile(restored?.adminProfile || null);
        if (restored) {
          void api.get('/api/shops')
            .then((sh) => {
              if (!active) return;
              const authedShops = Array.isArray(sh.data?.shops) ? (sh.data.shops as PublicShop[]) : [];
              if (authedShops.length) {
                setShops(authedShops);
              }
              setFollowedShopIds(
                Array.isArray(sh.data?.followedShopIds)
                  ? (sh.data.followedShopIds as string[])
                  : authedShops.filter(item => item.isFollowed).map(item => item.id)
              );
            })
            .catch(() => {});
          try {
            const pr = await api.get('/api/profile');
            if (active) {
              const savedProfile = pr.data.profile || null;
              setProfile(savedProfile);
              setCustomer(current => ({
                ...current,
                name: savedProfile?.fullName || restored.name || current.name,
                phone: savedProfile?.phone || current.phone,
                email: savedProfile?.email || restored.email || current.email,
                address: savedProfile?.address || current.address
              }));
            }
          } catch { /* profile can be completed later */ }
          try {
            const v = await api.get('/api/vendor/me');
            if (active) {
              const restoredVendor = (v.data.vendor || null) as Vendor | null;
              setVendor(restoredVendor);
              syncVendorProfileForm(restoredVendor);
            }
          } catch { /* vendor profile is optional */ }
        }
      } catch {
        /* keep public browsing responsive even if auth restore fails */
      }
    };

    void Promise.all([loadPublicCatalogAndConfig(), restoreSignedInAccount()]);

    return () => {
      active = false;
      Object.values(addedTimersRef.current).forEach(timerId => window.clearTimeout(timerId));
      addedTimersRef.current = {};
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('vendor_verify') === 'paystack') {
      if (!user) return;
      const reference = params.get('reference') || params.get('trxref');
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      setVendorRequestedTab('verification');
      setPage('vendor');
      if (!reference) { setError('Paystack returned without a verification payment reference. Please check status in Verification Centre.'); return; }
      api.post('/api/vendor/verification/paystack/verify', { reference }).then(async r => {
        setVendorVerification(r.data?.verification || null);
        await Promise.all([loadVendor(), loadVendorWorkspace()]);
        flash('Verification payment confirmed! Now attach your Business CAC, National ID card, and owner details.');
      }).catch(e => setError(errorText(e)));
      return;
    }
    if (params.get('vendor_boost') === 'paystack') {
      if (!user) return;
      const reference = params.get('reference') || params.get('trxref');
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      setVendorRequestedTab('boosts');
      setPage('vendor');
      if (!reference) { setError('Paystack returned without a boost payment reference. Check your Boost Campaigns tab.'); return; }
      api.post('/api/vendor/boosts/paystack/verify', { reference }).then(async () => {
        await Promise.all([loadProducts(), loadVendorWorkspace()]);
        flash('Product boost payment confirmed! Your product is now actively promoted.');
      }).catch(e => setError(errorText(e)));
      return;
    }
    if (params.get('wallet') === 'paystack') {
      if (!user) return;
      const reference = params.get('reference') || params.get('trxref');
      window.history.replaceState({}, '', '/wallet');
      setPage('wallet');
      if (!reference) { setError('Paystack returned without a wallet reference. Please contact support.'); return; }
      api.post('/api/wallet/topups/paystack/verify', { reference }).then(async r => {
        const [w, wd] = await Promise.all([api.get('/api/wallet'), api.get('/api/customer/withdrawals')]);
        setWalletSummary(w.data);
        setCustomerWithdrawals(wd.data?.withdrawals || []);
        flash(r.data.message || 'Wallet funded successfully.');
      }).catch(e => setError(errorText(e)));
      return;
    }
    if (params.get('affiliate') === 'paystack') {
      if (!user) return;
      const reference = params.get('reference') || params.get('trxref');
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
      setPage('affiliate');
      if (!reference) { setError('Paystack returned without an affiliate payment reference. Please check Affiliate Studio.'); return; }
      api.post('/api/affiliate/paystack/verify', { reference }).then(async r => {
        setAffiliateApplication(r.data?.affiliate || null);
        await openAffiliate();
        flash('Affiliate registration payment verified. Your application is awaiting Yakaji Digital Hub approval.');
      }).catch(e => setError(errorText(e)));
      return;
    }
    if (params.get('payment') !== 'paystack') return;
    const reference = params.get('reference') || params.get('trxref');
    window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    if (!reference) { setError('Paystack returned without a transaction reference. Please contact support.'); return; }
    api.post('/api/payments/paystack/verify', { reference })
      .then(async r => {
        flash(r.data.message || 'Paystack payment verified successfully.');
        if (Array.isArray(r.data?.digitalDownloads) && r.data.digitalDownloads.length > 0) {
          setDigitalSuccessOrder({
            orderId: String(r.data.orderId || ''),
            orderNumber: String(r.data.orderNumber || ''),
            email: r.data.email ? String(r.data.email) : undefined,
            digitalDownloads: r.data.digitalDownloads as OrderDigitalProductBundle[],
            digitalAccessToken: r.data.digitalAccessToken ? String(r.data.digitalAccessToken) : undefined,
            autoEmailSent: Boolean(r.data?.emailDelivery?.digitalProductEmailSent),
            autoEmailedTo: String(r.data?.emailDelivery?.digitalProductEmailRecipient || r.data?.email || ''),
            autoAttachedCount: Number(r.data?.emailDelivery?.digitalProductAttachedCount || 0),
            autoEmailError: String(r.data?.emailDelivery?.digitalProductEmailError || ''),
            emailServiceConfigured:
              typeof r.data?.emailDelivery?.digitalProductEmailConfigured === 'boolean'
                ? r.data.emailDelivery.digitalProductEmailConfigured
                : undefined,
          });
        }
        if (user) {
          await loadCustomerOrders();
        }
      })
      .catch(e => setError(errorText(e)));
  }, [user]);

  useEffect(() => {
    if (!user) { setWalletSummary(null); return; }
    api.get('/api/wallet').then(r => setWalletSummary(r.data)).catch(() => setWalletSummary(null));
  }, [user]);

  useEffect(() => {
    if (initialCatalogBootstrap.hasFreshWindowPayload && initialPaystackStatus) return;
    api.get('/api/payments/status').then(r => {
      const nextStatus = r.data as PaystackStatusSummary;
      const ready = Boolean(nextStatus.paystackConfigured && nextStatus.paystackValid);
      setPaystackStatus(nextStatus);
      setPaystackReady(ready);
      setPaystackMode(String(nextStatus.mode || ''));
      if (ready) { setCustomer(current => ({ ...current, paymentMethod: 'Paystack' })); setWalletTopupMethod('Paystack'); }
    }).catch(() => {
      setPaystackReady(false);
      setPaystackMode('');
    });
  }, []);

  useEffect(() => {
    localStorage.setItem('yakaji-market-favorites', JSON.stringify(favorites));
  }, [favorites]);
  useEffect(() => {
    if (page !== 'support') return;
    api.get('/api/support/status').then(r => setSupportStatus(r.data)).catch(() => {});
    if (!user) { setSupportConversation(''); setSupportMessages([]); return; }
    const requestedConversation = new URLSearchParams(window.location.search).get('conversationId') || '';
    const openExisting = async (id: string) => {
      const thread = await api.get('/api/support/messages?conversationId=' + encodeURIComponent(id));
      setSupportConversation(id);
      setSupportMessages(thread.data.messages || []);
      setSupportStatus((current:any) => ({ ...current, conversation: thread.data.conversation }));
    };
    if (requestedConversation) { openExisting(requestedConversation).catch(e => setError(errorText(e))); return; }
    api.post('/api/support/conversations', {}).then(r => {
      const id = String(r.data.conversation?.id || '');
      setSupportConversation(id);
      if (id) api.get('/api/support/messages?conversationId=' + encodeURIComponent(id)).then(m => { setSupportMessages(m.data.messages || []); setSupportStatus((current: any) => ({ ...current, conversation: m.data.conversation })); }).catch(() => {});
    }).catch(e => setError(errorText(e)));
  }, [page, user]);
  useEffect(() => {
    if (!user) return;
    const conn = ws.connect();
    supportSocketRef.current = conn;
    conn.onMessage((message: any) => {
      if (message?.type !== 'entity.update') return;
      const entity = message.payload || {};
      if (entity.entity_type === 'support_conversation' && entity.entity_id === supportConversationRef.current) {
        api.get('/api/support/messages?conversationId=' + encodeURIComponent(supportConversationRef.current)).then(r => { setSupportMessages(r.data.messages || []); setSupportStatus((current: any) => ({ ...current, conversation: r.data.conversation })); if (r.data.messages?.some((item:any) => item.sender === 'admin')) void loadNotifications(); }).catch(() => {});
      }
      if (entity.entity_type === 'support_admin_queue' && isAdmin && canAdmin('support', 'view')) {
        api.get('/api/admin/support/conversations').then(r => setSupportConversations(r.data.conversations || [])).catch(() => {});
      }
      if (entity.entity_type === 'user_notifications' && entity.entity_id === user.userId) {
        void loadNotifications();
        void loadMarketAnnouncements();
        if (entity.data?.title) {
          flash(`${String(entity.data.title)}: ${String(entity.data.message || '')}`);
        }
        if (entity.data?.event === 'chat_message' && chatOpenRef.current) {
          void api.get('/api/chat/conversations').then(r => setChatConversations(r.data.conversations || [])).catch(() => {});
          if (entity.data?.conversationId && activeChatIdRef.current === entity.data.conversationId) {
            void loadChatMessages(String(entity.data.conversationId));
          }
        }
      }
    });
    return () => { conn.disconnect(); supportSocketRef.current = null; };
  }, [user?.userId]);
  useEffect(() => {
    const conn = supportSocketRef.current;
    const uid = user?.userId;
    if (!conn || !uid) return;
    let cancelled = false;
    let subscribedConnId = '';
    const registerNotificationsSub = async () => {
      await conn.ready;
      if (cancelled || !conn.connectionId) return;
      subscribedConnId = conn.connectionId;
      await api.post('/api/subscriptions', { entity_type: 'user_notifications', entity_id: uid, connection_id: subscribedConnId });
    };
    void registerNotificationsSub().catch(() => {});
    return () => {
      cancelled = true;
      if (!subscribedConnId) return;
      void api.post('/api/subscriptions/remove', { entity_type: 'user_notifications', entity_id: uid, connection_id: subscribedConnId }).catch(() => {});
    };
  }, [user?.userId]);
  useEffect(() => {
    const conn = supportSocketRef.current;
    if (!conn || !user?.userId) return;
    let cancelled = false;
    let subscribedConnId = '';
    const canSupportQueue = isAdmin && canAdmin('support', 'view');
    const registerSubscriptions = async () => {
      await conn.ready;
      if (cancelled || !conn.connectionId) return;
      subscribedConnId = conn.connectionId;
      if (page === 'support' && supportConversation) {
        await api.post('/api/subscriptions', { entity_type: 'support_conversation', entity_id: supportConversation, connection_id: subscribedConnId });
      }
      if (!cancelled && page === 'admin' && canSupportQueue) {
        await api.post('/api/subscriptions', { entity_type: 'support_admin_queue', entity_id: 'marketplace', connection_id: subscribedConnId });
      }
    };
    void registerSubscriptions().catch(() => {});
    return () => {
      cancelled = true;
      if (!subscribedConnId) return;
      if (page === 'support' && supportConversation) void api.post('/api/subscriptions/remove', { entity_type: 'support_conversation', entity_id: supportConversation, connection_id: subscribedConnId }).catch(() => {});
      if (page === 'admin' && canSupportQueue) void api.post('/api/subscriptions/remove', { entity_type: 'support_admin_queue', entity_id: 'marketplace', connection_id: subscribedConnId }).catch(() => {});
    };
  }, [page, supportConversation, isAdmin, user?.userId, adminProfile]);
  useEffect(() => {
    if (!user) { setUserNotifications([]); setUnreadNotifications(0); return; }
    void loadNotifications();
    void loadMarketAnnouncements();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadNotifications();
        void loadMarketAnnouncements();
      }
    }, 10000);
    const onFocusRefresh = () => {
      if (document.visibilityState === 'visible') {
        void loadNotifications();
        void loadMarketAnnouncements();
      }
    };
    document.addEventListener('visibilitychange', onFocusRefresh);
    const off = notifications.onMessage(() => {
      void loadNotifications();
      void loadMarketAnnouncements();
    });
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocusRefresh);
      off();
    };
  }, [user]);
  useEffect(() => {
    if (!chatOpen) return;
    let active = true;
    const refreshInbox = async () => {
      try {
        const r = await api.get('/api/chat/conversations');
        if (!active) return;
        const rows = r.data.conversations || [];
        setChatConversations(rows);
        if (!activeChatId && rows.length) setActiveChatId(String(rows[0].id));
      } catch (e) {
        if (active) setError(errorText(e));
      }
    };
    void refreshInbox();
    if (activeChatId) void loadChatMessages(activeChatId);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshInbox();
        if (activeChatId) void loadChatMessages(activeChatId);
      }
    }, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, [chatOpen, activeChatId]);
  useEffect(() => {
    if (page !== 'orders' || !user) return;
    void loadCustomerOrders();
    // Keep My Orders in sync when an admin confirms a payment from another device.
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void loadCustomerOrders(); }, 8000);
    const refreshOnReturn = () => { if (document.visibilityState === 'visible') void loadCustomerOrders(); };
    document.addEventListener('visibilitychange', refreshOnReturn);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refreshOnReturn); };
  }, [page, user]);
  useEffect(() => {
    if (!user || notificationDeepLinkHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    const orderId = params.get('orderId') || '';
    const conversationId = params.get('conversationId') || '';
    const section = params.get('section') || '';
    if (!view && !orderId && !conversationId && !section) return;
    notificationDeepLinkHandledRef.current = true;
    const parsed = parseNotificationTarget({
      link: window.location.pathname + window.location.search,
    });
    void navigateToParsedTarget(parsed);
  }, [user]);
  useEffect(() => {
    if (page !== 'orders' || !highlightedOrderId || !customerOrders.some(order => order.id === highlightedOrderId)) return;
    const timer = window.setTimeout(() => document.getElementById('customer-order-' + highlightedOrderId)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
    return () => window.clearTimeout(timer);
  }, [page, highlightedOrderId, customerOrders]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const referralCode = params.get('ref');
    const sharePathMatch = window.location.pathname.match(/^\/share\/product\/([^/]+)\/?$/);
    let pathProductId = '';
    try { pathProductId = sharePathMatch ? decodeURIComponent(sharePathMatch[1]) : ''; } catch { pathProductId = ''; }
    const sharedProductId = params.get('product') || pathProductId;
    if (referralCode) { localStorage.setItem('yakaji-affiliate-ref', referralCode); const clickKey = 'yakaji-aff-clicked:' + referralCode + ':' + String(sharedProductId || ''); if (sharedProductId && !sessionStorage.getItem(clickKey)) { sessionStorage.setItem(clickKey, '1'); api.post('/api/affiliate/click', { referralCode, productId: sharedProductId }).catch(() => sessionStorage.removeItem(clickKey)); } }
    if (!sharedProductId) return;
    const sharedProduct = products.find(product => product.id === sharedProductId && product.status === 'approved');
    if (sharedProduct) {
      deepLinkRequestRef.current = sharedProductId;
      setSelectedProduct(sharedProduct);
      setSelectedProductOption(sharedProduct.options?.[0] || '');
      setSelectedImageIndex(0);
      setPhotoViewerOpen(false);
      setDetailQuantity(1);
      return;
    }
    if (deepLinkRequestRef.current === sharedProductId) return;
    deepLinkRequestRef.current = sharedProductId;
    api.get('/api/products/' + encodeURIComponent(sharedProductId)).then(r => {
      const product = r.data.product as Product;
      if (!product?.id || product.status !== 'approved') throw new Error('This product is no longer available.');
      setProducts(current => current.some(item => item.id === product.id) ? current : [...current, product]);
      setSelectedProduct(product);
      setSelectedProductOption(product.options?.[0] || '');
      setSelectedImageIndex(0);
      setPhotoViewerOpen(false);
      setDetailQuantity(1);
    }).catch(e => {
      deepLinkRequestRef.current = '';
      setError(errorText(e));
    });
  }, [products]);

  useEffect(() => {
    if (!selectedProduct) return;
    let active = true;
    setProductReviews([]);
    setReviewAverage(Number(selectedProduct.averageRating || 0));
    setReviewCount(Number(selectedProduct.reviewCount || 0));
    setReviewComment('');
    setReviewRating(5);
    setReviewError('');
    setReviewNotice('');
    api.get('/api/products/' + selectedProduct.id + '/reviews').then(r => {
      if (!active) return;
      const list = Array.isArray(r.data.reviews) ? r.data.reviews : [];
      setProductReviews(list);
      setReviewAverage(Number(r.data.average || 0));
      setReviewCount(Number(r.data.count || 0));
      if (user?.userId) {
        const mine = list.find((item: any) => item.userId === user.userId);
        if (mine) {
          setReviewRating(Math.min(5, Math.max(1, Number(mine.rating || 5))));
          setReviewComment(String(mine.comment || ''));
        }
      }
    }).catch(() => { if (active) { setProductReviews([]); setReviewAverage(0); setReviewCount(0); } });
    return () => { active = false; };
  }, [selectedProduct?.id, user?.userId]);
  useEffect(() => {
    if (!photoViewerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPhotoViewerOpen(false);
      if (event.key === 'ArrowRight') setSelectedImageIndex(index => Math.min(index + 1, Math.max(0, photoCount - 1)));
      if (event.key === 'ArrowLeft') setSelectedImageIndex(index => Math.max(0, index - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photoViewerOpen, photoCount]);
  useEffect(() => {
    if (page !== 'admin' || !isAdmin || !canAdmin('support', 'view')) return;
    Promise.all([api.get('/api/admin/support/conversations'), api.get('/api/admin/support/settings')]).then(([c, s]) => {
      setSupportConversations(c.data.conversations || []);
      setSupportAdminSettings(s.data.settings || { online: true, maxConcurrent: 1, offlineMessage: '' });
    }).catch(e => setError(errorText(e)));
  }, [page, isAdmin, adminProfile]);

  useEffect(() => {
    if ((page === 'admin' || page === 'admin-history') && isAdmin) {
      void loadAdmin().catch(e => setError(errorText(e)));
    }
  }, [page, isAdmin]);

  useEffect(() => {
    if (page === 'wallet' && user) {
      void Promise.all([api.get('/api/wallet'), api.get('/api/customer/withdrawals')])
        .then(([walletResult, withdrawalResult]) => {
          setWalletSummary(walletResult.data);
          setCustomerWithdrawals(withdrawalResult.data.withdrawals || []);
        })
        .catch((e) => setError(errorText(e)));
    }
  }, [page, user?.userId]);

  useEffect(() => {
    const el = supportAdminMessagesRef.current;
    if (!el || adminSupportCollapsed) return;
    el.scrollTop = el.scrollHeight;
  }, [supportMessages, activeSupportConversation, adminSupportCollapsed]);

  useEffect(() => {
    const applyPath = () => {
      const path = window.location.pathname.replace(/\/+$/, '') || '/';
      if (path === '/admin-invite') {
        const tokenParam = new URLSearchParams(window.location.search).get('token') || '';
        setInviteToken(tokenParam);
        setPage('admin-invite');
        return;
      }
      if (path === '/admin/order-history') {
        setPage('admin-history');
        return;
      }
      if (path === '/admin') {
        const sectionParam =
          new URLSearchParams(window.location.search).get('section') ||
          window.location.hash.replace(/^#/, '');
        if (sectionParam) {
          setAdminWorkspace(resolveWorkspaceForAdminTarget(sectionParam));
        }
        setPage('admin');
        return;
      }
      if (path === '/shops') {
        setPage('shops');
        void loadShops();
        return;
      }
      if (path.startsWith('/shop/')) {
        let shopId = '';
        try { shopId = decodeURIComponent(path.slice('/shop/'.length)); } catch { shopId = path.slice('/shop/'.length); }
        if (shopId) {
          setActiveShopId(shopId);
          setPage('shop');
          void loadShopDetail(shopId);
          return;
        }
      }
      if (path === '/catalog') {
        setCategory('All');
        setPage('catalog');
        return;
      }
      if (path.startsWith('/category/')) {
        const slug = decodeURIComponent(path.slice('/category/'.length));
        const meta = resolveCategoryMeta(slug);
        setActiveCategorySlug(meta.slug);
        setCategory(meta.filterCategory);
        if (meta.defaultSort) setSortBy(meta.defaultSort);
        setPage('category');
        return;
      }
      if (path === '/properties') {
        setPage('properties');
        void loadProperties();
        return;
      }
      if (path === '/profile') {
        setPage('profile');
        void loadProfileProperties();
        return;
      }
      if (path === '/wallet') {
        const walletParam =
          new URLSearchParams(window.location.search).get('tab') ||
          new URLSearchParams(window.location.search).get('section') ||
          window.location.hash.replace(/^#/, '');
        setWalletTab(resolveWalletTabFromTarget(walletParam));
        setPage('wallet');
        return;
      }
      if (path === '/contact' || path === '/support') {
        setPage('support');
        return;
      }
      if (isPrivacyPolicyPath(path)) {
        setPage('privacy');
        return;
      }
      if (isTermsOfServicePath(path)) {
        setPage('terms');
        return;
      }
      if (path === '/login') {
        setPage('login');
        return;
      }
      if (path === '/signup') {
        setPage('signup');
        return;
      }
      if (path === '/reset-password') {
        setPage('reset-password');
        return;
      }
      if (path === '/') {
        setCategory('All');
        setPage(current => (['catalog', 'category', 'properties', 'profile', 'wallet', 'shops', 'shop', 'admin', 'admin-history', 'admin-invite', 'privacy', 'terms', 'login', 'signup', 'reset-password'].includes(current) ? 'home' : current));
      }
    };
    applyPath();
    window.addEventListener('popstate', applyPath);
    return () => window.removeEventListener('popstate', applyPath);
  }, []);

  useEffect(() => {
    let active = true;
    const parsed = parseAuthUrlCallback(window.location.search, window.location.hash);

    if (parsed.errorDescription) {
      setAuthRouteError(parsed.errorDescription.replace(/\+/g, ' '));
      setPage('login');
      window.history.replaceState({}, '', '/login');
    } else if (parsed.recoveryToken) {
      setRecoveryResolving(true);
      setAuthRouteError('');
      setAuthRouteNotice('');
      setPage('reset-password');
      void verifyPasswordResetToken(parsed.recoveryToken)
        .then((res) => {
          if (!active) return;
          window.history.replaceState({}, '', '/reset-password');
          if (!res.valid) {
            setRecoveryTokens(null);
            setAuthRouteError('This password reset link has expired or is invalid. Please request a new reset email.');
            return;
          }
          setRecoveryTokens({
            recoveryToken: parsed.recoveryToken,
            email: res.email || parsed.email || undefined,
          });
        })
        .catch((err) => {
          if (!active) return;
          window.history.replaceState({}, '', '/reset-password');
          setRecoveryTokens(null);
          setAuthRouteError(errorText(err));
        })
        .finally(() => {
          if (active) setRecoveryResolving(false);
        });
    } else if (parsed.tokenHash && parsed.isRecovery && supabase) {
      setRecoveryResolving(true);
      setAuthRouteError('');
      setAuthRouteNotice('');
      setPage('reset-password');
      void supabase.auth
        .verifyOtp({
          token_hash: parsed.tokenHash,
          type: 'recovery',
        })
        .then(({ data, error: otpErr }) => {
          if (!active) return;
          window.history.replaceState({}, '', '/reset-password');
          if (otpErr || !data.session?.access_token) {
            setRecoveryTokens(null);
            setAuthRouteError(otpErr?.message || 'This password reset link has expired or is invalid.');
            return;
          }
          setRecoveryTokens({
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token || '',
          });
        })
        .catch((err) => {
          if (!active) return;
          window.history.replaceState({}, '', '/reset-password');
          setRecoveryTokens(null);
          setAuthRouteError(errorText(err));
        })
        .finally(() => {
          if (active) setRecoveryResolving(false);
        });
    } else if (parsed.isRecovery && parsed.hasSessionPayload) {
      setRecoveryTokens({
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken,
      });
      setAuthRouteError('');
      setAuthRouteNotice('');
      setPage('reset-password');
      window.history.replaceState({}, '', '/reset-password');
    } else if (parsed.hasSessionPayload) {
      const cleanPath =
        window.location.pathname === '/login' || window.location.pathname === '/signup'
          ? '/'
          : window.location.pathname || '/';
      void exchangeSupabaseSession(parsed.accessToken, {
        ...(parsed.refreshToken ? { refreshToken: parsed.refreshToken } : {}),
      })
        .then((signedUser) => {
          if (!active) return;
          window.history.replaceState({}, '', cleanPath);
          return completeAuthenticatedUser(
            signedUser,
            'Email confirmed! Welcome to Yakaji Digital Hub.'
          );
        })
        .catch((err) => {
          if (!active) return;
          window.history.replaceState({}, '', '/login');
          setAuthRouteError(errorText(err));
          setPage('login');
        });
    } else if (parsed.code && supabase) {
      const isResetPath = window.location.pathname.replace(/\/+$/, '') === '/reset-password' || parsed.isRecovery;
      if (isResetPath) {
        setRecoveryResolving(true);
        setAuthRouteError('');
        setAuthRouteNotice('');
        setPage('reset-password');
      }
      void supabase.auth
        .exchangeCodeForSession(parsed.code)
        .then(({ data, error: exchangeErr }) => {
          if (!active) return;
          window.history.replaceState({}, '', isResetPath ? '/reset-password' : '/login');
          if (exchangeErr) {
            setAuthRouteError(exchangeErr.message || 'Verification link expired or invalid.');
            if (!isResetPath) setPage('login');
            return;
          }
          if (isResetPath) {
            if (data.session?.access_token) {
              setRecoveryTokens({
                accessToken: data.session.access_token,
                refreshToken: data.session.refresh_token || '',
              });
              setPage('reset-password');
            } else {
              setAuthRouteError('Reset session expired or invalid. Please request a new reset link.');
            }
            return;
          }
          if (data.session?.access_token) {
            return exchangeSupabaseSession(data.session.access_token, {
              refreshToken: data.session.refresh_token,
            }).then((signedUser) => {
              if (!active) return;
              return completeAuthenticatedUser(
                signedUser,
                'Email confirmed! Welcome to Yakaji Digital Hub.'
              );
            });
          }
        })
        .catch((err) => {
          if (!active) return;
          window.history.replaceState({}, '', isResetPath ? '/reset-password' : '/login');
          setAuthRouteError(errorText(err));
          if (!isResetPath) setPage('login');
        })
        .finally(() => {
          if (active && isResetPath) setRecoveryResolving(false);
        });
    }

    if (!supabase) {
      return () => {
        active = false;
      };
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' && session?.access_token) {
        setRecoveryTokens({
          accessToken: session.access_token,
          refreshToken: session.refresh_token || '',
        });
        setPage('reset-password');
        if (window.location.pathname !== '/reset-password') {
          window.history.replaceState({}, '', '/reset-password');
        }
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const visibleMarketAnnouncements = useMemo(
    () =>
      marketAnnouncements.filter(
        (item) => isAnnouncementActive(item) && !dismissedAnnouncementIds.includes(String(item.id))
      ),
    [marketAnnouncements, dismissedAnnouncementIds]
  );

  const activeCategoryMeta = useMemo(() => resolveCategoryMeta(activeCategorySlug), [activeCategorySlug]);
  const approvedProducts = useMemo(() => products.filter(p => p.status === 'approved'), [products]);
  const activeMarketplaceAds = useMemo(
    () => interleavePromotedByPriority(selectPromotedShowcaseProducts(approvedProducts, 24)),
    [approvedProducts]
  );

  const [marketAdCycleTick, setMarketAdCycleTick] = useState(0);

  useEffect(() => {
    if (!activeMarketplaceAds.length) return;
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setMarketAdCycleTick((t) => (t + 1) % 10000);
    }, 6000);
    return () => window.clearInterval(interval);
  }, [activeMarketplaceAds.length]);

  const curatedHomeSections = useMemo(
    () => curateHomepageSections(approvedProducts, { search, favorites, followedShopIds }),
    [approvedProducts, search, favorites, followedShopIds]
  );
  const homeTrendingProducts = useMemo(
    () =>
      circulateFeedWithBoosts(
        curatedHomeSections.trending,
        curatedHomeSections.promoted,
        marketAdCycleTick,
        { maxFeedSize: 8 }
      ),
    [curatedHomeSections.trending, curatedHomeSections.promoted, marketAdCycleTick]
  );
  const homeSpecialOffers = useMemo(
    () =>
      circulateFeedWithBoosts(
        curatedHomeSections.specialOffers,
        curatedHomeSections.promoted.filter((p) => Boolean(p.discountActive && Number(p.discountPercent || 0) > 0)),
        marketAdCycleTick,
        { maxFeedSize: 6 }
      ),
    [curatedHomeSections.specialOffers, curatedHomeSections.promoted, marketAdCycleTick]
  );

  const resolveShopVerificationForAd = useMemo(
    () => (p: Product) => {
      const cardShop = shops.find((s) => s.id === p.vendorId);
      const isVerifiedVendor = Boolean(p.vendorVerified || cardShop?.isVerified);
      const tier = p.vendorVerificationTier || cardShop?.verificationTier;
      const badgeScope = p.vendorBadgeScope || cardShop?.badgeScope || (tier ? getEntitlementsForPlan(tier).badgeScope : 'none');
      return {
        verified: isVerifiedVendor && badgeScope !== 'shop' && badgeScope !== 'none',
        tierId: tier,
      };
    },
    [shops]
  );

  const recordBoostImpressions = useMemo(
    () => (shownProducts: ReadonlyArray<Product>) => {
      if (!shownProducts.length) return;
      const unseenIds = shownProducts
        .map((p) => p.id)
        .filter((id) => id && !trackedBoostImpressionsRef.current.has(id));
      if (!unseenIds.length) return;
      unseenIds.forEach((id) => trackedBoostImpressionsRef.current.add(id));
      api.post('/api/boosts/impressions', { productIds: unseenIds }).catch(() => {});
    },
    []
  );

  useEffect(() => {
    if (!allCategoriesOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (navCatWrapRef.current && !navCatWrapRef.current.contains(event.target as Node)) {
        setAllCategoriesOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAllCategoriesOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [allCategoriesOpen]);

  const visibleProducts = useMemo(() => {
    const q = search.toLowerCase();
    const result = approvedProducts.filter(p =>
      (category === 'All' || p.category === category) &&
      (category !== 'Social Media' || socialPlatformFilter === 'all' || p.socialMediaDetails?.platform === socialPlatformFilter) &&
      (!showFavoritesOnly || favorites.includes(p.id)) &&
      (!showDiscountedOnly || Boolean(p.discountActive && Number(p.discountPercent || 0) > 0)) &&
      (p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.vendorName || '').toLowerCase().includes(q) ||
        (p.socialMediaDetails?.handleOrUsername || '').toLowerCase().includes(q) ||
        (p.socialMediaDetails?.niche || '').toLowerCase().includes(q))
    );
    if (sortBy === 'price-low') result.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-high') result.sort((a, b) => b.price - a.price);
    else if (sortBy === 'name') result.sort((a, b) => a.name.localeCompare(b.name));
    else return sortProductsWithActiveBoosts(result, sortBy);
    return result;
  }, [approvedProducts, category, socialPlatformFilter, search, sortBy, showFavoritesOnly, showDiscountedOnly, favorites]);

  const visiblePromotedProducts = useMemo(
    () => interleavePromotedByPriority(selectPromotedShowcaseProducts(visibleProducts, 24)),
    [visibleProducts]
  );

  const circulatingVisibleProducts = useMemo(() => {
    if (sortBy !== 'featured') return visibleProducts;
    return circulateFeedWithBoosts(visibleProducts, visiblePromotedProducts, marketAdCycleTick);
  }, [visibleProducts, visiblePromotedProducts, sortBy, marketAdCycleTick]);

  const sortedAdminOrders = useMemo(
    () => [...orders].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    [orders]
  );

  const activeAdminOrders = useMemo(() => {
    const q = adminOrderSearch.trim().toLowerCase();
    return sortedAdminOrders.filter(o => {
      if (isFulfilledOrderStatus(o.status)) return false;
      if (adminOrderFilter === 'New' && o.status !== 'New') return false;
      if (adminOrderFilter === 'processing' && !['Confirmed', 'Processing', 'Ready for Shipping'].includes(o.status)) return false;
      if (adminOrderFilter === 'delivery' && !['Shipped', 'Out for Delivery', 'Delivered'].includes(o.status)) return false;
      if (adminOrderFilter === 'unpaid' && o.paymentStatus === 'completed') return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.phone || '').toLowerCase().includes(q) ||
        (o.email || '').toLowerCase().includes(q) ||
        o.items.some(item => item.name.toLowerCase().includes(q))
      );
    });
  }, [sortedAdminOrders, adminOrderSearch, adminOrderFilter]);

  const selectedVisibleOrderIds = useMemo(
    () => getSelectedVisibleOrderIds(selectedOrderIds, activeAdminOrders),
    [selectedOrderIds, activeAdminOrders]
  );
  const allVisibleOrdersSelected = useMemo(
    () => areAllVisibleOrdersSelected(selectedOrderIds, activeAdminOrders),
    [selectedOrderIds, activeAdminOrders]
  );
  const someVisibleOrdersSelected = useMemo(
    () => areSomeVisibleOrdersSelected(selectedOrderIds, activeAdminOrders),
    [selectedOrderIds, activeAdminOrders]
  );

  useEffect(() => {
    if (selectAllOrdersCheckboxRef.current) {
      selectAllOrdersCheckboxRef.current.indeterminate = someVisibleOrdersSelected;
    }
  }, [someVisibleOrdersSelected]);

  useEffect(() => {
    const activePool = sortedAdminOrders.filter(o => !isFulfilledOrderStatus(o.status));
    setSelectedOrderIds(current => {
      const pruned = pruneSelectedOrderIds(current, activePool);
      return pruned.length === current.length ? current : pruned;
    });
  }, [sortedAdminOrders]);

  const paymentQueueOrders = useMemo(() => {
    if (showPaidInPayments) return sortedAdminOrders.filter(o => !isFulfilledOrderStatus(o.status));
    return sortedAdminOrders.filter(o => !isFulfilledOrderStatus(o.status) && o.paymentStatus !== 'completed');
  }, [sortedAdminOrders, showPaidInPayments]);

  const allFulfilledOrders = useMemo(
    () => sortedAdminOrders.filter(o => isFulfilledOrderStatus(o.status)),
    [sortedAdminOrders]
  );

  const filteredFulfilledOrders = useMemo(() => {
    const q = adminHistorySearch.trim().toLowerCase();
    return allFulfilledOrders.filter(o => {
      if (adminHistoryStatus !== 'all' && o.status !== adminHistoryStatus) return false;
      const createdDay = String(o.createdAt || '').slice(0, 10);
      if (adminHistoryFrom && createdDay && createdDay < adminHistoryFrom) return false;
      if (adminHistoryTo && createdDay && createdDay > adminHistoryTo) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.phone || '').toLowerCase().includes(q) ||
        (o.email || '').toLowerCase().includes(q) ||
        o.items.some(item => item.name.toLowerCase().includes(q))
      );
    });
  }, [allFulfilledOrders, adminHistorySearch, adminHistoryStatus, adminHistoryFrom, adminHistoryTo]);

  const filteredSupportConversations = useMemo(() => {
    return supportConversations.filter((c: any) => {
      if (adminSupportFilter === 'all') return true;
      if (adminSupportFilter === 'waiting') return c.status === 'waiting';
      if (adminSupportFilter === 'human') return c.mode === 'human';
      if (adminSupportFilter === 'active') return c.status === 'active';
      if (adminSupportFilter === 'closed') return c.status === 'closed';
      return true;
    });
  }, [supportConversations, adminSupportFilter]);
  function toggleFavorite(id: string) {
    setFavorites(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }
  function productShareUrl(product: Product, referralCode?: string) {
    // Use the deployed marketplace root with a query-string deep link. The host reliably serves the SPA at '/',
    // while nested /share/product paths can be treated as static folders and fail to load app assets.
    const url = new URL('/', window.location.origin);
    url.searchParams.set('product', product.id);
    if (referralCode) url.searchParams.set('ref', referralCode);
    return url.toString();
  }
  function shareProductToNetwork(product: Product, network: 'whatsapp' | 'facebook' | 'x', referralCode?: string) {
    const link = productShareUrl(product, referralCode);
    const text = product.name + ' — ' + money(product.price) + '. ' + String(product.description || '').slice(0, 160);
    const target = network === 'whatsapp'
      ? 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + link)
      : network === 'facebook'
        ? 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link)
        : 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(product.name + ' — ' + money(product.price)) + '&url=' + encodeURIComponent(link);
    window.open(target, '_blank', 'noopener,noreferrer');
  }
  function openProduct(product: Product) {
    setSelectedProduct(product);
    setSelectedProductOption(product.options?.[0] || '');
    setSelectedImageIndex(0);
    setPhotoViewerOpen(false);
    setDetailQuantity(1);
    const url = new URL(window.location.href);
    url.searchParams.set('product', product.id);
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    if (isProductBoostActive(product)) {
      api.post('/api/products/' + encodeURIComponent(product.id) + '/boost-click', {}).catch(() => {});
    }
  }
  function closeProduct() {
    setPhotoViewerOpen(false);
    setSelectedProduct(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('product');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  }
  async function copyProductLink(product: Product) {
    const link = productShareUrl(product);
    try {
      await navigator.clipboard.writeText(link);
      flash('Product link copied. You can paste and share it anywhere.');
    } catch {
      window.prompt('Copy this product link:', link);
    }
  }
  async function copyProductLinkWithReferral(product: Product, referralCode: string) {
    const link = productShareUrl(product, referralCode);
    try {
      await navigator.clipboard.writeText(link);
      flash('Your product affiliate link has been copied.');
    } catch {
      window.prompt('Copy your product affiliate link:', link);
    }
  }
  async function shareAffiliateProduct(product: Product) {
    const link = productShareUrl(product, affiliateApplication?.referralCode);
    const title = product.name + ' | Yakaji Digital Hub';
    const text = product.name + ' — ' + money(product.price) + '. ' + String(product.description || '').slice(0, 160);
    if (navigator.share) {
      try { await navigator.share({ title, text, url: link }); }
      catch (e) { if (!(e instanceof Error && e.name === 'AbortError')) flash('Sharing was not completed. You can copy your affiliate link instead.'); }
    } else {
      await copyProductLinkWithReferral(product, String(affiliateApplication?.referralCode || ''));
    }
  }
  async function shareProduct(product: Product) {
    const url = productShareUrl(product);
    const title = product.name + ' | Yakaji Digital Hub';
    const shareText = product.name + ' — ' + money(product.price) + '. View this product on Yakaji Digital Hub:';
    if (navigator.share) {
      try { await navigator.share({ title, text: shareText, url }); }
      catch (e) { if (!(e instanceof Error && e.name === 'AbortError')) flash('Sharing was not completed. You can copy the product link instead.'); }
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + url), '_blank', 'noopener,noreferrer');
    }
  }
  const cartSubtotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const couponSavings = Math.min(cartSubtotal, Number(appliedCoupon?.discount || 0));
  const transferFee = Number(settings?.customerTransferFee ?? 100);
  const activeUsdtRate = Number(publicCrypto.usdtNgnRate) || DEFAULT_USDT_NGN_RATE;
  const activeCryptoFeeUsdt =
    publicCrypto.transferFeeUsdt === undefined
      ? DEFAULT_CRYPTO_TRANSFER_FEE_USDT
      : Number(publicCrypto.transferFeeUsdt);
  const usdtText = (ngn: number) => formatUsdt(convertNgnToUsdt(ngn, activeUsdtRate));
  const cryptoBreakdown = calculateCryptoCheckoutBreakdown({
    ngnSubtotal: cartSubtotal,
    couponDiscount: couponSavings,
    usdtNgnRate: activeUsdtRate,
    transferFeeUsdt: activeCryptoFeeUsdt,
  });
  const cartTotal =
    customer.paymentMethod === 'Crypto'
      ? cryptoBreakdown.totalNgn
      : Math.max(0, cartSubtotal - couponSavings) +
        (customer.paymentMethod === 'Bank transfer' ? transferFee : 0);
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const cartHasDigitalProducts = cart.some(line =>
    Boolean(
      line.product.isDigital ||
        (line.product.digitalAssetsMeta && line.product.digitalAssetsMeta.length > 0) ||
        isDigitalCategory(line.product.category)
    )
  );
  const activeCryptoWallets = useMemo(() => getActiveCryptoWallets(publicCrypto), [publicCrypto]);
  const enabledWithdrawalUsdtNetworks = useMemo(
    () => getEnabledWithdrawalUsdtNetworks(publicCrypto),
    [publicCrypto]
  );
  const selectedCheckoutCryptoWallet = useMemo(
    () => activeCryptoWallets.find((w) => w.id === cryptoWalletId) || activeCryptoWallets[0] || null,
    [activeCryptoWallets, cryptoWalletId]
  );
  useEffect(() => {
    if (enabledWithdrawalUsdtNetworks.length === 0) return;
    const first = enabledWithdrawalUsdtNetworks[0];
    setCustomerWithdrawalForm((curr) => {
      const valid = enabledWithdrawalUsdtNetworks.some(
        (n) =>
          n.symbol.toUpperCase() === curr.cryptoSymbol.toUpperCase() &&
          n.network.toLowerCase() === curr.cryptoNetwork.toLowerCase()
      );
      if (valid) return curr;
      return { ...curr, cryptoCoin: first.coin, cryptoSymbol: first.symbol, cryptoNetwork: first.network };
    });
    setWithdrawForm((curr) => {
      const valid = enabledWithdrawalUsdtNetworks.some(
        (n) =>
          n.symbol.toUpperCase() === curr.cryptoSymbol.toUpperCase() &&
          n.network.toLowerCase() === curr.cryptoNetwork.toLowerCase()
      );
      if (valid) return curr;
      return { ...curr, cryptoCoin: first.coin, cryptoSymbol: first.symbol, cryptoNetwork: first.network };
    });
  }, [enabledWithdrawalUsdtNetworks]);
  const dailyTrend = adminAnalytics?.dailyTrend || [];
  const monthlyTrend = adminAnalytics?.monthlyTrend || [];
  const orderStatuses = adminAnalytics?.orderStatuses || [];
  const paymentMethods = adminAnalytics?.paymentMethods || [];
  const maxTrendRevenue = Math.max(1, ...monthlyTrend.map((point: any) => Number(point.paidRevenue || 0)));
  const maxTrendOrders = Math.max(1, ...dailyTrend.map((point: any) => Number(point.orders || 0)));

  async function hydrateSignedInUser(signedUser: User) {
    try {
      const [pr, vr] = await Promise.all([
        api.get('/api/profile').catch(() => null),
        api.get('/api/vendor/me').catch(() => null),
      ]);
      const savedProfile = pr?.data?.profile || null;
      setProfile(savedProfile);
      setCustomer(current => ({
        ...current,
        name: savedProfile?.fullName || signedUser.name || current.name,
        phone: savedProfile?.phone || current.phone,
        email: savedProfile?.email || signedUser.email || current.email,
        address: savedProfile?.address || current.address
      }));
      const nextVendor = (vr?.data?.vendor || null) as Vendor | null;
      setVendor(nextVendor);
      syncVendorProfileForm(nextVendor);
      void loadShops();
      void loadMarketAnnouncements();
      void loadProperties();
      void loadProfileProperties();
    } catch { /* profile or vendor optional */ }
  }

  async function completeAuthenticatedUser(signedUser: User, noticeMessage?: string) {
    setUser(signedUser);
    let nextProfile = signedUser?.adminProfile || null;
    setAdminProfile(nextProfile);
    setRecoveryTokens(null);
    setAuthRouteError('');
    setAuthRouteNotice('');
    await hydrateSignedInUser(signedUser);
    const isAdminUser = Boolean(
      signedUser?.isAdmin ||
      signedUser?.isPrimaryOwner ||
      signedUser?.redirectTo === 'admin' ||
      signedUser?.email?.toLowerCase() === PRIMARY_OWNER_EMAIL ||
      (nextProfile?.isAdmin && nextProfile?.status === 'active')
    );
    if (isAdminUser) {
      if (!nextProfile) {
        nextProfile = await refreshMyAdminProfile();
      }
      const ownerFlag = Boolean(
        nextProfile?.isPrimaryOwner ||
        signedUser?.isPrimaryOwner ||
        signedUser?.email?.toLowerCase() === PRIMARY_OWNER_EMAIL
      );
      const canSupportDesk = ownerFlag || (nextProfile ? hasPermission(nextProfile, 'support', 'view') : false);

      setPage('admin');
      if (window.location.pathname !== '/admin') pushCleanPath('/admin');
      window.scrollTo({ top: 0, behavior: 'auto' });
      try {
        if (canSupportDesk) {
          const [supportRes, inbox] = await Promise.all([
            api.get('/api/admin/support/settings'),
            api.get('/api/admin/support/conversations'),
          ]);
          if (supportRes.data?.settings) setSupportAdminSettings(supportRes.data.settings);
          setSupportConversations(inbox.data?.conversations || []);
        }
        await loadAdmin(nextProfile);
      } catch (adminErr) {
        setError(errorText(adminErr));
      }
      flash(noticeMessage || 'Welcome back! Signed in successfully.');
    } else {
      setPage(current =>
        current === 'login' || current === 'signup' || current === 'reset-password' || current === 'admin-invite' ? 'home' : current
      );
      if (['/login', '/signup', '/reset-password', '/admin-invite'].includes(window.location.pathname)) {
        pushCleanPath('/');
      }
      flash(noticeMessage || 'Welcome, ' + (signedUser.name || signedUser.email || 'Customer') + '!');
    }
  }

  async function signIn(modeOrEvent?: 'login' | 'register' | unknown) {
    setError('');
    const initialMode = modeOrEvent === 'register' ? 'register' : 'login';
    try {
      const signedUser = await auth.signInWithRedirect({ initialMode });
      await completeAuthenticatedUser(signedUser);
    } catch (e) {
      if (e instanceof Error && e.message === 'Sign in cancelled.') return;
      setError(errorText(e));
    }
  }
  async function signOut() {
    await auth.signOut();
    setUser(null);
    setAdminProfile(null);
    setProfile(null);
    setVendor(null);
    syncVendorProfileForm(null);
    setFollowedShopIds([]);
    setShops(current => current.map(s => ({ ...s, isFollowed: false })));
    setWalletSummary(null);
    setLikedPropertyIds([]);
    setProfileLikedProperties([]);
    setProfileListedProperties([]);
    setAdminUsers([]);
    setAdminAnalytics(null);
    setAdminSecurity(null);
    setPage('home');
    if (window.location.pathname.startsWith('/admin') || window.location.pathname === '/profile') {
      pushCleanPath('/');
    }
    void loadMarketAnnouncements();
    flash('You have signed out.');
  }
  function addToCart(product: Product, optionOverride?: string, quantityToAdd = 1) {
    if (product.stock < 1) { flash('This product is currently out of stock.'); return; }
    setCart(items => {
      const found = items.find(x => x.product.id === product.id);
      if (found) return items.map(x => x.product.id === product.id ? { ...x, quantity: Math.min(x.quantity + quantityToAdd, product.stock) } : x);
      return [...items, { product, quantity: Math.min(quantityToAdd, product.stock), option: optionOverride || product.options[0] || '' }];
    });
    if (addedTimersRef.current[product.id]) {
      window.clearTimeout(addedTimersRef.current[product.id]);
    }
    setRecentlyAddedIds(prev => ({ ...prev, [product.id]: true }));
    addedTimersRef.current[product.id] = window.setTimeout(() => {
      setRecentlyAddedIds(prev => {
        if (!prev[product.id]) return prev;
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      delete addedTimersRef.current[product.id];
    }, 1150);
    flash('Added to your shopping cart.');
  }
  async function placeOrder(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (customer.paymentMethod === 'Crypto' && (!publicCrypto.enabled || !selectedCheckoutCryptoWallet)) {
        throw new Error('Select an active cryptocurrency wallet network before placing your order.');
      }
      const orderPayload = {
        customerName: customer.name, phone: customer.phone, email: customer.email.trim(),
        address: customer.address,
        couponCode: appliedCoupon?.code || '',
        referralCode: localStorage.getItem('yakaji-affiliate-ref') || '',
        items: cart.map(x => ({ productId: x.product.id, quantity: x.quantity, option: x.option })),
        ...(customer.paymentMethod === 'Crypto' && selectedCheckoutCryptoWallet
          ? {
              cryptoWalletId: selectedCheckoutCryptoWallet.id,
              cryptoTxHash: cryptoTxHash.trim(),
            }
          : {}),
      };
      const r = customer.paymentMethod === 'Wallet'
        ? await api.post('/api/orders/wallet', orderPayload)
        : await api.post('/api/orders', { ...orderPayload, paymentMethod: customer.paymentMethod });

      await submitOrderToFormspree({
        orderNumber: String(r.data?.orderNumber || ''),
        customerName: customer.name,
        phone: customer.phone,
        email: customer.email.trim(),
        address: customer.address,
        paymentMethod: customer.paymentMethod,
        items: cart.map((line) => ({
          productId: line.product.id,
          name: line.product.name,
          quantity: line.quantity,
          unitPrice: line.product.price,
          option: line.option,
        })),
        subtotalNgn: cartSubtotal,
        couponCode: appliedCoupon?.code || '',
        couponDiscountNgn: Number(r.data?.couponDiscount ?? couponSavings),
        transferFeeNgn:
          customer.paymentMethod === 'Crypto'
            ? Number(r.data?.cryptoPayment?.transferFeeNgn ?? cryptoBreakdown.transferFeeNgn)
            : customer.paymentMethod === 'Bank transfer'
            ? transferFee
            : 0,
        totalNgn: Number(r.data?.total ?? cartTotal),
        referralCode: localStorage.getItem('yakaji-affiliate-ref') || '',
        customerUserId: user?.userId || '',
        crypto:
          customer.paymentMethod === 'Crypto' && selectedCheckoutCryptoWallet
            ? {
                coin: selectedCheckoutCryptoWallet.coin,
                symbol: selectedCheckoutCryptoWallet.symbol,
                network: selectedCheckoutCryptoWallet.network,
                address: selectedCheckoutCryptoWallet.address,
                totalUsdt: Number(r.data?.cryptoPayment?.totalUsdt ?? cryptoBreakdown.totalUsdt),
                txHash: cryptoTxHash.trim(),
              }
            : null,
      });

      setCart([]); setCheckoutOpen(false); setCouponCode(''); setAppliedCoupon(null); setCryptoTxHash('');
      setCustomer({
        name: profile?.fullName || user?.name || '',
        phone: profile?.phone || '',
        email: profile?.email || user?.email || '',
        address: profile?.address || '',
        paymentMethod: paystackReady ? 'Paystack' : 'Bank transfer',
      });
      if (customer.paymentMethod === 'Paystack' && r.data.authorizationUrl) {
        window.location.href = r.data.authorizationUrl;
        return;
      }
      if (customer.paymentMethod === 'Bank transfer') {
        setManualTransferOrder({ orderNumber: r.data.orderNumber, total: Number(r.data.total || 0) });
      } else if (customer.paymentMethod === 'Crypto' && r.data?.cryptoPayment) {
        setCryptoPaymentOrder({
          orderNumber: String(r.data.orderNumber || ''),
          total: Number(r.data.total || 0),
          coin: String(r.data.cryptoPayment.coin || ''),
          symbol: String(r.data.cryptoPayment.symbol || ''),
          network: String(r.data.cryptoPayment.network || ''),
          address: String(r.data.cryptoPayment.address || ''),
          instructions: String(r.data.cryptoPayment.instructions || publicCrypto.checkoutNote || ''),
          txHash: String(r.data.cryptoPayment.txHash || ''),
          usdtNgnRate: Number(r.data.cryptoPayment.usdtNgnRate || activeUsdtRate),
          itemsUsdt: Number(r.data.cryptoPayment.itemsUsdt || 0),
          transferFeeUsdt: Number(r.data.cryptoPayment.transferFeeUsdt ?? activeCryptoFeeUsdt),
          transferFeeNgn: Number(r.data.cryptoPayment.transferFeeNgn || 0),
          totalUsdt: Number(r.data.cryptoPayment.totalUsdt || 0),
        });
      } else if (customer.paymentMethod === 'Wallet') {
        const [w, history] = await Promise.all([api.get('/api/wallet'), api.get('/api/customer/orders')]);
        setWalletSummary(w.data); setCustomerOrders(history.data.orders || []);
        if (Array.isArray(r.data?.digitalDownloads) && r.data.digitalDownloads.length > 0) {
          setDigitalSuccessOrder({
            orderId: String(r.data.orderId || ''),
            orderNumber: String(r.data.orderNumber || ''),
            email: r.data.email ? String(r.data.email) : undefined,
            digitalDownloads: r.data.digitalDownloads as OrderDigitalProductBundle[],
            digitalAccessToken: r.data.digitalAccessToken ? String(r.data.digitalAccessToken) : undefined,
            autoEmailSent: Boolean(r.data?.emailDelivery?.digitalProductEmailSent),
            autoEmailedTo: String(r.data?.emailDelivery?.digitalProductEmailRecipient || r.data?.email || ''),
            autoAttachedCount: Number(r.data?.emailDelivery?.digitalProductAttachedCount || 0),
            autoEmailError: String(r.data?.emailDelivery?.digitalProductEmailError || ''),
            emailServiceConfigured:
              typeof r.data?.emailDelivery?.digitalProductEmailConfigured === 'boolean'
                ? r.data.emailDelivery.digitalProductEmailConfigured
                : undefined,
          });
        }
        flash('Order ' + r.data.orderNumber + ' paid successfully. Exactly ' + money(Number(r.data.total)) + ' was deducted from your wallet.');
      } else {
        flash('Order ' + r.data.orderNumber + ' placed successfully.' + (Number(r.data.couponDiscount || 0) ? ' Coupon saved ' + money(Number(r.data.couponDiscount)) + '.' : ''));
      }
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function openWallet(targetTab?: unknown) {
    const resolvedTab = typeof targetTab === 'string' ? resolveWalletTabFromTarget(targetTab) : 'overview';
    setWalletTab(resolvedTab);
    if (window.location.pathname !== '/wallet') pushCleanPath('/wallet');
    if (!user) { setPage('wallet'); await signIn(); return; }
    setError('');
    setPage('wallet');
    window.scrollTo({ top: 0, behavior: 'auto' });
    try {
      const [walletResult, withdrawalResult] = await Promise.all([api.get('/api/wallet'), api.get('/api/customer/withdrawals')]);
      setWalletSummary(walletResult.data);
      setCustomerWithdrawals(withdrawalResult.data.withdrawals || []);
    } catch (e) { setError(errorText(e)); }
  }
  async function refreshWallet() {
    if (!user) return;
    try {
      const [walletResult, withdrawalResult] = await Promise.all([api.get('/api/wallet'), api.get('/api/customer/withdrawals')]);
      setWalletSummary(walletResult.data);
      setCustomerWithdrawals(withdrawalResult.data.withdrawals || []);
      flash('Wallet balance, funding and withdrawal status refreshed.');
    } catch (e) { setError(errorText(e)); }
  }
  async function requestCustomerWithdrawal(e: FormEvent) {
    e.preventDefault(); setCustomerWithdrawalBusy(true); setError('');
    try {
      const isCrypto = customerWithdrawalForm.withdrawMethod === 'crypto';
      const resolvedCustNet = isCrypto
        ? enabledWithdrawalUsdtNetworks.find(
            (n) =>
              n.symbol.toUpperCase() === customerWithdrawalForm.cryptoSymbol.toUpperCase() &&
              n.network.toLowerCase() === customerWithdrawalForm.cryptoNetwork.toLowerCase()
          ) || enabledWithdrawalUsdtNetworks[0] || null
        : null;
      if (isCrypto && !resolvedCustNet) {
        setError('USDT crypto withdrawals are currently paused by Yakaji Digital Hub. Please use Naira Bank Transfer instead.');
        return;
      }
      const payload = isCrypto && resolvedCustNet
        ? {
            withdrawMethod: 'crypto',
            amountUsdt: Number(customerWithdrawalForm.amountUsdt),
            cryptoCoin: resolvedCustNet.coin,
            cryptoSymbol: resolvedCustNet.symbol,
            cryptoNetwork: resolvedCustNet.network,
            cryptoAddress: customerWithdrawalForm.cryptoAddress.trim(),
            cryptoMemo: customerWithdrawalForm.cryptoMemo.trim(),
          }
        : {
            withdrawMethod: 'bank',
            amount: Number(customerWithdrawalForm.amount),
            bankName: customerWithdrawalForm.bankName.trim(),
            accountNumber: customerWithdrawalForm.accountNumber.trim(),
            accountName: customerWithdrawalForm.accountName.trim(),
          };
      const result = await api.post('/api/customer/withdrawals', payload);
      const [walletResult, history] = await Promise.all([api.get('/api/wallet'), api.get('/api/customer/withdrawals')]);
      setWalletSummary(walletResult.data);
      setCustomerWithdrawals(history.data.withdrawals || []);
      setCustomerWithdrawalForm(curr => ({
        ...curr,
        amount: '',
        amountUsdt: '',
        bankName: '',
        accountNumber: '',
        accountName: '',
        cryptoAddress: '',
        cryptoMemo: '',
      }));
      flash(result.data.message || 'Withdrawal request submitted for Yakaji Digital Hub approval.');
    } catch (e) { setError(errorText(e)); }
    finally { setCustomerWithdrawalBusy(false); }
  }
  async function startWalletTopup(e: FormEvent) {
    e.preventDefault();
    const amount = Number(walletTopupAmount);
    if (!Number.isSafeInteger(amount) || amount < 100 || amount > 5000000) { setError('Enter an amount from ₦100 to ₦5,000,000.'); return; }
    const selectedWallet = activeCryptoWallets.find(w => w.id === walletTopupCryptoWalletId) || activeCryptoWallets[0] || null;
    if (walletTopupMethod === 'Crypto' && !selectedWallet) {
      setError('Select an active cryptocurrency receiving network.');
      return;
    }
    setWalletTopupBusy(true); setError('');
    try {
      const payload: Record<string, unknown> = {
        amount,
        paymentMethod: walletTopupMethod,
        email: walletTopupEmail.trim(),
      };
      if (walletTopupMethod === 'Crypto' && selectedWallet) {
        payload.cryptoWalletId = selectedWallet.id;
        if (walletTopupCryptoTxHash.trim()) payload.cryptoTxHash = walletTopupCryptoTxHash.trim();
      }
      const r = await api.post('/api/wallet/topups', payload);
      if (walletTopupMethod === 'Paystack') {
        if (!r.data.authorizationUrl) throw new Error('Paystack did not return a checkout link. Your wallet was not credited. Refresh wallet history or contact support before trying again.');
        window.location.href = r.data.authorizationUrl;
        return;
      }
      if (walletTopupMethod === 'Crypto' && r.data?.cryptoInstructions) {
        setWalletCryptoDetails(r.data.cryptoInstructions);
        setWalletTopupCryptoTxHash('');
      } else {
        setWalletTransferDetails({ reference: r.data.reference, amount: Number(r.data.amount), fee: Number(r.data.fee), total: Number(r.data.total) });
      }
      const walletResult = await api.get('/api/wallet');
      setWalletSummary(walletResult.data);
      setWalletTopupAmount('');
    } catch (e) { setError(errorText(e)); }
    finally { setWalletTopupBusy(false); }
  }
  async function submitWalletTopupCryptoTx(topupId: string, overrideHash?: string) {
    const txHash = (overrideHash ?? walletCryptoTxDrafts[topupId] ?? '').trim();
    if (txHash.length < 4) {
      setError('Enter a valid transaction hash or sender reference (4 to 140 characters).');
      return;
    }
    setWalletCryptoTxBusyId(topupId); setError('');
    try {
      const r = await api.put('/api/wallet/topups/' + encodeURIComponent(topupId) + '/crypto-tx', { txHash });
      setWalletCryptoTxDrafts(prev => ({ ...prev, [topupId]: '' }));
      if (walletCryptoDetails && walletCryptoDetails.topupId === topupId) {
        setWalletCryptoDetails({ ...walletCryptoDetails, txHash });
      }
      const walletResult = await api.get('/api/wallet');
      setWalletSummary(walletResult.data);
      flash(r.data?.message || 'Transaction hash submitted for Yakaji Digital Hub verification.');
    } catch (e) { setError(errorText(e)); }
    finally { setWalletCryptoTxBusyId(''); }
  }
  async function confirmWalletTopup(id: string) {
    try {
      const result = await api.put('/api/admin/wallet-topups/' + id + '/confirm', {});
      await loadAdmin();
      flash(result.data.message || 'Wallet top-up reviewed.');
    } catch (e) { setError(errorText(e)); }
  }
  async function rejectWalletTopup(id: string) {
    if (!window.confirm('Reject this pending wallet top-up? The customer wallet will not be credited.')) return;
    try { await api.put('/api/admin/wallet-topups/' + id + '/reject', {}); await loadAdmin(); flash('Wallet top-up request rejected.'); }
    catch (e) { setError(errorText(e)); }
  }
  async function fundCustomerWallet(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await api.post('/api/admin/customers/' + customerCreditForm.customerId + '/wallet-credit', { amount: Number(customerCreditForm.amount) });
      setCustomerCreditForm({customerId:'',amount:''});
      await loadAdmin();
      flash('Customer wallet funded: ' + money(Number(r.data.amount)) + '. New balance: ' + money(Number(r.data.balance)));
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function fundVendorWallet(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await api.post('/api/admin/vendors/' + vendorCreditForm.vendorId + '/wallet-credit', { amount: Number(vendorCreditForm.amount) }); setVendorCreditForm({vendorId:'',amount:''}); await loadAdmin(); flash('Vendor wallet funded: ' + money(Number(r.data.amount)) + '.'); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function loadProperties() {
    setPropertiesLoading(true);
    try {
      const r = await propertyApi.list();
      setProperties(Array.isArray(r.data?.properties) ? r.data.properties : []);
      setLikedPropertyIds(Array.isArray(r.data?.likedPropertyIds) ? r.data.likedPropertyIds : []);
    } catch {
      // keep existing property list if request fails transiently
    } finally {
      setPropertiesLoading(false);
    }
  }
  async function loadProfileProperties() {
    if (!user) {
      setProfileLikedProperties([]);
      setProfileListedProperties([]);
      return;
    }
    setProfilePropertiesLoading(true);
    try {
      const r = await propertyApi.profileSummary();
      setProfileLikedProperties(Array.isArray(r.data?.likedProperties) ? r.data.likedProperties : []);
      setProfileListedProperties(Array.isArray(r.data?.listedProperties) ? r.data.listedProperties : []);
      if (Array.isArray(r.data?.likedPropertyIds)) {
        setLikedPropertyIds(r.data.likedPropertyIds);
      }
    } catch {
      // ignore if session hasn't exchanged Supabase ID yet
    } finally {
      setProfilePropertiesLoading(false);
    }
  }
  async function toggleLikeProperty(property: PropertyRecord) {
    if (!user || !user.supabaseAuthId) {
      requireAuthForPropertyAction('Sign in with your Supabase account to like and save properties.');
      return;
    }
    const alreadyLiked = likedPropertyIds.includes(property.id);
    setPropertyBusyId(property.id);
    setError('');
    try {
      const res = alreadyLiked
        ? await propertyApi.unlike(property.id)
        : await propertyApi.like(property.id);
      if (Array.isArray(res.data?.likedPropertyIds)) {
        setLikedPropertyIds(res.data.likedPropertyIds);
      } else {
        setLikedPropertyIds((prev) =>
          alreadyLiked ? prev.filter((id) => id !== property.id) : [...new Set([...prev, property.id])]
        );
      }
      await loadProfileProperties();
      flash(alreadyLiked ? 'Removed from your liked properties.' : 'Property liked and saved to your profile.');
    } catch (e: any) {
      if (e?.response?.status === 401) {
        requireAuthForPropertyAction(errorText(e));
        return;
      }
      setError(errorText(e));
    } finally {
      setPropertyBusyId('');
    }
  }
  async function createPropertyListing(payload: {
    title: string;
    description: string;
    listingType: PropertyListingType;
    propertyType: PropertyType;
    price: number;
    location: string;
    bedrooms: number;
    bathrooms: number;
    areaSqm: number;
    imageUrl: string;
    contactPhone: string;
  }): Promise<boolean> {
    if (!user || !user.supabaseAuthId) {
      requireAuthForPropertyAction('Sign in with your Supabase account to list a property.');
      return false;
    }
    try {
      const res = await propertyApi.create(payload);
      if (res.data?.property) {
        setProperties((prev) => [res.data.property, ...prev]);
      }
      await loadProfileProperties();
      flash(res.data?.message || 'Property listed successfully.');
      return true;
    } catch (e: any) {
      if (e?.response?.status === 401) {
        requireAuthForPropertyAction(errorText(e));
        return false;
      }
      throw e;
    }
  }
  async function deletePropertyListing(property: PropertyRecord) {
    if (!user || !user.supabaseAuthId) {
      requireAuthForPropertyAction('Sign in with your Supabase account to manage your properties.');
      return;
    }
    setPropertyBusyId(property.id);
    setError('');
    try {
      await propertyApi.remove(property.id);
      setProperties((prev) => prev.filter((p) => p.id !== property.id));
      setLikedPropertyIds((prev) => prev.filter((id) => id !== property.id));
      setProfileLikedProperties((prev) => prev.filter((p) => p.id !== property.id));
      setProfileListedProperties((prev) => prev.filter((p) => p.id !== property.id));
      flash('Property listing removed.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPropertyBusyId('');
    }
  }
  async function uploadPropertyImageFile(file: File): Promise<string> {
    let classified = await classifySelectedFile(file);
    const base64 = await fileToBase64(file);
    if (!classified) {
      classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type, base64 });
    }
    const res = await propertyApi.uploadImage({
      fileName: file.name,
      contentType: classified?.resolvedMime || file.type || 'image/jpeg',
      base64,
    });
    return String(res.data?.url || '');
  }
  async function openProfile() {
    if (!user) { navigateLogin(); return; }
    setError('');
    setPage('profile');
    if (window.location.pathname !== '/profile') pushCleanPath('/profile');
    try {
      const [r] = await Promise.all([
        api.get('/api/profile'),
        loadProfileProperties(),
      ]);
      setProfile(r.data.profile || null);
      setAvatarFile(null);
    } catch (e) { setError(errorText(e)); }
  }
  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (avatarFile) {
        let classified = await classifySelectedFile(avatarFile);
        const base64 = await fileToBase64(avatarFile);
        if (!classified) {
          classified = classifyProductMediaFile({ fileName: avatarFile.name, contentType: avatarFile.type, base64 });
        }
        if (!classified || classified.kind !== 'image') {
          throw new Error('Choose a valid profile picture.');
        }
        await api.post('/api/profile/avatar', {
          fileName: avatarFile.name,
          contentType: classified.resolvedMime,
          base64,
        });
      }
      const r = await api.put('/api/profile', profile);
      setProfile(r.data.profile || null);
      setAvatarFile(null);
      flash('Your marketplace profile has been saved.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function cancelCustomerOrder(order: Order) {
    if (!window.confirm('Cancel unpaid order ' + order.orderNumber + '?')) return;
    try { await api.put('/api/customer/orders/' + order.id + '/cancel', {}); await loadCustomerOrders(); flash('Your unpaid order has been cancelled.'); }
    catch (e) { setError(errorText(e)); }
  }
  async function submitCustomerCryptoTxHash(orderId: string, txHash: string) {
    setSubmittingCryptoTxOrderId(orderId);
    setError('');
    try {
      const r = await api.put('/api/customer/orders/' + encodeURIComponent(orderId) + '/crypto-tx-hash', {
        cryptoTxHash: txHash,
      });
      if (r.data?.order) {
        setCustomerOrders((prev) => prev.map((item) => (item.id === orderId ? { ...item, ...r.data.order } : item)));
      } else {
        await loadCustomerOrders();
      }
      flash(r.data?.message || 'Transaction hash submitted for verification.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSubmittingCryptoTxOrderId('');
    }
  }
  async function sendSupportMessage(e: FormEvent) {
    e.preventDefault(); if (!supportDraft.trim() || !supportConversation) return;
    supportDictation.stopListening();
    setBusy(true);
    try {
      const r = await api.post('/api/support/messages', { conversationId: supportConversation, message: supportDraft.trim() });
      setSupportDraft('');
      const thread = await api.get('/api/support/messages?conversationId=' + encodeURIComponent(supportConversation));
      setSupportMessages(thread.data.messages || []);
      setSupportStatus((current: any) => ({ ...current, conversation: thread.data.conversation }));
      if (r.data.handedOff) flash('Your request has been sent to a human support agent. Yakaji AI is now paused for this chat.');
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  async function requestHumanSupport() {
    if (!supportConversation) return;
    try {
      await api.post('/api/support/messages', { conversationId: supportConversation, message: 'I want to speak with a human live support agent, please.' });
      const thread = await api.get('/api/support/messages?conversationId=' + encodeURIComponent(supportConversation));
      setSupportMessages(thread.data.messages || []);
      setSupportStatus((current:any) => ({ ...current, conversation: thread.data.conversation }));
      flash('Human support requested. AI replies are paused until the agent finishes or resumes AI support.');
    } catch (e) { setError(errorText(e)); }
  }
  async function sendAdminReply(e: FormEvent) {
    e.preventDefault();
    const message = adminReply.trim();
    const conversationId = activeSupportConversation;
    if (!message || !conversationId || busy) return;
    adminSupportDictation.stopListening();
    setBusy(true);
    setError('');
    try {
      await api.post('/api/admin/support/reply', { conversationId, message });
      setAdminReply('');
      const [thread, inbox] = await Promise.all([
        api.get('/api/support/messages?conversationId=' + encodeURIComponent(conversationId)),
        api.get('/api/admin/support/conversations')
      ]);
      setSupportMessages(thread.data.messages || []);
      setSupportConversations(inbox.data.conversations || []);
      flash('Your private reply was sent to this customer.');
    } catch (e) {
      setError('Reply was not sent: ' + errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function updateSupportAvailability(online: boolean) {
    try {
      const r = await api.put('/api/admin/support/settings', { ...supportAdminSettings, online });
      if (r.data?.settings) setSupportAdminSettings(r.data.settings);
      flash(online ? 'Live support is now available.' : 'Live support is now offline. Customers can still leave messages.');
    } catch (e) { setError(errorText(e)); }
  }
  async function updateSupportConversationStatus(conversationId: string, status: string, mode?: string) {
    try {
      await api.put('/api/admin/support/conversations/' + encodeURIComponent(conversationId), { status, ...(mode ? { mode } : {}) });
      const r = await api.get('/api/admin/support/conversations');
      setSupportConversations(r.data.conversations || []);
      if (activeSupportConversation === conversationId) {
        const m = await api.get('/api/support/messages?conversationId=' + encodeURIComponent(conversationId));
        setSupportMessages(m.data.messages || []);
      }
    } catch (e) { setError(errorText(e)); }
  }
  async function submitProductReview(e: FormEvent) {
    e.preventDefault();
    if (!selectedProduct) return;
    if (!user) {
      await signIn('login');
      return;
    }
    const cleanComment = reviewComment.trim();
    if (reviewRating < 1 || reviewRating > 5) {
      setReviewError('Please select a star rating from 1 to 5 stars.');
      return;
    }
    if (cleanComment.length < 2) {
      setReviewError('Please write at least 2 characters for your product review.');
      return;
    }
    setReviewSubmitting(true);
    setReviewError('');
    setReviewNotice('');
    setError('');
    try {
      const res = await api.post('/api/products/' + selectedProduct.id + '/reviews', {
        rating: reviewRating,
        comment: cleanComment,
      });
      let nextReviews = Array.isArray(res.data?.reviews) ? res.data.reviews : null;
      let nextAvg = Number(res.data?.average ?? 0);
      let nextCount = Number(res.data?.count ?? 0);
      if (!nextReviews) {
        const r = await api.get('/api/products/' + selectedProduct.id + '/reviews');
        nextReviews = r.data.reviews || [];
        nextAvg = Number(r.data.average || 0);
        nextCount = Number(r.data.count || 0);
      }
      const roundedAvg = Math.round(nextAvg * 10) / 10;
      setProductReviews(nextReviews || []);
      setReviewAverage(nextAvg);
      setReviewCount(nextCount);
      setProducts(current =>
        current.map(p => (p.id === selectedProduct.id ? { ...p, averageRating: roundedAvg, reviewCount: nextCount } : p))
      );
      setSelectedProduct(current =>
        current && current.id === selectedProduct.id ? { ...current, averageRating: roundedAvg, reviewCount: nextCount } : current
      );
      const okMsg = String(res.data?.message || 'Your product review has been published. Thank you!');
      setReviewNotice(okMsg);
      flash(okMsg);
    } catch (e) {
      const msg = errorText(e);
      setReviewError(msg);
      setError(msg);
    } finally {
      setReviewSubmitting(false);
    }
  }
  async function adminResetCustomerPassword(userId: string) {
    const nextPw = String(adminUserPwDrafts[userId] || '');
    if (nextPw.length < 8) {
      setError('Customer new password must be at least 8 characters long.');
      return;
    }
    setAdminUserPwBusyId(userId);
    setError('');
    try {
      const r = await api.post('/api/admin/users/' + encodeURIComponent(userId) + '/reset-password', {
        newPassword: nextPw,
        confirmPassword: nextPw,
      });
      setAdminUserPwDrafts(current => ({ ...current, [userId]: '' }));
      setAdminUsers(current =>
        current.map(item =>
          item.id === userId
            ? {
                ...item,
                hasPasswordAccount: true,
                passwordStatus: 'Protected (salted scrypt hash)',
                lastPasswordResetAt: r.data?.lastPasswordResetAt || new Date().toISOString(),
                hasPendingResetCode: false,
              }
            : item
        )
      );
      flash(r.data?.message || 'Customer password updated securely.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAdminUserPwBusyId('');
    }
  }
  async function adminIssueCustomerResetCode(userId: string) {
    setAdminUserPwBusyId('code:' + userId);
    setError('');
    try {
      const r = await api.post('/api/admin/users/' + encodeURIComponent(userId) + '/reset-code', {});
      if (r.data?.code) {
        setAdminUserResetCodes(current => ({
          ...current,
          [userId]: {
            code: String(r.data.code),
            expiresAt: String(r.data.expiresAt || ''),
            emailed: Boolean(r.data.emailed),
          },
        }));
      }
      flash(r.data?.message || '6-digit verification code generated.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAdminUserPwBusyId('');
    }
  }
  function changePhoto(direction: number) {
    if (!photoCount) return;
    setSelectedImageIndex(index => (index + direction + photoCount) % photoCount);
  }
  async function reviewPayment(id: string, decision: 'pending' | 'rejected') {
    const reason = decision === 'rejected'
      ? window.prompt('Reason for rejecting this payment (optional):', 'Payment not received or could not be verified.')
      : '';
    if (decision === 'rejected' && reason === null) return;
    try {
      const r = await api.put('/api/admin/orders/' + id + '/payment-review', { decision, reason: reason || '' });
      await loadAdmin();
      flash(r.data.message || 'Payment review saved.');
    } catch (e) { setError(errorText(e)); }
  }
  async function confirmPayment(id: string, manualPaystack = false) {
    let payload: Record<string, unknown> = {};
    if (manualPaystack) {
      const confirmationNote = window.prompt('You must first check your Paystack dashboard and confirm that this exact order reference and amount show SUCCESS. Enter an audit note (for example: Checked Paystack dashboard; transaction successful; amount and reference match):');
      if (confirmationNote === null || confirmationNote.trim().length < 8) { setError('Manual confirmation cancelled. Enter an audit note after checking Paystack.'); return; }
      if (!window.confirm('Confirm that you personally checked Paystack and verified the successful payment, exact amount and transaction reference? This will mark the payment successful and notify the customer.')) return;
      payload = { manualConfirmation: true, confirmationNote: confirmationNote.trim() };
    }
    try {
      const r = await api.put('/api/admin/orders/' + id + '/payment', payload);
      const patchedOrder = r.data?.order as Partial<Order> | undefined;
      const completedAt = String(patchedOrder?.paymentCompletedAt || new Date().toISOString());
      setOrders(current =>
        current.map(o =>
          o.id === id
            ? { ...o, ...(patchedOrder || {}), paymentStatus: 'completed', paymentCompletedAt: completedAt }
            : o
        )
      );
      setCustomerOrders(current =>
        current.map(o =>
          o.id === id
            ? { ...o, ...(patchedOrder || {}), paymentStatus: 'completed', paymentCompletedAt: completedAt }
            : o
        )
      );
      setDetailOrderFallback(current =>
        current && current.id === id
          ? { ...current, ...(patchedOrder || {}), paymentStatus: 'completed', paymentCompletedAt: completedAt }
          : current
      );
      await loadAdmin();
      flash(r.data.message || 'Payment confirmed and marked Successfully Paid.');
    } catch (e) { setError(errorText(e)); }
  }
  async function resendOrderEmails(id: string) {
    setResendingOrderId(id); setError('');
    try {
      const r = await api.post('/api/admin/orders/' + id + '/resend-emails', {});
      await loadAdmin();
      if (r.data?.sent) flash(r.data.message || 'Payment confirmation emails sent to customer, vendor and admin.');
      else setError(r.data?.message || 'Some payment emails could not be delivered.');
    } catch (e) { setError(errorText(e)); }
    finally { setResendingOrderId(null); }
  }
  async function refreshEmailStatus() {
    try {
      const r = await api.get('/api/admin/email-status');
      if (r.data) setEmailStatus(r.data);
    } catch (e) { setError(errorText(e)); }
  }
  async function refreshPaystackStatus() {
    try {
      const r = await api.get('/api/payments/status?fresh=1');
      const nextStatus = r.data as PaystackStatusSummary;
      const ready = Boolean(nextStatus.paystackConfigured && nextStatus.paystackValid);
      setPaystackStatus(nextStatus);
      setPaystackReady(ready);
      setPaystackMode(String(nextStatus.mode || ''));
      setVendorVerifyPaystackReady(ready);
      flash(nextStatus.message || (ready ? 'Paystack connection verified.' : 'Paystack Secret Key is not connected.'));
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function saveEmailActivitySettings(nextSettings: EmailActivitySettings) {
    setError('');
    try {
      const r = await api.put('/api/admin/email-settings', nextSettings);
      if (r.data?.activitySettings) {
        setEmailStatus((current: any) => ({
          ...(current || {}),
          activitySettings: r.data.activitySettings,
        }));
      }
      flash(r.data?.message || 'SendGrid email activity triggers updated.');
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function sendAdminTestEmail(recipient: string): Promise<{ sent: boolean; message: string }> {
    const r = await api.post('/api/admin/email-test', { recipient });
    await refreshEmailStatus();
    if (r.data?.sent) {
      flash(r.data.message || `Test email sent to ${recipient}.`);
    }
    return {
      sent: Boolean(r.data?.sent),
      message: String(r.data?.message || (r.data?.sent ? 'Test email delivered.' : 'Could not send test email.')),
    };
  }
  async function openAffiliate() {
    setPage('affiliate');
    if (!user) { await signIn(); return; }
    setError('');
    try {
      const params = new URLSearchParams(window.location.search);
      const r = await api.get('/api/affiliate/me');
      const approvedAffiliate = Boolean(r.data.affiliate && ['approved', 'active'].includes(String(r.data.affiliate.status)));
      if (approvedAffiliate) {
        const catalog = await api.get('/api/affiliate/products').catch(() => ({ data: { products: [] } }));
        setAffiliateProducts(catalog.data.products || []);
      } else {
        setAffiliateProducts([]);
      }
      setAffiliateApplication(r.data.affiliate || null);
      setAffiliateDashboard({ commissions: r.data.commissions || [], withdrawals: r.data.withdrawals || [], summary: r.data.summary || {} });
      if (params.get('affiliate') === 'paystack' && params.get('reference')) {
        const verified = await api.post('/api/affiliate/paystack/verify', { reference: params.get('reference') });
        setAffiliateApplication(verified.data.affiliate);
        window.history.replaceState({}, '', window.location.pathname);
        flash('Affiliate registration payment verified. Your application is awaiting Yakaji Digital Hub approval.');
      }
      if (r.data.affiliate) {
        const a = r.data.affiliate;
        setAffiliateForm(current => ({ ...current, fullName: String(a.fullName || current.fullName), phone: String(a.phone || current.phone), whatsapp: String(a.whatsapp || current.whatsapp), address: String(a.address || ''), city: String(a.city || ''), state: String(a.state || ''), socialHandle: String(a.socialHandle || ''), paymentMethod: String(a.registrationPaymentMethod || 'Wallet') }));
      } else {
        setAffiliateForm(current => ({ ...current, fullName: current.fullName || user.name || '', phone: current.phone || profile?.phone || '', whatsapp: current.whatsapp || profile?.whatsapp || '', address: profile?.address || '', city: profile?.city || '', state: profile?.state || '' }));
      }
    } catch (e) { setError(errorText(e)); }
  }
  async function requestAffiliateWithdrawal(e: FormEvent) {
    e.preventDefault(); setAffiliateWithdrawBusy(true); setError('');
    try { const result = await api.post('/api/affiliate/withdrawals', { ...affiliateWithdrawForm, amount: Number(affiliateWithdrawForm.amount) }); setAffiliateWithdrawForm({ amount: '', bankName: '', accountNumber: '', accountName: '' }); await openAffiliate(); flash(result.data.message || 'Withdrawal request submitted.'); }
    catch (e) { setError(errorText(e)); } finally { setAffiliateWithdrawBusy(false); }
  }
  async function applyAsAffiliate(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const selectedWallet = activeCryptoWallets.find(w => w.id === affiliateForm.cryptoWalletId) || activeCryptoWallets[0] || null;
      if (affiliateForm.paymentMethod === 'Crypto' && !selectedWallet) {
        throw new Error('Select an active cryptocurrency receiving network.');
      }
      const payload = {
        ...affiliateForm,
        ...(affiliateForm.paymentMethod === 'Crypto' && selectedWallet
          ? { cryptoWalletId: selectedWallet.id, cryptoTxHash: affiliateForm.cryptoTxHash.trim() }
          : {}),
      };
      const r = await api.post('/api/affiliate/apply', payload);
      setAffiliateApplication(r.data.affiliate);
      if (r.data.authorizationUrl) { window.location.href = r.data.authorizationUrl; return; }
      if (r.data.bankTransfer) {
        setAffiliateTransfer(r.data.bankTransfer);
        setAffiliateCryptoDetails(null);
      } else if (r.data.cryptoPayment) {
        setAffiliateCryptoDetails(r.data.cryptoPayment);
        setAffiliateTransfer(null);
        setAffiliateCryptoTxHash(String(r.data.cryptoPayment.txHash || ''));
      }
      flash(
        affiliateForm.paymentMethod === 'Wallet'
          ? 'Registration fee paid from your wallet. Your application is awaiting Yakaji Digital Hub approval.'
          : affiliateForm.paymentMethod === 'Crypto'
            ? 'Application submitted. Send the exact USDT total and submit your TX hash for Yakaji Digital Hub confirmation.'
            : 'Application submitted. Complete the manual transfer and wait for Yakaji Digital Hub confirmation.'
      );
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function submitAffiliateCryptoTx(e: FormEvent) {
    e.preventDefault();
    const txHash = affiliateCryptoTxHash.trim();
    if (txHash.length < 4) {
      setError('Enter a valid transaction hash or sender reference (4 to 140 characters).');
      return;
    }
    setBusy(true); setError('');
    try {
      const r = await api.put('/api/affiliate/crypto-tx', { txHash });
      if (r.data?.affiliate) setAffiliateApplication(r.data.affiliate);
      if (affiliateCryptoDetails) {
        setAffiliateCryptoDetails({ ...affiliateCryptoDetails, txHash });
      }
      flash(r.data?.message || 'Crypto transaction hash submitted for Yakaji Digital Hub verification.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function applyAsVendor(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const r = await api.post('/api/vendor/apply', shopForm);
      const saved = (r.data.vendor || null) as Vendor | null;
      setVendor(saved);
      syncVendorProfileForm(saved);
      flash('Vendor application submitted. Your shop will open after approval.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function saveVendorProfile(e: FormEvent) {
    e.preventDefault();
    setShopMediaBusy('profile');
    setError('');
    try {
      const r = await api.put('/api/vendor/profile', vendorProfileForm);
      const updated = (r.data?.vendor || null) as Vendor | null;
      if (updated) {
        setVendor(updated);
        syncVendorProfileForm(updated);
      }
      await Promise.all([loadProducts(), loadShops()]);
      flash(r.data?.message || 'Shop profile updated successfully.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setShopMediaBusy('');
    }
  }
  async function uploadVendorShopMedia(kind: 'icon' | 'cover', file: File) {
    let classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type });
    if (!classified) {
      const firstBytes = await peekFileHeaderBytes(file);
      classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type, firstBytes });
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      setError('Shop images must be 15MB or smaller.');
      return;
    }
    setShopMediaBusy(kind);
    setError('');
    try {
      const base64 = await fileToBase64(file);
      if (!classified) {
        classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type, base64 });
      }
      if (!classified || classified.kind !== 'image') {
        throw new Error('Choose a valid photo or image file.');
      }
      const r = await api.post('/api/vendor/shop-media', {
        kind,
        fileName: file.name,
        contentType: classified.resolvedMime,
        base64,
      });
      const updated = (r.data?.vendor || null) as Vendor | null;
      if (updated) {
        setVendor(updated);
        syncVendorProfileForm(updated);
      }
      await loadShops();
      flash(r.data?.message || (kind === 'icon' ? 'Shop icon updated.' : 'Shop cover banner updated.'));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setShopMediaBusy('');
    }
  }
  async function clearVendorShopMedia(kind: 'icon' | 'cover') {
    setShopMediaBusy(kind);
    setError('');
    try {
      const r = await api.put('/api/vendor/profile', {
        [kind === 'icon' ? 'iconPath' : 'coverPath']: '',
      });
      const updated = (r.data?.vendor || null) as Vendor | null;
      if (updated) {
        setVendor(updated);
        syncVendorProfileForm(updated);
      }
      await loadShops();
      flash(kind === 'icon' ? 'Shop icon removed.' : 'Shop cover image removed.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setShopMediaBusy('');
    }
  }
  async function refreshVendorVerification() {
    setVendorVerificationBusy(true);
    setError('');
    try {
      const r = await api.get('/api/vendor/verification');
      setVendorVerification(r.data?.verification || null);
      setVendorVerifyPaystackReady(Boolean(r.data?.paystackConfigured));
      if (r.data?.vendor) {
        setVendor(r.data.vendor as Vendor);
        syncVendorProfileForm(r.data.vendor as Vendor);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorVerificationBusy(false);
    }
  }
  async function startVendorVerificationPayment(payload: {
    tierId: VerificationTierId;
    billingCycle: VerificationBillingCycle;
    durationUnit: VerificationDurationUnit;
    durationCount: number;
    paymentMethod: VerificationPaymentMethod;
  }) {
    setVendorVerificationBusy(true);
    setError('');
    try {
      const r = await api.post('/api/vendor/verification/payment', payload);
      if (r.data?.verification) setVendorVerification(r.data.verification);
      if (r.data?.authorizationUrl) {
        window.location.href = r.data.authorizationUrl;
        return r.data;
      }
      await Promise.all([loadVendor(), loadVendorWorkspace()]);
      if (payload.paymentMethod === 'Wallet') {
        flash('Verification payment confirmed! Now attach your Business CAC and National ID in Step 2.');
      } else {
        flash('Bank transfer details generated. Once Yakaji Digital Hub confirms your transfer, Step 2 unlocks.');
      }
      return r.data;
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorVerificationBusy(false);
    }
  }
  async function verifyVendorPaystack(reference: string) {
    setVendorVerificationBusy(true);
    setError('');
    try {
      const r = await api.post('/api/vendor/verification/paystack/verify', { reference });
      if (r.data?.verification) setVendorVerification(r.data.verification);
      await Promise.all([loadVendor(), loadVendorWorkspace()]);
      flash('Paystack verification payment confirmed! Step 2 is now unlocked.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorVerificationBusy(false);
    }
  }
  async function refreshVendorBoosts() {
    setVendorBoostBusy(true);
    setError('');
    try {
      await loadVendorWorkspace();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorBoostBusy(false);
    }
  }
  async function createVendorProductBoost(payload: BoostCreatePayload): Promise<BoostCreateResponse | null> {
    setVendorBoostBusy(true);
    setError('');
    try {
      const r = await api.post('/api/vendor/boosts', payload);
      const data = (r.data || {}) as BoostCreateResponse;
      if (data.authorizationUrl) {
        return data;
      }
      await Promise.all([loadProducts(), loadVendorWorkspace()]);
      if (payload.paymentMethod === 'Wallet') {
        flash('Product boost paid from wallet and activated! Your listing is now promoted.');
      } else if (payload.paymentMethod === 'Bank transfer') {
        flash('Bank transfer instructions generated. Once admin confirms, your promotion goes live.');
      } else if (payload.paymentMethod === 'Crypto') {
        flash('Crypto boost invoice created. Submit your TX hash if not yet attached.');
      }
      return data;
    } catch (e) {
      setError(errorText(e));
      return null;
    } finally {
      setVendorBoostBusy(false);
    }
  }
  async function verifyVendorBoostPaystack(reference: string) {
    setVendorBoostBusy(true);
    setError('');
    try {
      await api.post('/api/vendor/boosts/paystack/verify', { reference });
      await Promise.all([loadProducts(), loadVendorWorkspace()]);
      flash('Paystack boost payment verified and activated!');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorBoostBusy(false);
    }
  }
  async function submitVendorBoostCryptoTx(boostId: string, txHash: string) {
    setVendorBoostBusy(true);
    setError('');
    try {
      await api.put('/api/vendor/boosts/' + encodeURIComponent(boostId) + '/crypto-tx', { txHash });
      await loadVendorWorkspace();
      flash('Crypto transaction hash submitted for admin verification.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorBoostBusy(false);
    }
  }
  async function updateVendorBoostStatus(boostId: string, action: 'pause' | 'resume' | 'cancel') {
    setVendorBoostBusy(true);
    setError('');
    try {
      await api.post('/api/vendor/boosts/' + encodeURIComponent(boostId) + '/status', { action });
      await Promise.all([loadProducts(), loadVendorWorkspace()]);
      flash(
        action === 'pause'
          ? 'Boost campaign paused.'
          : action === 'resume'
            ? 'Boost campaign resumed!'
            : 'Unpaid boost request cancelled.'
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorBoostBusy(false);
    }
  }
  async function confirmAdminBoostPayment(boostId: string) {
    setAdminBoostBusy(true);
    setError('');
    try {
      await api.post('/api/admin/boosts/' + encodeURIComponent(boostId) + '/confirm-payment', {});
      await Promise.all([loadAdmin(), loadProducts()]);
      flash('Boost payment confirmed and campaign activated on marketplace.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAdminBoostBusy(false);
    }
  }
  async function updateAdminBoostStatus(
    boostId: string,
    status: 'active' | 'paused' | 'rejected' | 'expired',
    reason?: string
  ) {
    setAdminBoostBusy(true);
    setError('');
    try {
      await api.put('/api/admin/boosts/' + encodeURIComponent(boostId) + '/status', { status, reason });
      await Promise.all([loadAdmin(), loadProducts()]);
      flash(`Boost campaign marked as ${status}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAdminBoostBusy(false);
    }
  }
  async function uploadVendorVerificationDocument(kind: 'cac' | 'national_id', file: File) {
    const isPdf = file.type.toLowerCase() === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    let resolvedMime = isPdf ? 'application/pdf' : '';
    if (!resolvedMime) {
      let classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type });
      if (!classified) {
        const firstBytes = await peekFileHeaderBytes(file);
        classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type, firstBytes });
      }
      if (classified?.kind === 'image') {
        resolvedMime = classified.resolvedMime;
      }
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      setError('Verification documents must be 15MB or smaller.');
      return;
    }
    setVendorVerificationDocBusy(kind);
    setError('');
    try {
      const base64 = await fileToBase64(file);
      if (!resolvedMime) {
        const classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type, base64 });
        if (classified?.kind === 'image') resolvedMime = classified.resolvedMime;
      }
      if (!resolvedMime) {
        throw new Error('Upload a valid image or PDF document.');
      }
      const r = await api.post('/api/vendor/verification/document', {
        kind,
        fileName: file.name,
        contentType: resolvedMime,
        base64,
      });
      if (r.data?.verification) setVendorVerification(r.data.verification);
      flash(kind === 'cac' ? 'Business CAC document attached.' : 'National ID card attached.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorVerificationDocBusy('');
    }
  }
  async function submitVendorVerificationKyc(payload: VendorVerificationKycPayload) {
    setVendorVerificationBusy(true);
    setError('');
    try {
      const r = await api.post('/api/vendor/verification/submit', payload);
      if (r.data?.verification) setVendorVerification(r.data.verification);
      await loadVendor();
      flash(r.data?.message || 'Verification details submitted for Yakaji Digital Hub approval.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setVendorVerificationBusy(false);
    }
  }
  function startNewProduct() {
    const ent = getVendorEntitlements(vendor);
    setDraft({
      ...blankDraft,
      affiliateCommissionPercent: !isAdmin && ent.maxAffiliateCommissionPercent === 0 ? '0' : '5',
    });
    setSelectedFiles([]);
    setEditing(false);
  }
  function startEdit(p: Product) {
    const ent = getVendorEntitlements(vendor);
    const existingAffiliate = Number(p.affiliateCommissionPercent ?? 0);
    const initialAffiliate = !isAdmin && ent.maxAffiliateCommissionPercent === 0
      ? String(existingAffiliate)
      : String(existingAffiliate >= 5 ? existingAffiliate : 5);
    setDraft({
      id: p.id,
      name: p.name,
      category: p.category,
      price: String(p.standardPrice ?? p.price),
      description: p.description,
      stock: String(p.stock),
      tag: p.tag,
      options: p.options.join(', '),
      images: p.imagePaths || [],
      videos: p.videoPaths || [],
      affiliateCommissionPercent: initialAffiliate,
      marketplaceCommissionPercent: p.marketplaceCommissionPercent === undefined ? '' : String(p.marketplaceCommissionPercent),
      discountMode: p.discountPrice ? 'manual' : 'none',
      discountValue: p.discountPrice ? String(p.discountPrice) : '',
      discountStartAt: p.discountStartAt ? new Date(p.discountStartAt).toISOString().slice(0, 16) : '',
      discountEndAt: p.discountEndAt ? new Date(p.discountEndAt).toISOString().slice(0, 16) : '',
      digitalProductType: resolveDigitalProductType(p),
      digitalAssets: Array.isArray(p.digitalAssets) ? p.digitalAssets : [],
      digitalDeliveryNote: p.digitalDeliveryNote || '',
      socialMediaDetails: p.category === 'Social Media'
        ? (p.socialMediaDetails ? { ...p.socialMediaDetails } : createDefaultSocialMediaDetails())
        : undefined,
      categorySpecs: p.category !== 'Social Media'
        ? (p.categorySpecs ? { ...p.categorySpecs } : {})
        : undefined,
    });
    setSelectedFiles([]); setEditing(true);
    if (page === 'admin') setAdminWorkspace('catalog');
    window.setTimeout(() => {
      document.getElementById('product-editor')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }
  async function classifySelectedFile(file: File) {
    let classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type });
    if (!classified) {
      const firstBytes = await peekFileHeaderBytes(file);
      classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type, firstBytes });
    }
    return classified;
  }
  async function uploadMedia(): Promise<Media[]> {
    const uploaded: Media[] = [];
    for (const file of selectedFiles) {
      let classified = await classifySelectedFile(file);
      const preKind = classified?.kind;
      const max = preKind === 'video' ? MAX_PRODUCT_VIDEO_BYTES : MAX_PRODUCT_IMAGE_BYTES;
      if (file.size > max) {
        throw new Error(preKind === 'video' ? 'Each video must be 35MB or smaller.' : 'Each photo must be 15MB or smaller.');
      }
      const data = await fileToBase64(file);
      if (!classified) {
        classified = classifyProductMediaFile({ fileName: file.name, contentType: file.type, base64: data });
      }
      if (!classified) {
        throw new Error(`${file.name || 'Selected file'}: Please choose a valid photo or video file.`);
      }
      if (classified.kind === 'video' && file.size > MAX_PRODUCT_VIDEO_BYTES) {
        throw new Error('Each video must be 35MB or smaller.');
      }
      if (classified.kind === 'image' && file.size > MAX_PRODUCT_IMAGE_BYTES) {
        throw new Error('Each photo must be 15MB or smaller.');
      }
      const r = await api.post('/api/media', { fileName: file.name, contentType: classified.resolvedMime, base64: data });
      uploaded.push({ path: r.data.path, url: r.data.url, type: classified.kind });
    }
    return uploaded;
  }
  async function saveProduct(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (!isAdmin) {
        const ent = getVendorEntitlements(vendor);
        if (!ent.allowProductVideos && selectedFiles.length) {
          const classifications = await Promise.all(selectedFiles.map((f) => classifySelectedFile(f)));
          if (classifications.some((c) => c?.kind === 'video')) {
            throw new Error(`Product promo videos are not included in ${ent.planName}. Upgrade to Plus, Premium, or Pro Max.`);
          }
        }
      }
      const socialValidation = validateSocialMediaListingForPublish(draft.category, draft.socialMediaDetails);
      if (!socialValidation.ok) throw new Error(socialValidation.error);
      const media = await uploadMedia();
      const standardPrice = Number(draft.price);
      const discountPrice = draft.discountMode === 'manual'
        ? Number(draft.discountValue || 0)
        : draft.discountMode === 'percentage'
          ? Math.round(standardPrice * (1 - Number(draft.discountValue || 0) / 100))
          : 0;
      if (discountPrice > 0 && discountPrice >= standardPrice) throw new Error('Discount price must be lower than the standard price.');
      if (draft.discountMode === 'percentage' && (Number(draft.discountValue) <= 0 || Number(draft.discountValue) >= 100)) throw new Error('Enter a discount percentage between 1 and 99.');
      const preparedSocialDetails = draft.category === 'Social Media' && draft.socialMediaDetails
        ? {
            ...draft.socialMediaDetails,
            accountLink: sanitizeSocialAccountUrl(draft.socialMediaDetails.accountLink),
            screenshots:
              draft.socialMediaDetails.screenshotPaths &&
              draft.socialMediaDetails.screenshotPaths.length === draft.socialMediaDetails.screenshots.length
                ? draft.socialMediaDetails.screenshotPaths
                : draft.socialMediaDetails.screenshots,
          }
        : undefined;
      const payload = {
        name: draft.name, category: draft.category, price: standardPrice, discountPrice,
        discountStartAt: draft.discountStartAt ? new Date(draft.discountStartAt).toISOString() : '',
        discountEndAt: draft.discountEndAt ? new Date(draft.discountEndAt).toISOString() : '',
        description: draft.description, stock: Number(draft.stock), tag: draft.tag,
        affiliateCommissionPercent: Number(draft.affiliateCommissionPercent),
        ...(isAdmin && draft.marketplaceCommissionPercent !== '' ? { marketplaceCommissionPercent: Number(draft.marketplaceCommissionPercent) } : {}),
        options: draft.options.split(',').map(x => x.trim()).filter(Boolean),
        images: [...draft.images, ...media.filter(x => x.type === 'image').map(x => x.path)],
        videos: [...draft.videos, ...media.filter(x => x.type === 'video').map(x => x.path)],
        digitalProductType: draft.digitalProductType,
        digitalDeliveryNote: draft.digitalDeliveryNote.trim(),
        digitalAssets: draft.digitalAssets,
        ...(preparedSocialDetails ? { socialMediaDetails: preparedSocialDetails } : {}),
        ...(draft.category !== 'Social Media' ? { categorySpecs: draft.categorySpecs || {} } : {}),
      };
      if (editing && draft.id) await api.put((isAdmin ? '/api/admin/products/' : '/api/vendor/products/') + draft.id, payload);
      else await api.post(isAdmin ? '/api/admin/products' : '/api/vendor/products', payload);
      await loadProducts();
      if (page === 'admin') await loadAdmin(); else await loadVendorWorkspace();
      startNewProduct(); flash(editing ? 'Product updated.' : 'Product submitted. It will appear after approval.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function applyCoupon() {
    if (!couponCode.trim()) { setError('Enter a coupon code first.'); return; }
    if (!cart.length) { setError('Add products to your cart before applying a coupon.'); return; }
    setCouponBusy(true); setError('');
    try {
      const result = await api.post('/api/coupons/validate', {
        code: couponCode.trim(),
        items: cart.map(line => ({ productId: line.product.id, quantity: line.quantity }))
      });
      setAppliedCoupon(result.data);
      flash('Coupon ' + result.data.code + ' applied. You save ' + money(Number(result.data.discount)) + '.');
    } catch (e) {
      setAppliedCoupon(null);
      setError(errorText(e));
    } finally { setCouponBusy(false); }
  }
  async function saveVendorCoupon(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api.post('/api/vendor/coupons', {
        ...couponDraft,
        discountValue: Number(couponDraft.discountValue),
        minOrderAmount: Number(couponDraft.minOrderAmount || 0),
        maxDiscount: Number(couponDraft.maxDiscount || 0),
        usageLimit: Number(couponDraft.usageLimit || 0),
        startsAt: couponDraft.startsAt ? new Date(couponDraft.startsAt).toISOString() : '',
        expiresAt: couponDraft.expiresAt ? new Date(couponDraft.expiresAt).toISOString() : ''
      });
      setCouponDraft({ code: '', discountType: 'percentage', discountValue: '10', productIds: [], minOrderAmount: '', maxDiscount: '', usageLimit: '0', startsAt: '', expiresAt: '' });
      const refreshed = await api.get('/api/vendor/coupons');
      setVendorCoupons(refreshed.data.coupons || []);
      flash('Coupon created successfully.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function saveAdminCoupon(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await api.post('/api/admin/coupons', {
        ...adminCouponDraft,
        discountValue: Number(adminCouponDraft.discountValue),
        minOrderAmount: Number(adminCouponDraft.minOrderAmount || 0),
        maxDiscount: Number(adminCouponDraft.maxDiscount || 0),
        usageLimit: Number(adminCouponDraft.usageLimit || 0),
        startsAt: adminCouponDraft.startsAt ? new Date(adminCouponDraft.startsAt).toISOString() : '',
        expiresAt: adminCouponDraft.expiresAt ? new Date(adminCouponDraft.expiresAt).toISOString() : ''
      });
      setAdminCouponDraft({ code: '', discountType: 'percentage', discountValue: '10', productIds: [], minOrderAmount: '', maxDiscount: '', usageLimit: '0', startsAt: '', expiresAt: '' });
      const refreshed = await api.get('/api/admin/coupons');
      setAdminCoupons(refreshed.data.coupons || []);
      flash('Marketplace coupon created successfully.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function updateAdminCoupon(id: string, status: string) {
    try {
      await api.put('/api/admin/coupons/' + id, { status });
      const refreshed = await api.get('/api/admin/coupons');
      setAdminCoupons(refreshed.data.coupons || []);
      flash('Marketplace coupon status updated.');
    } catch (e) { setError(errorText(e)); }
  }
  async function deleteAdminCoupon(id: string) {
    if (!window.confirm('Delete this marketplace coupon?')) return;
    try {
      await api.delete('/api/admin/coupons/' + id);
      setAdminCoupons(current => current.filter(coupon => coupon.id !== id));
      flash('Marketplace coupon deleted.');
    } catch (e) { setError(errorText(e)); }
  }
  async function updateVendorCoupon(id: string, status: string) {
    try {
      await api.put('/api/vendor/coupons/' + id, { status });
      const refreshed = await api.get('/api/vendor/coupons');
      setVendorCoupons(refreshed.data.coupons || []);
      flash('Coupon status updated.');
    } catch (e) { setError(errorText(e)); }
  }
  async function deleteVendorCoupon(id: string) {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      await api.delete('/api/vendor/coupons/' + id);
      setVendorCoupons(current => current.filter(coupon => coupon.id !== id));
      flash('Coupon deleted.');
    } catch (e) { setError(errorText(e)); }
  }
  async function deleteProduct(id: string) {
    if (!window.confirm('Delete this product?')) return;
    try {
      await api.delete((isAdmin ? '/api/admin/products/' : '/api/vendor/products/') + id);
      await loadProducts(); if (page === 'admin') await loadAdmin(); else await loadVendorWorkspace();
      flash('Product deleted.');
    } catch (e) { setError(errorText(e)); }
  }
  async function openVendor() {
    if (!user) { await signIn(); return; }
    setPage('vendor'); setError('');
    // The vendor profile is already restored during app startup. Show the approved dashboard immediately
    // and refresh its panels in parallel instead of waiting for another profile round trip.
    if (vendor?.status === 'approved') {
      void Promise.all([loadVendorWorkspace(), loadVendor()]).catch(e => setError(errorText(e)));
      return;
    }
    try {
      const currentVendor = await loadVendor();
      if (currentVendor?.status === 'approved') await loadVendorWorkspace();
    } catch (e) { setError(errorText(e)); }
  }
  async function openAdmin(targetSection?: string) {
    if (!isAdmin) { await signIn(); return; }
    const sectionParam = targetSection || new URLSearchParams(window.location.search).get('section') || '';
    if (sectionParam) {
      setAdminWorkspace(resolveWorkspaceForAdminTarget(sectionParam, adminWorkspacePerms));
    }
    setPage('admin');
    setError('');
    if (window.location.pathname !== '/admin') pushCleanPath('/admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
    try {
      const profile = adminProfile || user?.adminProfile || await refreshMyAdminProfile();
      const canSupportDesk =
        isPrimaryOwner ||
        Boolean(profile?.isPrimaryOwner) ||
        Boolean(profile && hasPermission(profile, 'support', 'view'));
      const supportTask = canSupportDesk
        ? Promise.all([
            api.get('/api/admin/support/settings'),
            api.get('/api/admin/support/conversations'),
          ]).then(([supportRes, inbox]) => {
            if (supportRes.data?.settings) setSupportAdminSettings(supportRes.data.settings);
            setSupportConversations(inbox.data?.conversations || []);
          })
        : Promise.resolve();
      await Promise.all([loadAdmin(profile), supportTask]);
      if (sectionParam) scrollToElementSoon(sectionParam);
    } catch (e) { setError(errorText(e)); }
  }
  async function openAdminOrderHistory() {
    if (!isAdmin) { await signIn(); return; }
    setPage('admin-history');
    setError('');
    if (window.location.pathname !== '/admin/order-history') pushCleanPath('/admin/order-history');
    window.scrollTo({ top: 0, behavior: 'auto' });
    try {
      await loadAdmin();
    } catch (e) { setError(errorText(e)); }
  }
  async function saveSettings(){try{const r=await api.put('/api/admin/settings',settings);setSettings(current => normalizeMarketSettings(r.data?.settings, current));flash('Marketplace fees and commission saved.');}catch(e){setError(errorText(e));}}
  async function saveAdminCryptoSettings(nextSettings: CryptoSettings) {
    setCryptoSettingsBusy(true);
    setError('');
    try {
      const r = await api.put('/api/admin/crypto-settings', nextSettings);
      const saved = normalizeCryptoSettings(r.data?.crypto || nextSettings);
      setCryptoSettings(saved);
      setPublicCrypto(sanitizeCryptoSettingsForPublic(saved));
      const active = getActiveCryptoWallets(saved);
      if (active.length) {
        setCryptoWalletId((curr) => (curr && active.some((w) => w.id === curr) ? curr : active[0].id));
      } else {
        setCryptoWalletId('');
      }
      flash(r.data?.message || 'Cryptocurrency checkout methods saved and published.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setCryptoSettingsBusy(false);
    }
  }
  async function syncAdminGoogleCryptoRate(enableAutoSync: boolean = true) {
    setCryptoRateSyncBusy(true);
    setError('');
    try {
      const r = await api.post('/api/admin/crypto-settings/sync-google-rate', {
        enableAutoSync,
        enabled: cryptoSettings.enabled,
        transferFeeUsdt: cryptoSettings.transferFeeUsdt,
        checkoutNote: cryptoSettings.checkoutNote,
      });
      const saved = normalizeCryptoSettings(r.data?.crypto || cryptoSettings);
      setCryptoSettings(saved);
      setPublicCrypto(sanitizeCryptoSettingsForPublic(saved));
      flash(r.data?.message || `Live USDT rate synced: 1 USDT = ₦${saved.usdtNgnRate.toLocaleString('en-NG')}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setCryptoRateSyncBusy(false);
    }
  }
  async function saveAdminPassword(e: FormEvent) {
    e.preventDefault();
    setError('');
    setAdminPwBusy(true);
    try {
      const r = await api.post('/api/admin/change-password', adminPwForm);
      setAdminPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      const sec = await api.get('/api/admin/security').catch(() => null);
      if (sec?.data) setAdminSecurity(sec.data);
      flash(r.data?.message || 'Owner admin password updated securely.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setAdminPwBusy(false);
    }
  }
  async function runManualBackup() {
    setError('');
    setBackupBusy(true);
    try {
      const r = await api.post('/api/admin/backups/run', {});
      const list = await api.get('/api/admin/backups').catch(() => null);
      if (list?.data?.backups) setAdminBackups(list.data.backups);
      flash(r.data?.message || 'Backup completed and verified.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBackupBusy(false);
    }
  }
  async function verifyBackup(id: string) {
    setError('');
    setBackupBusy(true);
    try {
      const r = await api.post('/api/admin/backups/' + encodeURIComponent(id) + '/verify', {});
      const list = await api.get('/api/admin/backups').catch(() => null);
      if (list?.data?.backups) setAdminBackups(list.data.backups);
      flash(r.data?.message || 'Backup integrity verified.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBackupBusy(false);
    }
  }
  async function restoreBackupSafe(id: string) {
    if (!window.confirm('Recover any missing records from this verified backup without overwriting current live accounts?')) return;
    setError('');
    setBackupBusy(true);
    try {
      const r = await api.post('/api/admin/backups/' + encodeURIComponent(id) + '/restore', {});
      await loadAdmin();
      flash(r.data?.message || 'Safe recovery completed.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBackupBusy(false);
    }
  }
  async function setDefaultAffiliateRates(){
    if (!window.confirm('Set every existing product with no affiliate rate (or below 5%) to 5%? Existing rates of 5% or more will stay unchanged.')) return;
    setBusy(true); setError('');
    try { const r=await api.post('/api/admin/products/affiliate-default',{}); await loadAdmin(); flash('Affiliate rate update complete: '+r.data.updatedCount+' of '+r.data.totalProducts+' products set to 5%.'); }
    catch(e){setError(errorText(e));}
    finally{setBusy(false);}
  }
  async function requestWithdrawal(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const isCrypto = withdrawForm.withdrawMethod === 'crypto';
      const resolvedVendorNet = isCrypto
        ? enabledWithdrawalUsdtNetworks.find(
            (n) =>
              n.symbol.toUpperCase() === withdrawForm.cryptoSymbol.toUpperCase() &&
              n.network.toLowerCase() === withdrawForm.cryptoNetwork.toLowerCase()
          ) || enabledWithdrawalUsdtNetworks[0] || null
        : null;
      if (isCrypto && !resolvedVendorNet) {
        setError('USDT crypto withdrawals are currently paused by Yakaji Digital Hub. Please use Naira Bank Transfer instead.');
        return;
      }
      const payload = isCrypto && resolvedVendorNet
        ? {
            withdrawMethod: 'crypto',
            amountUsdt: Number(withdrawForm.amountUsdt),
            cryptoCoin: resolvedVendorNet.coin,
            cryptoSymbol: resolvedVendorNet.symbol,
            cryptoNetwork: resolvedVendorNet.network,
            cryptoAddress: withdrawForm.cryptoAddress.trim(),
            cryptoMemo: withdrawForm.cryptoMemo.trim(),
          }
        : {
            withdrawMethod: 'bank',
            amount: Number(withdrawForm.amount),
            bankName: withdrawForm.bankName.trim(),
            accountNumber: withdrawForm.accountNumber.trim(),
            accountName: withdrawForm.accountName.trim(),
          };
      await api.post('/api/vendor/withdrawals', payload);
      setWithdrawForm(curr => ({
        ...curr,
        amount: '',
        amountUsdt: '',
        bankName: '',
        accountNumber: '',
        accountName: '',
        cryptoAddress: '',
        cryptoMemo: '',
      }));
      await loadVendorWorkspace();
      flash(isCrypto ? 'Crypto withdrawal request submitted for Yakaji Digital Hub approval.' : 'Withdrawal request submitted for Yakaji Digital Hub approval.');
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function updateWithdrawal(id:string,status:string){try{await api.put('/api/admin/withdrawals/'+id,{status});await loadAdmin();flash('Withdrawal status updated.');}catch(e){setError(errorText(e));}}
  async function updateAffiliateStatus(id:string,status:string) {
    try { await api.put('/api/admin/affiliates/'+id,{status}); await loadAdmin(); flash('Affiliate status updated.'); }
    catch(e) { setError(errorText(e)); }
  }
  async function updateAffiliateWithdrawal(id:string,status:string) {
    try { await api.put('/api/admin/affiliate-withdrawals/'+id,{status}); await loadAdmin(); flash('Affiliate withdrawal updated.'); }
    catch(e) { setError(errorText(e)); }
  }
  async function approveVendor(id: string, status: string) {
    try { await api.put('/api/admin/vendors/' + id, { status }); await loadAdmin(); flash('Vendor status updated.'); }
    catch (e) { setError(errorText(e)); }
  }
  async function confirmAdminVerificationTransfer(vendorId: string) {
    setAdminVerifyBusy(true);
    setError('');
    try {
      await api.post('/api/admin/verifications/' + encodeURIComponent(vendorId) + '/confirm-transfer', {});
      await loadAdmin();
      flash('Verification bank transfer confirmed. Vendor can now attach CAC & National ID.');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAdminVerifyBusy(false);
    }
  }
  async function reviewAdminVerification(vendorId: string, decision: 'approved' | 'rejected' | 'revoked', reason?: string) {
    setAdminVerifyBusy(true);
    setError('');
    try {
      await api.put('/api/admin/verifications/' + encodeURIComponent(vendorId) + '/review', {
        decision,
        reason: reason || '',
      });
      await Promise.all([loadAdmin(), loadProducts(), loadShops()]);
      flash(
        decision === 'approved'
          ? 'Shop verification approved — Blue Verified Tick is now live.'
          : decision === 'rejected'
            ? 'Verification rejected with reason sent to vendor.'
            : 'Shop verification badge revoked.'
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setAdminVerifyBusy(false);
    }
  }
  async function approveProduct(id: string, status: string) {
    try { await api.put('/api/admin/products/' + id + '/review', { status }); await loadAdmin(); flash('Product review status updated.'); }
    catch (e) { setError(errorText(e)); }
  }
  async function changeOrderStatus(id: string, status: string) {
    try {
      await api.put('/api/admin/orders/' + id, { status });
      await loadAdmin();
      flash('Order updated to ' + status + '.');
    } catch (e) { setError(errorText(e)); }
  }
  async function updateAdminOrder(id: string, patch: AdminOrderPatchPayload) {
    try {
      await api.put('/api/admin/orders/' + id, patch);
      await loadAdmin();
      flash(patch.status ? 'Order updated to ' + patch.status + '.' : 'Order details saved.');
    } catch (e) { setError(errorText(e)); }
  }
  function openAdminOrderDetails(order: Order) {
    setDetailOrderFallback(order);
    setDetailOrderId(order.id);
  }
  const activeDetailOrder = useMemo(() => {
    if (!detailOrderId) return null;
    const fromOrders = orders.find(o => o.id === detailOrderId);
    if (fromOrders) return fromOrders;
    for (const u of adminUsers) {
      const list = Array.isArray(u.orders) ? u.orders : Array.isArray(u.recentOrders) ? u.recentOrders : [];
      const found = list.find((o: Order) => o.id === detailOrderId);
      if (found) return found as Order;
    }
    return detailOrderFallback;
  }, [detailOrderId, orders, adminUsers, detailOrderFallback]);
  async function applyBulkOrderStatus() {
    if (!selectedVisibleOrderIds.length) {
      setError('Select at least one active order first.');
      return;
    }
    setBulkOrderBusy(true);
    setError('');
    try {
      const targetIds = [...selectedVisibleOrderIds];
      const r = await api.put('/api/admin/orders/bulk-status', {
        orderIds: targetIds,
        status: bulkOrderStatus,
      });
      setSelectedOrderIds(current => current.filter(id => !targetIds.includes(id)));
      await loadAdmin();
      flash(r.data?.message || `Updated ${targetIds.length} order(s) to ${bulkOrderStatus}.`);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBulkOrderBusy(false);
    }
  }
  function exportActiveOrdersCsv() {
    if (!activeAdminOrders.length) {
      setError('There are no active orders matching the current filter to export.');
      return;
    }
    const escapeCsvCell = (value: unknown, numeric = false) => {
      let str = String(value ?? '');
      if (!numeric && /^[=+\-@\t\r]/.test(str)) {
        str = "'" + str;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };
    const headers = [
      'Order Number',
      'Created At',
      'Order Status',
      'Payment Status',
      'Payment Method',
      'Payment Reference',
      'Customer Name',
      'Customer Email',
      'Customer Phone',
      'Delivery Address',
      'Items Count',
      'Items Summary',
      'Subtotal (NGN)',
      'Transfer Fee (NGN)',
      'Total (NGN)',
      'Courier',
      'Tracking Number',
      'Admin Note',
    ];
    const rows = activeAdminOrders.map((order) => {
      const items = Array.isArray(order.items) ? order.items : [];
      const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
      const itemSummary = items
        .map((item) => `${item.name}${item.option ? ` (${item.option})` : ''} x${item.quantity} @ ${Number(item.price || 0)}`)
        .join(' | ');
      const computedSubtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
      return [
        escapeCsvCell(order.orderNumber),
        escapeCsvCell(order.createdAt ? new Date(order.createdAt).toISOString() : ''),
        escapeCsvCell(order.status),
        escapeCsvCell(order.paymentStatus || 'pending'),
        escapeCsvCell(order.paymentMethod || ''),
        escapeCsvCell(order.paystackReference || order.paymentReference || ''),
        escapeCsvCell(order.customerName || ''),
        escapeCsvCell(order.email || ''),
        escapeCsvCell(order.phone || ''),
        escapeCsvCell(order.address || ''),
        escapeCsvCell(itemCount, true),
        escapeCsvCell(itemSummary),
        escapeCsvCell(Number(order.subtotal ?? computedSubtotal), true),
        escapeCsvCell(Number(order.transferFee ?? 0), true),
        escapeCsvCell(Number(order.total || 0), true),
        escapeCsvCell(order.courier || ''),
        escapeCsvCell(order.trackingNumber || ''),
        escapeCsvCell(order.adminNote || ''),
      ].join(',');
    });
    const csvContent = '\uFEFF' + [headers.map((h) => escapeCsvCell(h)).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filterSuffix = adminOrderFilter === 'all' ? '' : `-${adminOrderFilter.toLowerCase()}`;
    link.href = url;
    link.download = `yakaji-active-orders${filterSuffix}-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    flash(`Exported ${activeAdminOrders.length} active order(s) to CSV.`);
  }

  function renderCategoryIcon(slug: string, size = 18) {
    switch (slug) {
      case 'digital-products': return <Code2 size={size}/>;
      case 'digital-courses': return <GraduationCap size={size}/>;
      case 'social-media': return <Megaphone size={size}/>;
      case 'digital-services': return <Briefcase size={size}/>;
      case 'electronics': return <Laptop size={size}/>;
      case 'fashion': return <Shirt size={size}/>;
      case 'home-living': return <Home size={size}/>;
      case 'special-offers': return <Tag size={size}/>;
      case 'beauty-personal-care': return <Droplets size={size}/>;
      case 'food-groceries': return <Utensils size={size}/>;
      default: return <Package size={size}/>;
    }
  }

  function renderProductCard(p: Product, index = 0) {
    const rating = Number((p as any).averageRating || (p as any).ratingAverage || 0);
    const reviewsTotal = Number((p as any).reviewCount || 0);
    const cardPrimarySrc = p.images?.[0] || p.socialMediaDetails?.screenshots?.[0] || '';
    const cardSecondarySrc = p.images?.[1] || (p.images?.[0] ? p.socialMediaDetails?.screenshots?.[0] : p.socialMediaDetails?.screenshots?.[1]) || '';
    const hasImage = Boolean(cardPrimarySrc) && !failedImages['card:' + p.id];
    const hasAltImage = hasImage && Boolean(cardSecondarySrc) && cardSecondarySrc !== cardPrimarySrc && !failedImages['card-alt:' + p.id];
    const isAdded = Boolean(recentlyAddedIds[p.id]);
    const discountBadge = getProductDiscountBadgeText(p);
    const cardStyle = { '--card-index': Math.min(index, 7) } as CSSProperties;
    const isBoosted = isProductBoostActive(p);
    const socialSummary = p.category === 'Social Media' && p.socialMediaDetails
      ? summarizeSocialMediaBadge(p.socialMediaDetails)
      : '';
    return <article className={'product-card' + (isBoosted ? ' is-promoted-card' : '')} key={p.id} style={cardStyle} onClick={() => openProduct(p)} onKeyDown={e => { if (e.key === 'Enter') openProduct(p); }} role="button" tabIndex={0}>
      <div className={hasAltImage ? 'product-media has-alt-image' : 'product-media'}>
        {hasImage
          ? <>
              <img
                className="product-img-primary"
                src={cardPrimarySrc}
                alt={p.name}
                loading={index < 12 ? 'eager' : 'lazy'}
                decoding="async"
                fetchPriority={index < 4 ? 'high' : undefined}
                referrerPolicy="no-referrer"
                onError={() => markImageFailed('card:' + p.id)}
              />
              {hasAltImage && (
                <img
                  className="product-img-secondary"
                  src={cardSecondarySrc}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed('card-alt:' + p.id)}
                />
              )}
            </>
          : <div className="media-placeholder"><Package size={34}/><span>{p.category}</span></div>}
        <button className={favorites.includes(p.id) ? 'favorite-btn saved' : 'favorite-btn'} aria-label={favorites.includes(p.id) ? `Remove ${p.name} from saved products` : `Save ${p.name}`} onClick={e => { e.stopPropagation(); toggleFavorite(p.id); }}>
          <Heart size={16} fill={favorites.includes(p.id) ? 'currentColor' : 'none'}/>
        </button>
        {discountBadge ? (
          <span className="product-tag is-discount">{discountBadge}</span>
        ) : p.tag ? (
          <span className="product-tag">{p.tag}</span>
        ) : null}
        {p.category === 'Social Media' && p.socialMediaDetails && (
          <span className="product-social-badge">
            <SocialPlatformIcon platform={p.socialMediaDetails.platform} size="sm" customName={p.socialMediaDetails.customPlatformName} />
            <span>{getSocialPlatformMeta(p.socialMediaDetails.platform, p.socialMediaDetails.customPlatformName).name}</span>
          </span>
        )}
        {p.stock < 1 && <span className="sold-out">Out of stock</span>}
        {p.videos?.length > 0 && <span className="video-indicator"><PlayCircle size={13}/> Video</span>}
      </div>
      <div className="product-body">
        <div className="product-meta-line">
          {isBoosted && (
            <>
              <span className="product-promoted-text"><Megaphone size={11} /> Sponsored</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="product-meta-cat">{p.category}</span>
          <span aria-hidden="true">·</span>
          {(() => {
            const cardShop = shops.find(s => s.id === p.vendorId);
            const isVerifiedVendor = Boolean(p.vendorVerified || cardShop?.isVerified);
            const tier = p.vendorVerificationTier || cardShop?.verificationTier;
            const badgeScope = p.vendorBadgeScope || cardShop?.badgeScope || (tier ? getEntitlementsForPlan(tier).badgeScope : 'none');
            const showProductTick = isVerifiedVendor && badgeScope !== 'shop' && badgeScope !== 'none';
            return cardShop ? (
              <button
                type="button"
                className="product-shop-link"
                onClick={(e) => {
                  e.stopPropagation();
                  openPublicShop(p.vendorId);
                }}
              >
                <span>{p.vendorName || 'Yakaji Hub'}</span>
                <VerifiedShopBadge verified={showProductTick} tierId={tier} size="xs" />
              </button>
            ) : (
              <span className="shop-inline-verified">
                <span>{p.vendorName || 'Yakaji Hub'}</span>
                <VerifiedShopBadge verified={showProductTick} tierId={tier} size="xs" />
              </span>
            );
          })()}
        </div>
        <h3>{p.name}</h3>
        {socialSummary && <small className="product-social-summary">{socialSummary}</small>}
        {!socialSummary && p.category !== 'Social Media' && p.categorySpecs && summarizeCategorySpecsLine(p.category, p.categorySpecs, 2) && (
          <small className="product-spec-summary">{summarizeCategorySpecsLine(p.category, p.categorySpecs, 2)}</small>
        )}
        {rating > 0 && <small className="product-rating-line"><Star size={13} fill="currentColor"/> {rating.toFixed(1)} <span>({reviewsTotal})</span></small>}
        <div className="product-price-block">
          {p.discountActive ? <span className="sale-prices tabular-nums">
            <span className="sale-prices-top"><strong>{money(p.price)}</strong><del>{money(p.standardPrice || p.price)}</del></span>
            <small className="price-usdt-line">≈ {usdtText(p.price)}</small>
          </span> : <div className="product-price-stack tabular-nums"><b>{money(p.price)}</b><small className="price-usdt-line">≈ {usdtText(p.price)}</small></div>}
        </div>
        <div className="product-card-actions">
          <button
            type="button"
            className={isAdded ? 'product-add-btn is-added' : 'product-add-btn'}
            disabled={p.stock < 1}
            aria-label={isAdded ? `Added ${p.name}` : p.stock < 1 ? `${p.name} sold out` : `Add ${p.name} to cart`}
            onClick={e => { e.stopPropagation(); addToCart(p); }}
          >
            {isAdded ? <><Check size={14}/> Added</> : <><ShoppingBag size={14}/> {p.stock < 1 ? 'Sold out' : 'Add to Cart'}</>}
          </button>
          <button
            type="button"
            className="product-view-btn"
            aria-label={`View details for ${p.name}`}
            onClick={e => { e.stopPropagation(); openProduct(p); }}
          >
            <Eye size={14}/> <span>View</span>
          </button>
        </div>
        <small className="view-details-hint">
          {socialSummary
            ? `${getSocialListingTypeLabel(p.socialMediaDetails?.listingType)} · View proof & link`
            : (p.isDigital || (p.digitalAssetsMeta && p.digitalAssetsMeta.length > 0))
              ? `${getDigitalProductSummaryLine(resolveDigitalProductType(p), p.digitalAssetsMeta?.length || 0)}`
              : (p.stock > 0 ? `${p.stock} in stock · Instant checkout` : 'Currently unavailable')}
        </small>
      </div>
    </article>;
  }

  return <div className="market">
    <div className="top-strip">
      <div className="top-strip-inner">
        <div className="top-strip-left">
          <span className="top-strip-item"><Globe size={14}/> Worldwide Shipping</span>
          <span className="top-strip-sep" aria-hidden="true">|</span>
          <span className="top-strip-item"><ShieldCheck size={14}/> Secure Payments</span>
          <span className="top-strip-sep" aria-hidden="true">|</span>
          <span className="top-strip-item"><Headphones size={14}/> 24/7 Live Support</span>
        </div>
        <div className="top-strip-right">
          <span className="top-strip-welcome">Welcome to Yakaji Digital Hub!</span>
          <span className="top-strip-sep" aria-hidden="true">|</span>
          {user ? <>
            <button type="button" onClick={openWallet}>Wallet: {money(walletSummary?.balance || 0)}</button>
            <span className="top-strip-sep" aria-hidden="true">|</span>
            <button type="button" onClick={openProfile}>{profile?.fullName || user.email || 'Account'}</button>
          </> : <>
            <button type="button" onClick={navigateLogin}>Sign in</button>
            <span className="top-strip-sep" aria-hidden="true">|</span>
            <button type="button" onClick={navigateSignup}>Create account</button>
          </>}
        </div>
      </div>
    </div>

    <header className="site-header">
      <div className="site-header-inner">
        <button className="brand" onClick={navigateHome} aria-label="Yakaji Digital Hub home">
          <MarketplaceLogo size="md" />
        </button>

        <label className="header-search">
          <Search size={18}/>
          <input
            aria-label="Search marketplace"
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && page !== 'catalog' && page !== 'category') navigateCatalog(); }}
            placeholder="Search for products, categories, courses or sellers..."
          />
          <button
            type="button"
            className="header-search-btn"
            aria-label="Search"
            onClick={() => { if (page !== 'catalog' && page !== 'category') navigateCatalog(); }}
          >
            <Search size={15}/> <span>Search</span>
          </button>
        </label>

        <div className="header-right">
          {user && <button className="header-icon-btn desktop-only-action" onClick={() => void openChatInbox()} aria-label="Messages"><MessageSquare size={17}/><span>Messages</span></button>}
          {user && <button className="header-icon-btn desktop-only-action" onClick={() => { setHighlightedOrderId(''); setPage('orders'); void loadCustomerOrders(); }} aria-label="My orders"><Package size={17}/><span>Orders</span></button>}
          {user && <button className="header-icon-btn" onClick={() => void openNotifications()} aria-label="Notifications"><Bell size={17}/>{unreadNotifications > 0 && <span className="header-count-badge alert">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}<span className="desktop-only-action">Alerts</span></button>}
          <button
            className={showFavoritesOnly && page === 'catalog' ? 'header-icon-btn active desktop-only-action' : 'header-icon-btn desktop-only-action'}
            onClick={() => navigateCatalog({ favoritesOnly: !showFavoritesOnly })}
            aria-label="Saved wishlist"
          >
            <Heart size={17}/>
            <span className="header-btn-sublabel">Wishlist</span>
            {favorites.length > 0 && <span className="header-count-badge">{favorites.length}</span>}
          </button>
          <button className="cart-btn" onClick={() => setCheckoutOpen(true)} aria-label="Open shopping cart">
            <ShoppingBag size={17}/>
            <span className="cart-btn-label">Cart</span>
            <b>{cartCount}</b>
          </button>
          <button className="account-btn desktop-only-action" onClick={user ? openProfile : navigateLogin}>
            <UserRound size={16}/>
            <span>{user ? (profile?.fullName?.split(' ')[0] || 'My Account') : 'My Account'}</span>
          </button>
          {user && <>
            <button className="header-icon-btn desktop-only-action" onClick={openWallet} aria-label="My wallet"><Wallet size={17}/><span>Wallet</span></button>
            <button className="header-icon-btn desktop-only-action" onClick={signOut} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button>
          </>}
          <button type="button" className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu">
            <Menu size={20}/>
          </button>
        </div>
      </div>
    </header>

    <div className="market-nav-wrap">
      <nav className="market-nav" aria-label="Main marketplace navigation">
        <div className="market-nav-cat-dropdown" ref={navCatWrapRef}>
          <button
            type="button"
            className="nav-all-cats-btn"
            aria-expanded={allCategoriesOpen}
            aria-haspopup="menu"
            onClick={() => setAllCategoriesOpen(prev => !prev)}
          >
            <Menu size={16} />
            <span>All Categories</span>
            <ChevronDown size={15} />
          </button>
          {allCategoriesOpen && (
            <div className="nav-cats-menu" role="menu" aria-label="Browse all categories">
              <button type="button" role="menuitem" onClick={() => navigateCatalog()}>
                <LayoutDashboard size={15}/> <span>All Products</span> <ChevronRight size={14}/>
              </button>
              {allCategoryPages.map(catItem => (
                <button
                  type="button"
                  role="menuitem"
                  key={catItem.slug}
                  onClick={() => navigateCategory(catItem.slug)}
                >
                  {renderCategoryIcon(catItem.slug, 15)}
                  <span>{catItem.title}</span>
                  <ChevronRight size={14}/>
                </button>
              ))}
              <button type="button" role="menuitem" onClick={navigateProperties}>
                <Building2 size={15}/> <span>Properties</span> <ChevronRight size={14}/>
              </button>
            </div>
          )}
        </div>

        <div className="market-nav-links">
          <button className={page === 'home' ? 'nav-active' : ''} onClick={navigateHome}><Home size={14}/> Home</button>
          <button className={page === 'catalog' ? 'nav-active' : ''} onClick={() => navigateCatalog()}>All Products</button>
          <button className={page === 'category' && activeCategorySlug === 'special-offers' ? 'nav-active' : ''} onClick={() => navigateCategory('special-offers')}>
            Special Offers <span className="nav-hot-badge">Hot</span>
          </button>
          <button className={(page === 'shops' && shopsInitialMode === 'all') || page === 'shop' ? 'nav-active' : ''} onClick={() => navigateShops('all')}>Verified Sellers</button>
          <button className={page === 'shops' && shopsInitialMode === 'following' ? 'nav-active' : ''} onClick={() => navigateShops('following')}>Following{followedShopIds.length ? ` (${followedShopIds.length})` : ''}</button>
          <button className={page === 'category' && activeCategorySlug === 'digital-products' ? 'nav-active' : ''} onClick={() => navigateCategory('Digital Products')}>Digital Goods</button>
          <button className={page === 'category' && activeCategorySlug === 'digital-courses' ? 'nav-active' : ''} onClick={() => navigateCategory('Digital Courses')}>Courses</button>
        </div>

        <div className="market-nav-portals">
          <button className="nav-portal-link" onClick={openVendor}><Store size={14}/> Vendor Portal</button>
          <button className="nav-portal-link" onClick={openAffiliate}><TrendingUp size={14}/> Affiliate</button>
          <button className="nav-support-cta" onClick={() => setPage('support')}><Headphones size={14}/> Support: 09042497253</button>
          {isAdmin && (
            <button className="nav-portal-link is-admin" onClick={() => void openAdmin()}>
              <ShieldCheck size={14}/> {isPrimaryOwner ? 'Owner' : (adminProfile?.roleName || 'Admin')}
            </button>
          )}
        </div>
      </nav>
    </div>

    {mobileMenuOpen && <div className="mobile-drawer-overlay" onClick={() => setMobileMenuOpen(false)}>
      <aside className="mobile-drawer" onClick={e => e.stopPropagation()} aria-label="Mobile navigation drawer">
        <div className="mobile-drawer-head">
          <MarketplaceLogo size="sm" />
          <button type="button" className="icon-btn" onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation menu"><X size={18}/></button>
        </div>

        <div className="mobile-drawer-group">
          <span className="mobile-drawer-label">Account &amp; Shopping</span>
          {!user ? <>
            <button className="mobile-drawer-item" onClick={navigateLogin}><span><LogIn size={17}/> Sign in</span><ChevronRight size={16}/></button>
            <button className="mobile-drawer-item" onClick={navigateSignup}><span><UserRound size={17}/> Create account</span><ChevronRight size={16}/></button>
          </> : <>
            <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void openProfile(); }}><span><UserRound size={17}/> My Profile</span><ChevronRight size={16}/></button>
            <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void openWallet(); }}><span><Wallet size={17}/> My Wallet</span><b>{money(walletSummary?.balance || 0)}</b></button>
            <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); setHighlightedOrderId(''); setPage('orders'); void loadCustomerOrders(); }}><span><Package size={17}/> My Orders</span><ChevronRight size={16}/></button>
            <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void openChatInbox(); }}><span><MessageSquare size={17}/> Messages</span><ChevronRight size={16}/></button>
            <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void openNotifications(); }}><span><Bell size={17}/> Notifications</span>{unreadNotifications > 0 && <span className="header-count-badge alert">{unreadNotifications}</span>}</button>
          </>}
          <button className="mobile-drawer-item" onClick={() => navigateShops('following')}><span><Store size={17}/> Favorite Shops</span><b>{followedShopIds.length}</b></button>
          <button className="mobile-drawer-item" onClick={() => navigateCatalog({ favoritesOnly: true })}><span><Heart size={17}/> Saved Wishlist</span><b>{favorites.length}</b></button>
          <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); setCheckoutOpen(true); }}><span><ShoppingBag size={17}/> Shopping Cart</span><b>{cartCount}</b></button>
        </div>

        <div className="mobile-drawer-group">
          <span className="mobile-drawer-label">Marketplace Portals</span>
          <button className="mobile-drawer-item" onClick={navigateHome}><span><Store size={17}/> Marketplace Home</span><ChevronRight size={16}/></button>
          <button className="mobile-drawer-item" onClick={navigateProperties}><span><Home size={17}/> Properties &amp; Real Estate</span><ChevronRight size={16}/></button>
          <button className="mobile-drawer-item" onClick={() => navigateShops('all')}><span><Store size={17}/> View Shops</span><ChevronRight size={16}/></button>
          <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void openVendor(); }}><span><Store size={17}/> Vendor Dashboard</span><ChevronRight size={16}/></button>
          <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void openAffiliate(); }}><span><TrendingUp size={17}/> Affiliate Program</span><ChevronRight size={16}/></button>
          <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); setPage('support'); }}><span><Headphones size={17}/> Help &amp; Live Support</span><ChevronRight size={16}/></button>
          {isAdmin && (
            <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void openAdmin(); }}>
              <span><ShieldCheck size={17}/> {isPrimaryOwner ? 'Owner Dashboard' : (adminProfile?.roleName || 'Admin Console')}</span><ChevronRight size={16}/>
            </button>
          )}
        </div>

        <div className="mobile-drawer-group">
          <span className="mobile-drawer-label">Shop by Categories</span>
          <button className="mobile-drawer-item" onClick={() => navigateCatalog()}><span>All Products</span><ChevronRight size={16}/></button>
          {shopShowcaseCategories.map(item => <button key={item.slug} className="mobile-drawer-item" onClick={() => navigateCategory(item.slug)}><span>{item.title}</span><ChevronRight size={16}/></button>)}
          {extraCategoryPages.map(item => <button key={item.slug} className="mobile-drawer-item" onClick={() => navigateCategory(item.slug)}><span>{item.title}</span><ChevronRight size={16}/></button>)}
        </div>

        {user && <div className="mobile-drawer-group">
          <button className="mobile-drawer-item" onClick={() => { setMobileMenuOpen(false); void signOut(); }}><span><LogOut size={17}/> Sign out</span></button>
        </div>}
      </aside>
    </div>}

    {page !== 'admin' && page !== 'admin-history' && page !== 'admin-invite' && page !== 'login' && page !== 'signup' && page !== 'reset-password' && visibleMarketAnnouncements.length > 0 && (
      <div className="ydh-container announcement-board-wrap">
        <Suspense fallback={null}>
          <AnnouncementBoard
            announcements={visibleMarketAnnouncements}
            onDismiss={(id) => void dismissBoardAnnouncement(id)}
            dismissBusyId={dismissAnnouncementBusyId}
            surface={page === 'vendor' ? 'vendor' : page === 'affiliate' ? 'affiliate' : 'market'}
          />
        </Suspense>
      </div>
    )}

    {page === 'admin-invite' && (
      <Suspense fallback={null}>
        <AdminInviteAcceptView
          token={inviteToken}
          onAccepted={completeAuthenticatedUser}
          onBackHome={navigateHome}
        />
      </Suspense>
    )}

    {(page === 'login' || page === 'signup' || page === 'reset-password') && (
      <Suspense fallback={null}>
        <AuthPage
          initialMode={
            page === 'signup'
              ? 'signup'
              : page === 'reset-password'
                ? 'update-password'
                : 'login'
          }
          recoveryTokens={recoveryTokens}
          recoveryResolving={recoveryResolving}
          initialError={authRouteError}
          initialNotice={authRouteNotice}
          onAuthenticated={completeAuthenticatedUser}
          onNavigateMode={(nextMode) => {
            if (nextMode === 'signup') navigateSignup();
            else navigateLogin();
          }}
          onBackHome={navigateHome}
          onOpenPrivacy={navigatePrivacy}
          onOpenTerms={navigateTerms}
        />
      </Suspense>
    )}

    {page === 'home' && <main className="ydh-container">
      <div className="hero-marketplace-grid">
        <aside className="hero-sidebar-cats" aria-label="Marketplace departments">
          {shopShowcaseCategories.map(item => (
            <button
              type="button"
              key={item.slug}
              className="hero-sidebar-cat-btn"
              onClick={() => navigateCategory(item.slug)}
            >
              <span className="hero-sidebar-cat-left">
                <span className="hero-sidebar-cat-icon">{renderCategoryIcon(item.slug, 15)}</span>
                <span>{item.title}</span>
              </span>
              <ChevronRight size={14} />
            </button>
          ))}
          <button type="button" className="hero-sidebar-cat-btn" onClick={navigateProperties}>
            <span className="hero-sidebar-cat-left">
              <span className="hero-sidebar-cat-icon"><Building2 size={15}/></span>
              <span>Properties</span>
            </span>
            <ChevronRight size={14} />
          </button>
        </aside>

        <section
          className="hero-section"
          aria-roledescription="carousel"
          aria-label="Yakaji Digital Hub featured collections"
          onTouchStart={event => setHeroTouchStart(event.touches[0]?.clientX ?? null)}
          onTouchEnd={event => {
            if (heroTouchStart === null) return;
            const delta = event.changedTouches[0]?.clientX - heroTouchStart;
            if (delta < -45) setHeroSlide(current => (current + 1) % heroSlides.length);
            if (delta > 45) setHeroSlide(current => (current - 1 + heroSlides.length) % heroSlides.length);
            setHeroTouchStart(null);
          }}
        >
          <div className={heroSlides[heroSlide].fullBleedScene ? 'hero-card is-full-scene' : 'hero-card'}>
            <button className="hero-arrow hero-arrow-left" type="button" aria-label="Previous slide" onClick={() => setHeroSlide(current => (current - 1 + heroSlides.length) % heroSlides.length)}><ChevronLeft size={20}/></button>
            <div className="hero-copy" key={heroSlide}>
              {heroSlides[heroSlide].eyebrow && <span className="hero-eyebrow">{heroSlides[heroSlide].eyebrow}</span>}
              <h1>
                {heroSlides[heroSlide].title ? <>{heroSlides[heroSlide].title} </> : null}
                <em>{heroSlides[heroSlide].highlight}</em>{' '}
                {heroSlides[heroSlide].ending}
              </h1>
              <p>{heroSlides[heroSlide].description}</p>
              <div className="hero-buttons">
                <button className="primary-btn" type="button" onClick={() => {
                  if (heroSlides[heroSlide].action === 'vendor') void openVendor();
                  else if (heroSlides[heroSlide].category === 'All') navigateCatalog(heroSlide === 3 ? { sort: 'price-low' } : undefined);
                  else navigateCategory(heroSlides[heroSlide].category);
                }}>{heroSlides[heroSlide].button} <ArrowRight size={16}/></button>
                {heroSlide === 0 && <button className="secondary-btn" type="button" onClick={openVendor}>Become a Seller <Store size={16}/></button>}
              </div>
              <div className="hero-trust-meta">
                <span><ShieldCheck size={14}/> {heroSlides[heroSlide].trust[0]}</span>
                <span><Truck size={14}/> {heroSlides[heroSlide].trust[1]}</span>
                <span><CheckCircle2 size={14}/> {heroSlides[heroSlide].trust[2]}</span>
              </div>
            </div>

            <div className="hero-media">
              <img
                src={heroSlides[heroSlide].image}
                alt={heroSlides[heroSlide].visualTitle}
                decoding="async"
                fetchPriority={heroSlide === 0 ? 'high' : undefined}
              />
              <div className="hero-media-scrim"></div>
              {!heroSlides[heroSlide].fullBleedScene && (
                <div className="hero-media-caption">
                  <div>
                    <b>{heroSlides[heroSlide].visualTitle}</b>
                    <small>{heroSlides[heroSlide].visualSubtitle}</small>
                  </div>
                  <small>{heroSlides[heroSlide].footnote}</small>
                </div>
              )}
            </div>

            <button className="hero-arrow hero-arrow-right" type="button" aria-label="Next slide" onClick={() => setHeroSlide(current => (current + 1) % heroSlides.length)}><ChevronRight size={20}/></button>
            <div className="hero-pagination" aria-label="Select slide">
              {heroSlides.map((slide, index) => <button key={slide.highlight + index} type="button" aria-label={`Show slide ${index + 1}`} aria-current={heroSlide === index ? 'true' : undefined} className={heroSlide === index ? 'active' : ''} onClick={() => setHeroSlide(index)} />)}
            </div>
          </div>
        </section>

        <div className="hero-promo-stack" aria-label="Featured offers">
          <article className="hero-side-card is-emerald is-banner-art" onClick={() => navigateCategory('special-offers')} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') navigateCategory('special-offers'); }}>
            <img src={promoBestDealsImg} alt="Wireless headphones best deals banner" className="hero-side-bg" decoding="async" fetchPriority="high" referrerPolicy="no-referrer" />
            <div className="hero-side-scrim" aria-hidden="true"></div>
            <div className="hero-side-card-copy">
              <span className="hero-side-badge">Best Deals</span>
              <h3>Up to<br/>70% OFF</h3>
              <span className="hero-side-cta">Shop Now <ArrowRight size={13}/></span>
            </div>
          </article>

          <article className="hero-side-card is-cobalt is-banner-art" onClick={() => navigateCategory('electronics')} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') navigateCategory('electronics'); }}>
            <img src={promoElectronicsPurpleImg} alt="Electronics special offer laptop banner" className="hero-side-bg" decoding="async" fetchPriority="high" referrerPolicy="no-referrer" />
            <div className="hero-side-scrim" aria-hidden="true"></div>
            <div className="hero-side-card-copy">
              <span className="hero-side-kicker">Special Offer</span>
              <h3>Electronics</h3>
              <span className="hero-side-cta">Shop Now <ArrowRight size={13}/></span>
            </div>
          </article>
        </div>
      </div>

      <section className="benefit-strip is-compact" aria-label="Marketplace assurances">
        <div className="benefit-item"><span className="benefit-icon"><Award size={18}/></span><div><b>Verified Sellers</b></div></div>
        <div className="benefit-item"><span className="benefit-icon"><Tag size={18}/></span><div><b>Amazing Discounts</b></div></div>
        <div className="benefit-item"><span className="benefit-icon"><Star size={18}/></span><div><b>Top Rated Products</b></div></div>
        <div className="benefit-item"><span className="benefit-icon"><ShieldCheck size={18}/></span><div><b>Trusted Marketplace</b></div></div>
        <div className="benefit-item"><span className="benefit-icon"><Globe size={18}/></span><div><b>Global Shipping</b></div></div>
      </section>

      <section className="promo-grid" aria-label="Featured marketplace pillars">
        <article className="promo-card promo-electronics is-banner-photo" onClick={() => navigateCategory('Electronics')}>
          <img src={bannerSmartTvImg} alt="Smart Electronics" className="promo-banner-bg" decoding="async" referrerPolicy="no-referrer" />
          <div className="promo-banner-scrim" aria-hidden="true"></div>
          <div className="promo-card-body">
            <h3>Smart Electronics</h3>
            <p>For a Smarter Life</p>
            <button type="button" onClick={e => { e.stopPropagation(); navigateCategory('Electronics'); }}>Shop Now <ArrowRight size={15}/></button>
          </div>
        </article>
        <article className="promo-card promo-fashion is-banner-photo" onClick={() => navigateCategory('Fashion')}>
          <img src={bannerFashionGoldImg} alt="Fashion and Lifestyle" className="promo-banner-bg" decoding="async" referrerPolicy="no-referrer" />
          <div className="promo-banner-scrim is-gold" aria-hidden="true"></div>
          <div className="promo-card-body">
            <h3>Fashion &amp; Lifestyle</h3>
            <p>Trendy Styles</p>
            <button type="button" onClick={e => { e.stopPropagation(); navigateCategory('Fashion'); }}>Shop Now <ArrowRight size={15}/></button>
          </div>
        </article>
        <article className="promo-card promo-digital is-banner-photo" onClick={() => navigateCategory('Digital Products')}>
          <img src={bannerDigitalGreenImg} alt="Digital Products" className="promo-banner-bg" decoding="async" referrerPolicy="no-referrer" />
          <div className="promo-banner-scrim is-green" aria-hidden="true"></div>
          <div className="promo-card-body">
            <h3>Digital Products</h3>
            <p>Learn &amp; Grow</p>
            <button type="button" onClick={e => { e.stopPropagation(); navigateCategory('Digital Products'); }}>Shop Now <ArrowRight size={15}/></button>
          </div>
        </article>
      </section>

      {curatedHomeSections.promoted.length >= 3 ? (
        <PromotedShowcaseCarousel
          products={curatedHomeSections.promoted}
          eyebrow="SPONSORED MARKETPLACE ADS"
          title="Sponsored Products"
          subtitle="Vendor-sponsored adverts continuously cycling across Yakaji Digital Hub."
          ctaLabel="Explore Marketplace"
          onCtaClick={() => navigateCatalog({ sort: 'featured' })}
          renderCard={(product, index) => renderProductCard(product, index)}
          onVisibleProductsChange={recordBoostImpressions}
          ariaLabel="Sponsored Picks from Yakaji Vendors"
        />
      ) : curatedHomeSections.promoted.length > 0 && (
        <SponsoredAdBanner
          products={curatedHomeSections.promoted}
          variant="spotlight"
          eyebrow="SPONSORED MARKETPLACE ADVERT"
          title="Sponsored Products"
          subtitle="Featured boosted products circulating live across Yakaji Digital Hub."
          cycleTick={marketAdCycleTick}
          money={money}
          usdtText={usdtText}
          isAddedMap={recentlyAddedIds}
          resolveShopVerification={resolveShopVerificationForAd}
          onOpenProduct={openProduct}
          onAddToCart={addToCart}
          onOpenShop={openPublicShop}
          onPromoteClick={openVendor}
          onExploreMarketplace={() => navigateCatalog({ sort: 'featured' })}
          onVisibleProductChange={(prod) => recordBoostImpressions([prod])}
        />
      )}

      <section className="market-section" id="market">
        <div className="section-head">
          <div>
            <span className="eyebrow">HANDPICKED FROM OUR LIVE CATALOGUE</span>
            <h2>Trending Products</h2>
            <p>Popular listings currently available from verified Yakaji Digital Hub vendors.</p>
          </div>
          <button className="view-all-link" onClick={() => navigateCatalog()}>View All Products <ArrowRight size={15}/></button>
        </div>

        <div className="market-search-inline">
          <form className="search-field" onSubmit={e => { e.preventDefault(); navigateCatalog(); }}>
            <Search size={18}/>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products, categories or sellers..."/>
          </form>
        </div>

        {homeTrendingProducts.length ? <>
          <div className="product-grid">{homeTrendingProducts.map((product, index) => renderProductCard(product, index))}</div>
          <div className="trending-footer-cta">
            <button type="button" className="secondary-btn" onClick={() => navigateCatalog()}>
              Browse Complete Catalog ({approvedProducts.length}) <ArrowRight size={16}/>
            </button>
          </div>
        </> : !catalogReady && !search.trim() ? (
          <div className="product-grid" aria-busy="true" aria-label="Preparing marketplace listings">
            {[0, 1, 2, 3].map(slot => (
              <div className="product-card product-card-skeleton" key={slot}>
                <div className="product-media" />
                <div className="product-body">
                  <div className="skeleton-line short" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line mid" />
                </div>
              </div>
            ))}
          </div>
        ) : <div className="empty-box"><Package size={36}/><h3>No products match your search</h3><p>Clear your search query or explore our complete catalog page.</p><button className="secondary-btn" onClick={() => { setSearch(''); navigateCatalog(); }}>Browse Complete Catalog</button></div>}
      </section>

      {homeSpecialOffers.length > 0 && (
        <section className="market-section" aria-label="Special offers and active discounts">
          <div className="section-head">
            <div>
              <span className="eyebrow">LIMITED-TIME PRICE DROPS</span>
              <h2>Special Offers &amp; Deals</h2>
              <p>Active vendor markdowns and discounted products ready for checkout.</p>
            </div>
            <button className="view-all-link" onClick={() => navigateCatalog({ discountedOnly: true, sort: 'price-low' })}>View All Deals <ArrowRight size={15}/></button>
          </div>
          <div className="product-grid">
            {homeSpecialOffers.map((product, index) => renderProductCard(product, index))}
          </div>
        </section>
      )}

      {approvedProducts.length > 0 && (
        <section className="market-section" aria-label="Curated product collections">
          <div className="section-head section-head-with-tabs">
            <div>
              <span className="eyebrow">DISCOVER MORE ACROSS YAKAJI</span>
              <h2>
                {homeCuratedTab === 'bestSellers'
                  ? 'Best-Selling Products'
                  : homeCuratedTab === 'recentlyAdded'
                    ? 'Recently Added Arrivals'
                    : 'Recommended For You'}
              </h2>
              <p>Switch between top-rated sellers, newest arrivals, and personalized picks from your saved departments.</p>
            </div>
            <div className="home-curated-tabs" role="tablist" aria-label="Curated marketplace sections">
              <button
                type="button"
                role="tab"
                aria-selected={homeCuratedTab === 'bestSellers'}
                className={homeCuratedTab === 'bestSellers' ? 'active' : ''}
                onClick={() => setHomeCuratedTab('bestSellers')}
              >
                Best Sellers
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={homeCuratedTab === 'recentlyAdded'}
                className={homeCuratedTab === 'recentlyAdded' ? 'active' : ''}
                onClick={() => setHomeCuratedTab('recentlyAdded')}
              >
                Recently Added
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={homeCuratedTab === 'recommended'}
                className={homeCuratedTab === 'recommended' ? 'active' : ''}
                onClick={() => setHomeCuratedTab('recommended')}
              >
                Recommended
              </button>
            </div>
          </div>
          <div className="product-grid">
            {(homeCuratedTab === 'bestSellers'
              ? curatedHomeSections.bestSellers
              : homeCuratedTab === 'recentlyAdded'
                ? curatedHomeSections.recentlyAdded
                : curatedHomeSections.recommended
            ).map((product, index) => renderProductCard(product, index))}
          </div>
        </section>
      )}

      <section className="category-showcase market-section" aria-label="Popular marketplace categories">
        <div className="section-head">
          <div>
            <span className="eyebrow">EXPLORE OUR MARKETPLACE</span>
            <h2>Popular Categories</h2>
            <p>Dedicated visual departments for digital goods, online courses, social media channels, services, and physical products.</p>
          </div>
          <button className="view-all-link" onClick={() => navigateCatalog()}>All Products <ArrowRight size={15}/></button>
        </div>
        <div className="category-card-grid">
          {shopShowcaseCategories.map(item => <button
            key={item.slug}
            className="category-showcase-card"
            onClick={() => navigateCategory(item.slug)}
          >
            <div className="category-card-visual">
              <img src={item.image} alt={item.title} loading="lazy" referrerPolicy="no-referrer" />
              <div className="category-card-scrim" />
              <span className="category-card-icon-badge" aria-hidden="true">{renderCategoryIcon(item.slug, 16)}</span>
              <span className="category-card-go" aria-hidden="true"><ArrowRight size={14}/></span>
            </div>
            <div className="category-card-body">
              <CategoryLogoCluster slug={item.slug} size="sm" />
              <b>{item.title}</b>
              <small>{item.hint}</small>
            </div>
          </button>)}
        </div>
      </section>

      {activeMarketplaceAds.length > 0 && (
        <SponsoredAdBanner
          products={activeMarketplaceAds}
          variant="inline"
          cycleTick={marketAdCycleTick + 1}
          money={money}
          usdtText={usdtText}
          isAddedMap={recentlyAddedIds}
          resolveShopVerification={resolveShopVerificationForAd}
          onOpenProduct={openProduct}
          onAddToCart={addToCart}
          onVisibleProductChange={(prod) => recordBoostImpressions([prod])}
        />
      )}

      {shops.length > 0 && (
        <section className="market-section" aria-label="Featured vendor shops">
          <div className="section-head">
            <div>
              <span className="eyebrow">INDEPENDENT STOREFRONTS</span>
              <h2>{followedShopIds.length ? 'Shops You Follow & Verified Sellers' : 'Verified Marketplace Shops'}</h2>
              <p>Follow your favorite independent sellers to save their storefronts and browse their latest releases.</p>
            </div>
            <div className="home-shops-cta-group">
              {followedShopIds.length > 0 && (
                <button type="button" className="secondary-btn" onClick={() => navigateShops('following')}>
                  <Heart size={14} fill="currentColor" /> Following ({followedShopIds.length})
                </button>
              )}
              <button type="button" className="view-all-link" onClick={() => navigateShops('all')}>
                Explore All Shops <ArrowRight size={15}/>
              </button>
            </div>
          </div>
          <div className="home-shop-strip">
            {filterAndSortShops(shops, { sort: 'popular' }).slice(0, 4).map(shop => {
              const isFollowed = followedShopIds.includes(shop.id) || shop.isFollowed;
              return (
                <article className="home-shop-card" key={shop.id}>
                  <div className="home-shop-card-top" onClick={() => openPublicShop(shop.id)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') openPublicShop(shop.id); }}>
                    <ShopAvatar shopName={shop.shopName} iconUrl={shop.iconUrl} size="sm" />
                    <div className="home-shop-card-copy">
                      <b className="shop-inline-verified">
                        <span>{shop.shopName}</span>
                        <VerifiedShopBadge verified={shop.isVerified} tierId={shop.verificationTier} size="xs" />
                      </b>
                      <small className="tabular-nums">
                        {shop.productCount} item{shop.productCount === 1 ? '' : 's'} · {shop.followerCount} follower{shop.followerCount === 1 ? '' : 's'}
                      </small>
                    </div>
                  </div>
                  <div className="home-shop-card-actions">
                    <button
                      type="button"
                      className={isFollowed ? 'follow-shop-btn is-following sm' : 'follow-shop-btn sm'}
                      disabled={followBusyId === shop.id}
                      onClick={() => void toggleFollowShop(shop)}
                    >
                      {isFollowed ? <Check size={13} /> : <Heart size={13} />}
                      <span>{isFollowed ? 'Following' : 'Follow'}</span>
                    </button>
                    <button type="button" className="secondary-btn" onClick={() => openPublicShop(shop.id)}>
                      Visit
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="home-shops-section" aria-label="Featured Properties">
        <div className="section-head">
          <div>
            <span className="eyebrow">REAL ESTATE &amp; LISTINGS</span>
            <h2>Featured Properties</h2>
            <p>Browse houses, apartments, land, and commercial spaces. Sign in to like listings or publish your own property.</p>
          </div>
          <div className="home-shop-head-actions">
            <button type="button" className="view-all-link" onClick={navigateProperties}>
              Browse All Properties
            </button>
            <button type="button" className="primary-btn" onClick={navigateListProperty}>
              <Plus size={15} /> List a Property
            </button>
          </div>
        </div>
        {properties.length > 0 ? (
          <div className="prop-grid">
            {properties.slice(0, 3).map((property) => {
              const isLiked = likedPropertyIds.includes(property.id);
              const isBusy = propertyBusyId === property.id;
              return (
                <article
                  className="product-card prop-card"
                  key={property.id}
                  onClick={navigateProperties}
                  onKeyDown={(e) => { if (e.key === 'Enter') navigateProperties(); }}
                  role="button"
                  tabIndex={0}
                >
                  <div className="product-media">
                    {property.imageUrl ? (
                      <img src={property.imageUrl} alt={property.title} loading="lazy" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="media-placeholder">
                        <Building2 size={32} />
                        <span>{PROPERTY_TYPE_LABELS[property.propertyType] || 'Property'}</span>
                      </div>
                    )}
                    <span className="product-tag">{LISTING_TYPE_LABELS[property.listingType] || 'For Sale'}</span>
                    <button
                      type="button"
                      className={isLiked ? 'favorite-btn saved' : 'favorite-btn'}
                      disabled={isBusy}
                      aria-label={isLiked ? `Remove ${property.title} from liked properties` : `Like and save ${property.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleLikeProperty(property);
                      }}
                    >
                      <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="product-body">
                    <div className="product-meta-line">
                      <span className="product-meta-cat">{formatPropertySpecsLine(property)}</span>
                    </div>
                    <h3>{property.title}</h3>
                    <div className="prop-location-line">
                      <MapPin size={13} />
                      <span>{property.location}</span>
                    </div>
                    <p className="prop-desc-excerpt">{property.description}</p>
                    <div className="product-foot">
                      <div className="product-price-stack tabular-nums">
                        <b>{money(property.price)}</b>
                        <small className="price-usdt-line">By {property.ownerName}</small>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateProperties();
                        }}
                      >
                        View Listing
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-box">
            <Building2 size={32} />
            <h3>Properties &amp; Real Estate Directory</h3>
            <p>Sign in with your Supabase account to list houses, apartments, land, or commercial properties and save your favourites.</p>
            <div className="profile-empty-actions">
              <button type="button" className="primary-btn" onClick={navigateListProperty}>
                <Plus size={15} /> List a Property
              </button>
              <button type="button" className="secondary-btn" onClick={navigateProperties}>
                Explore Properties
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="partner-grid" aria-label="Sell and earn with Yakaji">
        <article className="vendor-callout">
          <div>
            <span className="eyebrow">SELL ON YAKAJI</span>
            <h2>Launch Your Vendor Storefront</h2>
            <p>Reach buyers across digital downloads, courses, services, and physical goods. Manage inventory, coupons, payouts, and customer messages from one dedicated workspace.</p>
          </div>
          <button className="primary-btn" onClick={openVendor}>Start Selling <ArrowRight size={16}/></button>
        </article>
        <article className="vendor-callout affiliate-callout">
          <div>
            <span className="eyebrow">PARTNER EARNINGS</span>
            <h2>Earn with the Affiliate Programme</h2>
            <p>Promote verified marketplace products with unique trackable referral links. Earn vendor-set commissions on completed sales without managing inventory.</p>
          </div>
          <button className="primary-btn" onClick={openAffiliate}>Join Affiliate Programme <TrendingUp size={16}/></button>
        </article>
      </section>
    </main>}

    {page === 'catalog' && <main className="ydh-container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button type="button" onClick={navigateHome}>Marketplace Home</button>
        <span aria-hidden="true">/</span>
        <strong>Complete Product Catalog</strong>
      </nav>

      <section className="page-banner is-visual">
        <div className="page-banner-copy">
          <div className="page-banner-main">
            <span className="page-banner-icon">{renderCategoryIcon('home-living', 22)}</span>
            <div>
              <span className="eyebrow">COMPLETE MARKETPLACE CATALOGUE</span>
              <h1>All Products</h1>
              <p>Browse every verified digital download, online course, social media channel, service, and physical product across Yakaji Digital Hub.</p>
            </div>
          </div>
          <div className="page-banner-meta">
            <span className="page-banner-count">{visibleProducts.length} {visibleProducts.length === 1 ? 'listing' : 'listings'}</span>
          </div>
        </div>
        <div className="page-banner-visual">
          <img src={catalogBannerImage} alt="Yakaji Digital Hub complete marketplace showcase" referrerPolicy="no-referrer" />
        </div>
      </section>

      <section className="catalog-department-strip" aria-label="Browse dedicated category pages">
        {allCategoryPages.map(item => <button
          key={item.slug}
          type="button"
          className="catalog-dept-tile"
          onClick={() => navigateCategory(item.slug)}
        >
          <img src={item.image} alt={item.title} loading="lazy" referrerPolicy="no-referrer" />
          <span>{item.title}</span>
        </button>)}
      </section>

      <div className="catalog-search-row">
        <label className="search-field">
          <Search size={18}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search all products, categories or sellers..."/>
        </label>
      </div>

      <div className="category-list" role="tablist" aria-label="Filter catalog by category">
        <button className={category === 'All' ? 'selected' : ''} onClick={() => setCategory('All')}>All Products</button>
        {categories.map(c => <button key={c} className={category === c ? 'selected' : ''} onClick={() => setCategory(c)}>{c}</button>)}
      </div>

      <div className="catalog-toolbar">
        <span>Showing {visibleProducts.length} of {approvedProducts.length} approved products</span>
        <div className="catalog-toolbar-controls">
          <button className={showDiscountedOnly ? 'filter-chip active' : 'filter-chip'} onClick={() => setShowDiscountedOnly(value => !value)}>
            <Tag size={14}/> On Sale
          </button>
          <button className={showFavoritesOnly ? 'filter-chip active' : 'filter-chip'} onClick={() => setShowFavoritesOnly(value => !value)}>
            <Heart size={14} fill={showFavoritesOnly ? 'currentColor' : 'none'}/> Saved ({favorites.length})
          </button>
          <label className="sort-control">
            Sort by
            <select aria-label="Sort catalog products" value={sortBy} onChange={e => setSortBy(e.target.value)}>
              <option value="featured">Recommended</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="name">Name: A–Z</option>
            </select>
          </label>
        </div>
      </div>

      {visiblePromotedProducts.length >= 3 ? (
        <PromotedShowcaseCarousel
          products={visiblePromotedProducts}
          eyebrow="SPONSORED ADVERTS IN THIS VIEW"
          title={category === 'All' ? 'Sponsored Products' : `Sponsored in ${category}`}
          subtitle="Vendor-promoted adverts circulating automatically across catalog views."
          renderCard={(product, index) => renderProductCard(product, index)}
          onVisibleProductsChange={recordBoostImpressions}
          compact
          ariaLabel="Sponsored catalog listings"
        />
      ) : (visiblePromotedProducts.length > 0 || activeMarketplaceAds.length > 0) && (
        <SponsoredAdBanner
          products={visiblePromotedProducts.length > 0 ? visiblePromotedProducts : activeMarketplaceAds}
          variant="inline"
          cycleTick={marketAdCycleTick}
          money={money}
          usdtText={usdtText}
          isAddedMap={recentlyAddedIds}
          resolveShopVerification={resolveShopVerificationForAd}
          onOpenProduct={openProduct}
          onAddToCart={addToCart}
          onVisibleProductChange={(prod) => recordBoostImpressions([prod])}
        />
      )}

      {circulatingVisibleProducts.length ? <div className="product-grid">{circulatingVisibleProducts.map((product, index) => renderProductCard(product, index))}</div> : !catalogReady && !search.trim() && category === 'All' ? (
        <div className="product-grid" aria-busy="true" aria-label="Preparing catalog listings">
          {[0, 1, 2, 3].map(slot => (
            <div className="product-card product-card-skeleton" key={slot}>
              <div className="product-media" />
              <div className="product-body">
                <div className="skeleton-line short" />
                <div className="skeleton-line" />
                <div className="skeleton-line mid" />
              </div>
            </div>
          ))}
        </div>
      ) : <div className="empty-box"><Package size={36}/><h3>No products match these filters</h3><p>Try clearing your search or category filter to view the complete catalog.</p><button className="secondary-btn" onClick={() => { setCategory('All'); setSearch(''); setShowFavoritesOnly(false); setShowDiscountedOnly(false); }}>Show all products</button></div>}
    </main>}

    {page === 'category' && <main className="ydh-container">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button type="button" onClick={navigateHome}>Marketplace Home</button>
        <span aria-hidden="true">/</span>
        <button type="button" onClick={() => navigateCatalog()}>All Products</button>
        <span aria-hidden="true">/</span>
        <strong>{activeCategoryMeta.title}</strong>
      </nav>

      <section className="page-banner is-visual">
        <div className="page-banner-copy">
          <div className="page-banner-main">
            <span className="page-banner-icon">{renderCategoryIcon(activeCategoryMeta.slug, 24)}</span>
            <div>
              <span className="eyebrow">{activeCategoryMeta.eyebrow}</span>
              <h1>{activeCategoryMeta.title}</h1>
              <p>{activeCategoryMeta.description}</p>
            </div>
          </div>
          <CategoryLogoCluster slug={activeCategoryMeta.slug} size="lg" showLabels />
          <div className="page-banner-meta">
            <span className="page-banner-count">{visibleProducts.length} {visibleProducts.length === 1 ? 'listing' : 'listings'}</span>
            <button type="button" className="secondary-btn" onClick={() => navigateCatalog()}>View All Products <ArrowRight size={15}/></button>
          </div>
        </div>
        <div className="page-banner-visual">
          <img src={activeCategoryMeta.image} alt={activeCategoryMeta.title} referrerPolicy="no-referrer" />
        </div>
      </section>

      <section className="department-highlights" aria-label={`Inside ${activeCategoryMeta.title}`}>
        {activeCategoryMeta.highlights.map(item => (
          <article className="dept-highlight-card" key={item.title}>
            <span className={'dept-highlight-icon accent-' + item.accent}>
              <CategoryHighlightIcon iconKey={item.iconKey} size={20} />
            </span>
            <div>
              <b>{item.title}</b>
              <small>{item.subtitle}</small>
            </div>
          </article>
        ))}
      </section>

      <div className="catalog-search-row">
        <label className="search-field">
          <Search size={18}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search in ${activeCategoryMeta.title}...`}/>
        </label>
      </div>

      <div className="category-list" aria-label="Switch category page">
        <button onClick={() => navigateCatalog()}>All Products</button>
        {allCategoryPages.map(item => <button
          key={item.slug}
          className={activeCategorySlug === item.slug ? 'selected' : ''}
          onClick={() => navigateCategory(item.slug)}
        >
          {item.title}
        </button>)}
      </div>

      {activeCategorySlug === 'social-media' && (
        <div className="social-filter-bar" role="group" aria-label="Filter by social media platform">
          <button
            type="button"
            className={socialPlatformFilter === 'all' ? 'social-filter-btn is-selected' : 'social-filter-btn'}
            onClick={() => setSocialPlatformFilter('all')}
          >
            <Globe size={14} />
            <span>All Platforms</span>
          </button>
          {POPULAR_SOCIAL_PLATFORMS.filter((pl) => pl.id !== 'other').map((pl) => (
            <button
              key={pl.id}
              type="button"
              className={socialPlatformFilter === pl.id ? 'social-filter-btn is-selected' : 'social-filter-btn'}
              onClick={() => setSocialPlatformFilter(pl.id)}
            >
              <SocialPlatformIcon platform={pl.id} size="sm" />
              <span>{pl.name}</span>
            </button>
          ))}
        </div>
      )}

      <div className="catalog-toolbar">
        <span>{visibleProducts.length} {visibleProducts.length === 1 ? 'product' : 'products'} in {activeCategoryMeta.title}</span>
        <div className="catalog-toolbar-controls">
          <button className={showDiscountedOnly ? 'filter-chip active' : 'filter-chip'} onClick={() => setShowDiscountedOnly(value => !value)}>
            <Tag size={14}/> On Sale
          </button>
          <button className={showFavoritesOnly ? 'filter-chip active' : 'filter-chip'} onClick={() => setShowFavoritesOnly(value => !value)}>
            <Heart size={14} fill={showFavoritesOnly ? 'currentColor' : 'none'}/> Saved ({favorites.length})
          </button>
          <label className="sort-control">
            Sort by
            <select aria-label="Sort category products" value={sortBy} onChange={e => setSortBy(e.target.value)}>
              <option value="featured">Recommended</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="name">Name: A–Z</option>
            </select>
          </label>
        </div>
      </div>

      {visiblePromotedProducts.length >= 3 ? (
        <PromotedShowcaseCarousel
          products={visiblePromotedProducts}
          eyebrow={`SPONSORED IN ${activeCategoryMeta.title.toUpperCase()}`}
          title={`Sponsored in ${activeCategoryMeta.title}`}
          subtitle="Boosted vendor adverts circulating live across this category."
          renderCard={(product, index) => renderProductCard(product, index)}
          onVisibleProductsChange={recordBoostImpressions}
          compact
          ariaLabel={`Sponsored products in ${activeCategoryMeta.title}`}
        />
      ) : (visiblePromotedProducts.length > 0 || activeMarketplaceAds.length > 0) && (
        <SponsoredAdBanner
          products={visiblePromotedProducts.length > 0 ? visiblePromotedProducts : activeMarketplaceAds}
          variant="inline"
          cycleTick={marketAdCycleTick}
          money={money}
          usdtText={usdtText}
          isAddedMap={recentlyAddedIds}
          resolveShopVerification={resolveShopVerificationForAd}
          onOpenProduct={openProduct}
          onAddToCart={addToCart}
          onVisibleProductChange={(prod) => recordBoostImpressions([prod])}
        />
      )}

      {circulatingVisibleProducts.length ? <div className="product-grid">{circulatingVisibleProducts.map((product, index) => renderProductCard(product, index))}</div> : <div className="empty-box"><Package size={36}/><h3>No listings in {activeCategoryMeta.title} yet</h3><p>Explore the complete marketplace catalog or choose another category above.</p><button className="primary-btn" onClick={() => navigateCatalog()}>Browse Complete Catalog <ArrowRight size={15}/></button></div>}
    </main>}

    <Suspense fallback={null}>
    {page === 'affiliate' && (
      <AffiliateDashboard
        user={user}
        signIn={signIn}
        navigateHome={navigateHome}
        openAffiliate={openAffiliate}
        busy={busy}
        flash={flash}
        affiliateApplication={affiliateApplication}
        affiliateDashboard={affiliateDashboard}
        affiliateTransfer={affiliateTransfer}
        affiliateProducts={affiliateProducts}
        affiliateForm={affiliateForm}
        setAffiliateForm={setAffiliateForm}
        applyAsAffiliate={applyAsAffiliate}
        affiliateWithdrawForm={affiliateWithdrawForm}
        setAffiliateWithdrawForm={setAffiliateWithdrawForm}
        affiliateWithdrawBusy={affiliateWithdrawBusy}
        requestAffiliateWithdrawal={requestAffiliateWithdrawal}
        copyProductLinkWithReferral={copyProductLinkWithReferral}
        shareAffiliateProduct={shareAffiliateProduct}
        shareProductToNetwork={shareProductToNetwork}
        money={money}
        activeCryptoWallets={activeCryptoWallets}
        activeUsdtRate={activeUsdtRate}
        cryptoTransferFeeUsdt={activeCryptoFeeUsdt}
        affiliateCryptoDetails={affiliateCryptoDetails}
        affiliateCryptoTxHash={affiliateCryptoTxHash}
        setAffiliateCryptoTxHash={setAffiliateCryptoTxHash}
        submitAffiliateCryptoTx={submitAffiliateCryptoTx}
        paystackReady={paystackReady}
      />
    )}
    {page === 'support' && <main className="workspace">
      <button className="back-link" onClick={navigateHome}><ArrowLeft size={16}/> Back to marketplace</button>
      <div className="workspace-heading"><div><span className="eyebrow">YAKAJI CUSTOMER CARE</span><h1>Help & Support Centre</h1><p>Your conversation is private. Only you and authorised marketplace support staff can read it.</p></div></div>
      <div className="support-contact-grid"><a className="support-contact-card" href="https://wa.me/2349042497253" target="_blank" rel="noreferrer"><b>WhatsApp Support</b><strong>09042497253</strong><small>Chat with our team on WhatsApp</small></a><a className="support-contact-card" href="mailto:yakajidigitalhub@gmail.com"><b>Email Support</b><strong>yakajidigitalhub@gmail.com</strong><small>Send us your question or complaint</small></a></div>
      <NetlifyContactForm
        defaultName={profile?.fullName || user?.name || ''}
        defaultEmail={profile?.email || user?.email || ''}
        onSuccess={(msg) => flash(msg)}
      />
      <section className="panel support-chat-panel"><div className="panel-title"><div><h2>Live customer support</h2><p>{supportStatus.online ? 'Support is online. If an agent is busy, you will be placed in the private queue.' : (supportStatus.offlineMessage || 'Live chat is offline. You can still leave a private message or contact us below.')}</p></div><span className="role-label">{supportStatus.online ? 'Support Online' : 'Support Offline'}</span></div>
        {!user ? <div className="panel centered"><h3>Sign in to start a private support conversation</h3><p>Sign-in protects your chat so other customers cannot access your messages.</p><button className="primary-btn" onClick={signIn}>Sign in to chat</button></div> : <>
          <div className="checkout-note"><b>{supportStatus.conversation?.mode === 'human' ? 'Human agent requested / connected' : 'Yakaji AI Assistant is ready'}</b><br/>{supportStatus.conversation?.mode === 'human' ? 'The AI assistant is paused for this conversation. Only a human support agent can reply until the team resumes AI support.' : 'Ask about shopping, orders, payments, vendors, affiliate accounts, wallets, products and how to use the marketplace.'}</div>
          {supportStatus.conversation?.status === 'waiting' && <div className="checkout-note">Your request is waiting for a human support agent{supportStatus.conversation.queuePosition ? ' — queue position ' + supportStatus.conversation.queuePosition : ''}.</div>}
          {supportStatus.conversation?.status === 'on_hold' && <div className="checkout-note">Your human support conversation is currently on hold. The support team will continue when available.</div>}
          {supportStatus.conversation?.status === 'closed' && <div className="checkout-note">This conversation is closed. Start a new chat by reopening Support Centre.</div>}
          <div className="support-messages">{supportMessages.map((m:any)=><div key={m.id} className={'support-message '+m.sender}><small>{m.sender === 'admin' ? 'Yakaji Support' : m.sender === 'customer' ? 'You' : m.sender === 'assistant' ? 'Yakaji AI Assistant' : 'Support'}</small><p>{m.message}</p></div>)}{!supportMessages.length && <p className="muted">Welcome. Ask Yakaji Assistant how to use the marketplace or request a human support agent.</p>}</div>
          <div className="support-chat-actions"><button type="button" className="secondary-btn" onClick={requestHumanSupport} disabled={!supportConversation || supportStatus.conversation?.mode === 'human' || supportStatus.conversation?.status === 'closed'}>Talk to a human agent</button><small>Human support will take over this private conversation and pause AI replies.</small></div>
          <DictationStatusBar listening={supportDictation.listening} interimText={supportDictation.interimText} onStop={supportDictation.stopListening}/>
          <form className="support-send-row" onSubmit={sendSupportMessage}><input required maxLength={1500} value={supportDraft} onChange={e=>setSupportDraft(e.target.value)} placeholder={supportDictation.listening ? 'Listening — speak now or keep typing...' : supportStatus.conversation?.mode === 'human' ? 'Message or dictate to the human support team...' : 'Ask or dictate a question to Yakaji Assistant...'} disabled={!supportConversation || supportStatus.conversation?.status === 'closed'}/><DictateComposerButton supported={supportDictation.supported} listening={supportDictation.listening} disabled={!supportConversation || supportStatus.conversation?.status === 'closed'} onToggle={supportDictation.toggleListening} compact/><button className="primary-btn" disabled={busy || !supportConversation || supportStatus.conversation?.status === 'closed'}>Send <ArrowRight size={16}/></button></form>
        </>}
      </section>
      <section className="panel"><h2>Refund & Return Policy</h2><p>Contact support within 48 hours after delivery if an item is damaged, incorrect or significantly different from its listing. Keep the product, packaging and proof of purchase while your request is reviewed.</p><p>Digital products and services are generally not returnable after delivery, download, access or activation, except where delivery failed, the product is materially defective or applicable law requires otherwise.</p><p>Refunds are not automatic. The support team reviews each request, may ask for photos or order details, and confirms whether it is approved. Approved refunds are returned through the original payment method where possible. Bank-transfer refunds may require verified bank details.</p><p><b>How to request:</b> Send your order number, reason and supporting evidence through this chat, WhatsApp or email. Do not send passwords, card PINs or OTPs.</p></section>
    </main>}
    {page === 'privacy' && (
      <PrivacyPolicyPage
        onBackHome={navigateHome}
        onOpenSupport={() => {
          setPage('support');
          pushCleanPath('/contact');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onOpenTerms={navigateTerms}
        onNotice={flash}
      />
    )}
    {page === 'terms' && (
      <TermsOfServicePage
        onBackHome={navigateHome}
        onOpenSupport={() => {
          setPage('support');
          pushCleanPath('/contact');
          window.scrollTo({ top: 0, behavior: 'auto' });
        }}
        onOpenPrivacy={navigatePrivacy}
        onNotice={flash}
      />
    )}
    {page === 'orders' && <main className="workspace">
      <button className="back-link" onClick={navigateHome}><ArrowLeft size={16}/> Back to marketplace</button>
      <div className="workspace-heading"><div><span className="eyebrow">YOUR PURCHASES &amp; DIGITAL LIBRARY</span><h1>My Orders &amp; Downloads</h1><p>Track deliveries and open instant eBook and course downloads, automatically delivered to your order email on payment confirmation.</p></div><button className="secondary-btn" onClick={loadCustomerOrders} disabled={customerOrdersLoading}>{customerOrdersLoading ? 'Refreshing...' : 'Refresh history'}</button></div>
      {!user ? <div className="panel centered"><h2>Sign in to view your order history</h2><button className="primary-btn" onClick={signIn}>Sign in</button></div> :
      customerOrdersLoading && !customerOrders.length ? <div className="panel centered"><p>Loading your order history...</p></div> :
      customerOrders.length ? customerOrders.map(order => {
        const subtotal = Number(order.subtotal ?? order.items.reduce((sum, item) => sum + item.price * item.quantity, 0));
        const transferFee = Number(order.transferFee || 0);
        const stages = ['New', 'Confirmed', 'Processing', 'Ready for Shipping', 'Shipped', 'Out for Delivery', 'Delivered', 'Completed'];
        const currentStage = ['Cancelled', 'Refunded', 'Returned'].includes(order.status) ? -1 : stages.indexOf(order.status);
        return <section className={'panel order-history-card' + (highlightedOrderId === order.id ? ' is-highlighted' : '')} id={'customer-order-' + order.id} key={order.id}>
          <div className="panel-title"><div><span className="eyebrow">ORDER DETAILS</span><h2>{order.orderNumber}</h2><p>Placed {new Date(order.createdAt).toLocaleString()}</p></div><div><span className="status">{order.status}</span><p><span className={'status '+(order.paymentStatus === 'completed' ? 'approved' : order.paymentStatus === 'rejected' ? 'rejected' : 'pending')}>{paymentStatusLabel(order.paymentStatus)}</span></p></div></div>
          <div className="order-history-items"><h3>Items ordered</h3>{order.items.map((item, index) => <div className="manage-row" key={item.productId + '-' + index}><div className="manage-main"><b>{item.name}</b><small>Quantity: {item.quantity}{item.option ? ' · Option: ' + item.option : ''} · Unit price: {money(item.price)}</small></div><b>{money(item.price * item.quantity)}</b></div>)}</div>
          {order.paymentStatus === 'completed' && !['Cancelled', 'Refunded'].includes(order.status) && !order.refundedAt && Array.isArray(order.digitalDownloads) && order.digitalDownloads.length > 0 && (
            <CustomerDigitalDownloadsBlock
              orderId={order.id}
              orderNumber={order.orderNumber}
              defaultEmail={order.email || user.email}
              digitalDownloads={order.digitalDownloads}
              digitalAccessToken={order.digitalAccessToken}
              autoEmailSent={Boolean(order.digitalDeliveryEmailSentAt)}
              autoEmailedTo={order.digitalDeliveryAutoRecipient || order.email || user.email}
              autoAttachedCount={order.digitalDeliveryAutoAttachedCount}
              autoEmailError={order.digitalDeliveryEmailLastError}
              emailServiceConfigured={emailDeliveryConfigured}
              onEmailSent={({ recipient, attachedCount, sentAt }) => {
                setCustomerOrders((prev) =>
                  prev.map((item) =>
                    item.id === order.id
                      ? {
                          ...item,
                          digitalDeliveryEmailSentAt: sentAt,
                          digitalDeliveryAutoRecipient: recipient,
                          digitalDeliveryAutoAttachedCount: attachedCount,
                          digitalDeliveryEmailLastError: undefined,
                        }
                      : item
                  )
                );
              }}
              onToast={flash}
            />
          )}
          <div className="panel-title"><h3>Order progress</h3><b>{order.status}</b></div>
          {['Cancelled', 'Refunded', 'Returned'].includes(order.status) ? <p className="checkout-note">This order is {order.status.toLowerCase()}.{order.refundStatus ? ' Refund: ' + order.refundStatus + '.' : ''}</p> : <div className="order-progress">{stages.map((stage, index) => <div className={'order-progress-step ' + (currentStage >= index ? 'is-complete' : '')} key={stage}><span>{index + 1}</span><small>{stage}</small></div>)}</div>}
          {order.paymentMethod === 'Crypto' && (
            <CryptoTxVerificationTracker
              order={order}
              onSubmitTxHash={submitCustomerCryptoTxHash}
              submitting={submittingCryptoTxOrderId === order.id}
            />
          )}
          <div className="total-line"><span>Products subtotal</span><b>{money(subtotal)}</b></div>
          {Number(order.couponDiscount || 0) > 0 && <div className="total-line"><span>Coupon discount{order.couponCode ? ` (${order.couponCode})` : ''}</span><b>-{money(Number(order.couponDiscount || 0))}</b></div>}
          {transferFee > 0 && <div className="total-line"><span>{order.paymentMethod === 'Crypto' ? `Crypto transfer fee (${formatUsdt(Number(order.cryptoTransferFeeUsdt ?? 1))})` : 'Bank transfer fee'}</span><b>{money(transferFee)}</b></div>}
          <div className="total-line"><span>Order total</span><b>{money(order.total)}{order.paymentMethod === 'Crypto' && order.cryptoTotalUsdt ? ` · ${formatUsdt(Number(order.cryptoTotalUsdt))}` : ''}</b></div>
          <div className="order-info-grid">
            <div><small>Payment method</small><b>{order.paymentMethod || 'Not recorded'}</b></div>
            <div><small>Payment status</small><b>{paymentStatusLabel(order.paymentStatus)}</b></div>
            <div><small>{order.paymentMethod === 'Crypto' ? 'TX hash / reference' : order.paymentMethod === 'Paystack' ? 'Paystack reference' : 'Payment reference'}</small><b className={order.paymentMethod === 'Crypto' && order.cryptoTxHash ? 'word-break-all' : undefined}>{resolveOrderPaymentReference(order)}</b></div>
            {order.paymentMethod === 'Paystack' && order.paystackChannel && (
              <div><small>Paystack channel</small><b>{formatPaystackChannelLabel(order.paystackChannel)}</b></div>
            )}
            {order.paymentConfirmationMethod && (
              <div><small>Verified via</small><b>{order.paymentConfirmationMethod}</b></div>
            )}
            {order.paymentMethod === 'Crypto' && (order.cryptoCoin || order.cryptoSymbol || order.cryptoAddress || order.cryptoTotalUsdt) && (
              <>
                <div><small>Crypto currency &amp; network</small><b>{[order.cryptoCoin || order.cryptoSymbol, order.cryptoNetwork].filter(Boolean).join(' · ')}</b></div>
                {Number(order.cryptoItemsUsdt || 0) > 0 && <div><small>Products subtotal (USDT)</small><b className="tabular-nums">{formatUsdt(Number(order.cryptoItemsUsdt))}</b></div>}
                {Number(order.cryptoTransferFeeUsdt || 0) > 0 && <div><small>Crypto transfer fee</small><b className="tabular-nums">+{formatUsdt(Number(order.cryptoTransferFeeUsdt))}</b></div>}
                {order.cryptoTotalUsdt && <div><small>Total USDT (incl. fee)</small><b className="tabular-nums">{formatUsdt(Number(order.cryptoTotalUsdt))} @ ₦{Number(order.cryptoUsdtRate || activeUsdtRate).toLocaleString('en-NG')}/USDT</b></div>}
                {order.cryptoAddress && <div><small>Receiving wallet</small><b className="word-break-all">{order.cryptoAddress}</b></div>}
                {order.cryptoTxHash && <div><small>Submitted TX hash</small><b className="word-break-all">{order.cryptoTxHash}</b></div>}
              </>
            )}
            <div><small>Paid date</small><b>{order.paymentCompletedAt ? new Date(order.paymentCompletedAt).toLocaleString() : 'Awaiting payment confirmation'}</b></div>
            <div><small>Customer name</small><b>{order.customerName || 'Not provided'}</b></div>
            <div><small>Phone / WhatsApp</small><b>{order.phone || 'Not provided'}</b></div>
            <div><small>Email</small><b>{order.email || 'Not provided'}</b></div>
            <div><small>Delivery address / instructions</small><b>{order.address || 'Not provided'}</b></div>
            {(order.trackingNumber || order.courier) && <div><small>Delivery tracking</small><b>{[order.courier, order.trackingNumber].filter(Boolean).join(' · ')}</b></div>}
            {order.refundStatus && <div><small>Refund status</small><b>{order.refundStatus}{order.refundedAt ? ' · ' + new Date(order.refundedAt).toLocaleString() : ''}</b></div>}
            <div><small>Last updated</small><b>{order.updatedAt ? new Date(order.updatedAt).toLocaleString() : 'No later update recorded'}</b></div>
          </div>
          {order.paymentStatus !== 'completed' && order.status === 'New' && order.paymentMethod !== 'Wallet' && <button className="danger-icon" onClick={() => cancelCustomerOrder(order)}>Cancel unpaid order</button>}
        </section>;
      }) : <div className="panel centered"><Package size={36}/><h2>No purchases yet</h2><p>Your orders will appear here as soon as you place an order.</p><button className="primary-btn" onClick={() => navigateCatalog()}>Start shopping</button></div>}
    </main>}
    {page === 'properties' && (
      <PropertiesPage
        properties={properties}
        likedPropertyIds={likedPropertyIds}
        loading={propertiesLoading}
        userSignedIn={Boolean(user)}
        supabaseAuthId={user?.supabaseAuthId}
        busyPropertyId={propertyBusyId}
        onNavigateHome={navigateHome}
        onOpenProfile={() => void openProfile()}
        onRequireAuth={requireAuthForPropertyAction}
        onToggleLike={toggleLikeProperty}
        onCreateProperty={createPropertyListing}
        onDeleteProperty={deletePropertyListing}
        onUploadImage={uploadPropertyImageFile}
        initialShowCreate={openCreatePropertyOnMount}
        onConsumeInitialShowCreate={() => setOpenCreatePropertyOnMount(false)}
      />
    )}

    {page === 'profile' && (
      <UserProfilePage
        user={user}
        profile={profile}
        setProfile={setProfile}
        avatarFile={avatarFile}
        setAvatarFile={setAvatarFile}
        onSaveProfile={saveProfile}
        profileBusy={busy}
        likedProperties={profileLikedProperties}
        listedProperties={profileListedProperties}
        loadingProperties={profilePropertiesLoading}
        busyPropertyId={propertyBusyId}
        onNavigateHome={navigateHome}
        onNavigateLogin={navigateLogin}
        onNavigateSignup={navigateSignup}
        onNavigateProperties={navigateProperties}
        onNavigateListProperty={navigateListProperty}
        onUnlikeProperty={toggleLikeProperty}
        onDeleteProperty={deletePropertyListing}
      />
    )}

    {page === 'shops' && (
      <ShopDirectoryPage
        key={shopsInitialMode}
        shops={shops}
        followedShopIds={followedShopIds}
        products={approvedProducts}
        loading={shopsLoading}
        userSignedIn={Boolean(user)}
        onSignIn={async () => { await signIn('login'); }}
        onNavigateHome={navigateHome}
        onOpenShop={openPublicShop}
        onToggleFollow={toggleFollowShop}
        followBusyId={followBusyId}
        renderProductCard={(product, index) => renderProductCard(product as Product, index)}
        initialMode={shopsInitialMode}
      />
    )}

    {page === 'shop' && (
      <ShopStorefrontPage
        shop={activeShopDetail || shops.find(s => s.id === activeShopId) || null}
        shopProducts={
          activeShopProducts.length
            ? activeShopProducts
            : approvedProducts.filter(p => p.vendorId === activeShopId)
        }
        loading={activeShopLoading}
        isFollowed={followedShopIds.includes(activeShopId) || Boolean(activeShopDetail?.isFollowed)}
        followBusy={followBusyId === activeShopId}
        onBackToShops={() => navigateShops('all')}
        onNavigateHome={navigateHome}
        onToggleFollow={toggleFollowShop}
        onCopyShopLink={copyShopLink}
        renderProductCard={(product, index) => renderProductCard(product as Product, index)}
      />
    )}

    {page === 'vendor' && (
      <VendorDashboard
        user={user}
        vendor={vendor}
        shopForm={shopForm}
        setShopForm={setShopForm}
        applyAsVendor={applyAsVendor}
        signIn={signIn}
        navigateHome={navigateHome}
        refreshVendor={openVendor}
        busy={busy}
        isAdmin={isAdmin}
        wallet={wallet}
        settings={settings}
        withdrawForm={withdrawForm}
        setWithdrawForm={setWithdrawForm}
        requestWithdrawal={requestWithdrawal}
        vendorReports={vendorReports}
        analyticsPeriod={analyticsPeriod}
        setAnalyticsPeriod={setAnalyticsPeriod}
        products={products}
        categories={categories}
        draft={draft}
        setDraft={setDraft}
        editing={editing}
        startNewProduct={startNewProduct}
        startEdit={startEdit}
        saveProduct={saveProduct}
        deleteProduct={deleteProduct}
        selectedFiles={selectedFiles}
        setSelectedFiles={setSelectedFiles}
        vendorCoupons={vendorCoupons}
        couponDraft={couponDraft}
        setCouponDraft={setCouponDraft}
        saveVendorCoupon={saveVendorCoupon}
        updateVendorCoupon={updateVendorCoupon}
        deleteVendorCoupon={deleteVendorCoupon}
        orders={orders}
        money={money}
        openWallet={openWallet}
        vendorProfileForm={vendorProfileForm}
        setVendorProfileForm={setVendorProfileForm}
        saveVendorProfile={saveVendorProfile}
        uploadVendorShopMedia={uploadVendorShopMedia}
        clearVendorShopMedia={clearVendorShopMedia}
        shopMediaBusy={shopMediaBusy}
        openPublicShop={openPublicShop}
        requestedTab={vendorRequestedTab}
        onClearRequestedTab={() => setVendorRequestedTab('')}
        verification={vendorVerification}
        paystackConfigured={paystackStatus ? paystackReady : vendorVerifyPaystackReady}
        verificationBusy={vendorVerificationBusy}
        verificationDocBusy={vendorVerificationDocBusy}
        onStartVerificationPayment={startVendorVerificationPayment}
        onVerifyVerificationPaystack={verifyVendorPaystack}
        onUploadVerificationDocument={uploadVendorVerificationDocument}
        onSubmitVerificationKyc={submitVendorVerificationKyc}
        onRefreshVerification={refreshVendorVerification}
        vendorAnnouncements={vendorAnnouncements}
        vendorFollowerCount={vendorFollowerCount}
        vendorAnnouncementForm={vendorAnnouncementForm}
        setVendorAnnouncementForm={setVendorAnnouncementForm}
        vendorAnnouncementBusy={vendorAnnouncementBusy}
        cancellingVendorAnnouncementId={cancellingVendorAnnouncementId}
        onPublishVendorAnnouncement={publishVendorAnnouncement}
        onCancelVendorAnnouncement={cancelVendorAnnouncement}
        onRefreshVendorAnnouncements={loadVendorAnnouncements}
        onOpenMessages={() => void openChatInbox()}
        activeUsdtRate={activeUsdtRate}
        enabledWithdrawalNetworks={enabledWithdrawalUsdtNetworks}
        vendorBoosts={vendorBoosts}
        vendorBoostWalletBalance={vendorBoostWalletBalance}
        vendorBoostBusy={vendorBoostBusy}
        publicCrypto={publicCrypto}
        onCreateProductBoost={createVendorProductBoost}
        onVerifyBoostPaystack={verifyVendorBoostPaystack}
        onSubmitBoostCryptoTx={submitVendorBoostCryptoTx}
        onUpdateBoostStatus={updateVendorBoostStatus}
        onRefreshBoosts={refreshVendorBoosts}
        onNotify={flash}
      />
    )}

        {page === 'wallet' && (
          <CustomerWalletWorkspace
            user={user}
            activeTab={walletTab}
            onTabChange={setWalletTab}
            walletSummary={walletSummary}
            customerWithdrawals={customerWithdrawals}
            activeUsdtRate={activeUsdtRate}
            paystackReady={paystackReady}
            activeCryptoWallets={activeCryptoWallets}
            enabledWithdrawalUsdtNetworks={enabledWithdrawalUsdtNetworks}
            walletTopupAmount={walletTopupAmount}
            setWalletTopupAmount={setWalletTopupAmount}
            walletTopupMethod={walletTopupMethod}
            setWalletTopupMethod={setWalletTopupMethod}
            walletTopupEmail={walletTopupEmail}
            setWalletTopupEmail={setWalletTopupEmail}
            walletTopupCryptoWalletId={walletTopupCryptoWalletId}
            setWalletTopupCryptoWalletId={setWalletTopupCryptoWalletId}
            walletTopupCryptoTxHash={walletTopupCryptoTxHash}
            setWalletTopupCryptoTxHash={setWalletTopupCryptoTxHash}
            walletCryptoTxDrafts={walletCryptoTxDrafts}
            setWalletCryptoTxDrafts={setWalletCryptoTxDrafts}
            walletCryptoTxBusyId={walletCryptoTxBusyId}
            walletTopupBusy={walletTopupBusy}
            customerWithdrawalForm={customerWithdrawalForm}
            setCustomerWithdrawalForm={setCustomerWithdrawalForm}
            customerWithdrawalBusy={customerWithdrawalBusy}
            onBackHome={navigateHome}
            onSignIn={() => void signIn()}
            onRefreshWallet={() => void refreshWallet()}
            onStartWalletTopup={startWalletTopup}
            onSubmitWalletTopupCryptoTx={(topupId, overrideHash) => void submitWalletTopupCryptoTx(topupId, overrideHash)}
            onRequestCustomerWithdrawal={requestCustomerWithdrawal}
            money={money}
            usdtText={usdtText}
            flash={flash}
          />
        )}

    {page === 'admin' && (() => {
      const attentionCounts: AdminAttentionCounts = {
        pendingOrders: orders.filter((o) => o.status === 'New').length,
        pendingPayments: orders.filter((o) => o.paymentStatus !== 'completed' && !['Cancelled', 'Refunded'].includes(o.status)).length,
        pendingProducts: products.filter((p) => p.status === 'pending').length,
        pendingVendors: vendors.filter((v) => v.status === 'pending').length,
        pendingVerifications: adminVerifications.filter((v: any) => v.status === 'pending').length,
        pendingBoosts: adminBoosts.filter((b) => b.paymentStatus === 'pending_confirmation').length,
        pendingWithdrawals: withdrawals.filter((w: any) => w.status === 'pending').length,
        pendingTopups: walletTopups.filter((t: any) => t.status === 'pending').length,
        pendingAffiliates: (affiliateData.affiliates || []).filter((a: any) => a.status === 'pending').length,
        waitingSupport: supportConversations.filter((c: any) => c.status === 'waiting').length,
      };
      const workspaceIcon = (id: AdminWorkspaceId) => {
        switch (id) {
          case 'overview': return <LayoutDashboard size={17} />;
          case 'orders': return <Package size={17} />;
          case 'catalog': return <ShoppingBag size={17} />;
          case 'finance': return <Wallet size={17} />;
          case 'growth': return <Headphones size={17} />;
          case 'customers': return <UserRound size={17} />;
          case 'team': return <ShieldCheck size={17} />;
          case 'alerts': return <Bell size={17} />;
        }
      };
      const urgentCards: Array<{
        show: boolean;
        title: string;
        count: number;
        hint: string;
        targetId: string;
        icon: any;
      }> = [
        {
          show: canAdmin('orders', 'view'),
          title: 'New Orders',
          count: attentionCounts.pendingOrders,
          hint: 'Review & confirm new orders',
          targetId: 'admin-orders',
          icon: <Package size={17} />,
        },
        {
          show: canAdmin('financial', 'view'),
          title: 'Pending Payments',
          count: attentionCounts.pendingPayments,
          hint: 'Verify bank & crypto receipts',
          targetId: 'admin-payments',
          icon: <Wallet size={17} />,
        },
        {
          show: canAdmin('vendors', 'view'),
          title: 'Vendors & KYC',
          count: attentionCounts.pendingVendors + attentionCounts.pendingVerifications,
          hint: 'Approve shops & verification requests',
          targetId: attentionCounts.pendingVerifications > 0 ? 'admin-verifications' : 'admin-vendors',
          icon: <Store size={17} />,
        },
        {
          show: canAdmin('products', 'view'),
          title: 'Pending Products',
          count: attentionCounts.pendingProducts,
          hint: 'Approve or publish vendor items',
          targetId: 'admin-products',
          icon: <ShoppingBag size={17} />,
        },
        {
          show: canAdmin('marketing', 'view') || canAdmin('vendors', 'view') || canAdmin('financial', 'view'),
          title: 'Product Boosts',
          count: attentionCounts.pendingBoosts,
          hint: 'Confirm boost transfers & promos',
          targetId: 'admin-boosts',
          icon: <Rocket size={17} />,
        },
        {
          show: canAdmin('withdrawals', 'view') || canAdmin('financial', 'view'),
          title: 'Withdrawals',
          count: attentionCounts.pendingWithdrawals,
          hint: 'Approve bank & USDT payouts',
          targetId: 'admin-withdrawals',
          icon: <ArrowRight size={17} />,
        },
        {
          show: canAdmin('deposits', 'view') || canAdmin('financial', 'view'),
          title: 'Wallet Top-ups',
          count: attentionCounts.pendingTopups,
          hint: 'Confirm customer wallet funding',
          targetId: 'admin-topups',
          icon: <Coins size={17} />,
        },
        {
          show: canAdmin('support', 'view'),
          title: 'Waiting Support',
          count: attentionCounts.waitingSupport,
          hint: 'Reply to waiting customer chats',
          targetId: 'admin-support',
          icon: <MessageSquare size={17} />,
        },
        {
          show: canAdmin('affiliates', 'view'),
          title: 'Affiliate Requests',
          count: attentionCounts.pendingAffiliates,
          hint: 'Approve pending affiliate marketers',
          targetId: 'admin-affiliate-marketing',
          icon: <TrendingUp size={17} />,
        },
      ].filter((item) => item.show);

      const currentWorkspaceMeta =
        visibleAdminWorkspaces.find((w) => w.id === activeAdminWorkspace) || visibleAdminWorkspaces[0];

      return <main className="workspace admin-workspace-shell">
      <button className="back-link" onClick={navigateHome}><ArrowLeft size={16}/> Back to marketplace</button>
      {!isAdmin ? <div className="panel centered"><Package size={40}/><h2>Page unavailable</h2><p>This marketplace page is not available for your current account.</p><button className="primary-btn" onClick={navigateHome}>Return to marketplace</button></div> : <>
      <div className="admin-heading">
        <div className="workspace-heading">
          <div>
            <span className="eyebrow">
              {isPrimaryOwner ? 'YAKAJI DIGITAL HUB · OWNER CONSOLE' : 'YAKAJI DIGITAL HUB · ADMIN CONSOLE'}
            </span>
            <h1>{currentWorkspaceMeta?.label || 'Admin Dashboard'}</h1>
            <p>
              {currentWorkspaceMeta?.description ||
                (isPrimaryOwner
                  ? 'Manage daily operations, finances, and appointed administrators in one organized workspace.'
                  : 'Your workspace shows the tools granted to your role.')}
            </p>
          </div>
          <span className="admin-role-tag">
            <ShieldCheck size={15}/> {isPrimaryOwner ? 'Primary Owner' : (adminProfile?.roleName || 'Administrator')}
          </span>
        </div>
        <div className="admin-heading-actions">
          {isPrimaryOwner && activeAdminWorkspace !== 'team' && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => switchAdminWorkspace('team')}
            >
              <Users size={16}/> Owner &amp; Admins
            </button>
          )}
          {canAdmin('orders', 'view') && (
            <button type="button" className="secondary-btn" onClick={() => void openAdminOrderHistory()}>
              <History size={16}/> Order History ({allFulfilledOrders.length})
            </button>
          )}
          <button type="button" className="secondary-btn admin-refresh" onClick={() => void loadAdmin()}>
            <TrendingUp size={16}/> Refresh data
          </button>
        </div>
      </div>

      <div className="admin-saas-layout">
        <aside className="admin-sidebar" aria-label="Admin workspaces">
          <div className="admin-sidebar-section-label">WORKSPACES</div>
          <nav className="admin-sidebar-nav">
            {visibleAdminWorkspaces.map((wsItem) => {
              const badge = computeWorkspaceBadgeCount(wsItem.id, attentionCounts);
              const active = activeAdminWorkspace === wsItem.id;
              return (
                <button
                  key={wsItem.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  className={'admin-sidebar-btn' + (active ? ' active' : '')}
                  onClick={() => switchAdminWorkspace(wsItem.id)}
                >
                  <span className="admin-sidebar-btn-left">
                    {workspaceIcon(wsItem.id)}
                    <span>{wsItem.label}</span>
                  </span>
                  {badge > 0 && <b className="admin-sidebar-count tabular-nums">{badge}</b>}
                </button>
              );
            })}
          </nav>

          <div className="admin-sidebar-footer">
            {canAdmin('orders', 'view') && (
              <button
                type="button"
                className="admin-sidebar-util-btn"
                onClick={() => void openAdminOrderHistory()}
              >
                <History size={15} /> Fulfilled Orders ({allFulfilledOrders.length})
              </button>
            )}
            <button type="button" className="admin-sidebar-util-btn" onClick={navigateHome}>
              <Store size={15} /> Open Storefront
            </button>
          </div>
        </aside>

        <div className="admin-workspace-main">

      {activeAdminWorkspace === 'overview' && (canAdmin('dashboard', 'view') || canAdmin('analytics', 'view')) && (
        <section className="admin-kpis tabular-nums" id="admin-overview">
          {(canAdmin('financial', 'view') || canAdmin('analytics', 'view')) && (
            <article className="admin-kpi kpi-green"><span><Wallet size={18}/></span><small>Paid revenue · all time</small><b>{money(adminAnalytics?.paidRevenue || 0)}</b><em>Verified completed payments</em></article>
          )}
          {canAdmin('orders', 'view') && (
            <article className="admin-kpi"><span><Package size={18}/></span><small>Active orders queue</small><b>{orders.filter(o => !isFulfilledOrderStatus(o.status)).length.toLocaleString()}</b><em>{allFulfilledOrders.length} fulfilled in Order History</em></article>
          )}
          {canAdmin('vendors', 'view') && (
            <article className="admin-kpi"><span><Store size={18}/></span><small>Active vendors</small><b>{vendors.filter(v=>v.status==='approved').length}</b><em>{vendors.filter(v=>v.status==='pending').length} awaiting review</em></article>
          )}
          {canAdmin('products', 'view') && (
            <article className="admin-kpi"><span><ShoppingBag size={18}/></span><small>Marketplace products</small><b>{products.length.toLocaleString()}</b><em>{products.filter(p=>p.status==='approved').length} published</em></article>
          )}
          {canAdmin('customers', 'view') && (
            <article className="admin-kpi"><span><Users size={18}/></span><small>Registered customers</small><b>{adminUsers.length.toLocaleString()}</b><em>Profiles in marketplace</em></article>
          )}
          {adminProfile && (
            <article className="admin-kpi">
              <span><ShieldCheck size={18}/></span>
              <small>Your access level</small>
              <b>{isPrimaryOwner ? 'Primary Owner' : `${countEnabledPermissions(adminProfile.permissions)} perms`}</b>
              <em>{adminProfile.roleName}</em>
            </article>
          )}
        </section>
      )}

      {activeAdminWorkspace === 'overview' && urgentCards.length > 0 && (
        <section className="panel admin-attention-panel" aria-label="Tasks needing attention">
          <div className="panel-title">
            <div>
              <span className="eyebrow">QUICK WORKFLOW</span>
              <h2>Jump to Any Task</h2>
              <p className="muted">Click any item below to open that section directly.</p>
            </div>
            {isPrimaryOwner && (
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  setMultiAdminTab('all');
                  switchAdminWorkspace('team', 'admin-management');
                }}
              >
                <Users size={15}/> Manage Admin Team
              </button>
            )}
          </div>
          <div className="admin-attention-grid tabular-nums">
            {urgentCards.map((item) => (
              <button
                key={item.targetId}
                type="button"
                className={'admin-attention-card' + (item.count > 0 ? ' has-pending' : '')}
                onClick={() => jumpToAdminSection(item.targetId)}
              >
                <div className="admin-attention-top">
                  <span className="admin-attention-icon">{item.icon}</span>
                  <strong className="admin-attention-count">{item.count}</strong>
                </div>
                <b>{item.title}</b>
                <small>{item.hint}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      {activeAdminWorkspace === 'team' && isPrimaryOwner && (
        <AdminOwnerControlCenter
          refreshKey={ownerControlRefreshKey}
          onJumpToManagement={(tab) => setMultiAdminTab(tab)}
        />
      )}

      {activeAdminWorkspace === 'team' && isPrimaryOwner && (
        <AdminManagementConsole
          activeTab={multiAdminTab}
          onTabChange={setMultiAdminTab}
          onDataChanged={() => setOwnerControlRefreshKey((k) => k + 1)}
          onFlash={flash}
          onError={setError}
        />
      )}

      {activeAdminWorkspace === 'alerts' && adminProfile && (
        <AdminNotificationsCenter
          adminProfile={adminProfile}
          onProfileRefresh={async () => {
            await refreshMyAdminProfile();
          }}
          onFlash={flash}
          onError={setError}
        />
      )}

      {activeAdminWorkspace === 'growth' && (canAdmin('marketing', 'view') || canAdmin('notifications', 'view')) && (
      <section className="panel" id="admin-announcements">
        <div className="panel-title">
          <div>
            <span className="eyebrow">COMMUNICATIONS · BROADCAST &amp; BOARD</span>
            <h2>Marketplace announcements</h2>
            <p className="muted">Publish an announcement to both the live Announcement Board and user alert notifications for all users or one exact group.</p>
          </div>
          <button type="button" className="secondary-btn" onClick={async()=>{try{const r=await api.get('/api/admin/announcements');setAnnouncementHistory(r.data.announcements||[]);}catch(e){setError(errorText(e));}}}>Refresh history</button>
        </div>
        {(canAdmin('notifications', 'create') || canAdmin('marketing', 'create') || canAdmin('marketing', 'manage')) && (
          <form className="product-form" onSubmit={sendAnnouncement}>
            <label>Announcement title<input required maxLength={120} value={announcement.title} onChange={e=>setAnnouncement({...announcement,title:e.target.value})} placeholder="Announcement title"/></label>
            <label>Audience<select value={announcement.audience} onChange={e=>setAnnouncement({...announcement,audience:e.target.value})}>{ANNOUNCEMENT_AUDIENCE_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}</select></label>
            <label className="full-field">Message<textarea required maxLength={1000} rows={3} value={announcement.message} onChange={e=>setAnnouncement({...announcement,message:e.target.value})} placeholder="Write your announcement..."/></label>
            <button className="primary-btn" disabled={busy || !announcement.title.trim() || !announcement.message.trim()}>{busy?'Sending...':'Send & publish announcement'}</button>
          </form>
        )}
        <h3>Recent announcements ({announcementHistory.length})</h3>
        <div className="admin-scroll-list">
          {announcementHistory.length ? announcementHistory.map((item:any) => {
            const activeOnBoard = isAnnouncementActive(item);
            return (
              <div className="manage-row" key={item.id}>
                <div className="manage-main">
                  <b>{item.title}</b>
                  <small>{formatAnnouncementAudienceLabel(item.audience)} · {item.deliveredCount ?? item.sentCount ?? 0} notified · {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</small>
                  <p>{item.message}</p>
                </div>
                <span className={'status ' + (activeOnBoard ? 'approved' : 'Cancelled')}>
                  {activeOnBoard ? 'Active on board' : 'Cancelled'}
                </span>
                {activeOnBoard && (
                  <button
                    type="button"
                    className="secondary-btn danger-outline-btn"
                    disabled={cancellingAnnouncementId === item.id}
                    onClick={() => void cancelAdminAnnouncement(String(item.id))}
                  >
                    <X size={14} /> {cancellingAnnouncementId === item.id ? 'Cancelling...' : 'Cancel from board'}
                  </button>
                )}
              </div>
            );
          }) : <p className="muted">No announcements have been sent yet.</p>}
        </div>
      </section>
      )}

      {activeAdminWorkspace === 'growth' && canAdmin('support', 'view') && (
      <section className={'panel admin-support-panel' + (adminSupportCollapsed ? ' is-collapsed' : '')} id="admin-support">
        <div className="panel-title">
          <div>
            <span className="eyebrow">CUSTOMER CARE · FIXED-HEIGHT DESK</span>
            <h2>
              Live customer support desk
              <span className={'support-live-pill ' + (supportAdminSettings.online ? 'online' : 'offline')}>
                {supportAdminSettings.online ? 'ONLINE' : 'OFFLINE'}
              </span>
            </h2>
            <p>
              {supportConversations.length} conversation(s) · {supportConversations.filter((c: any) => c.status === 'waiting').length} waiting for agent
            </p>
          </div>
          <div className="admin-support-header-actions">
            <button type="button" className="secondary-btn" onClick={()=>api.get('/api/admin/support/conversations').then(r=>setSupportConversations(r.data.conversations||[]))}>
              Refresh inbox
            </button>
            <button
              type="button"
              className="secondary-btn"
              aria-expanded={!adminSupportCollapsed}
              onClick={() => setAdminSupportCollapsed(current => !current)}
            >
              {adminSupportCollapsed ? <><ChevronDown size={16}/> Expand chat desk</> : <><ChevronUp size={16}/> Collapse desk</>}
            </button>
          </div>
        </div>

        {!adminSupportCollapsed && <>
          <div className="support-admin-controls">
            <button type="button" className={supportAdminSettings.online ? 'primary-btn' : 'secondary-btn'} onClick={()=>updateSupportAvailability(true)}>Admin available</button>
            <button type="button" className={!supportAdminSettings.online ? 'primary-btn' : 'secondary-btn'} onClick={()=>updateSupportAvailability(false)}>Set offline / closed</button>
            <label>Max active chats
              <select value={supportAdminSettings.maxConcurrent} onChange={e=>setSupportAdminSettings((current:any)=>({...current,maxConcurrent:Number(e.target.value)}))}>
                <option value={1}>1 customer</option>
                <option value={2}>2 customers</option>
                <option value={3}>3 customers</option>
              </select>
            </label>
            <button type="button" className="secondary-btn" onClick={()=>api.put('/api/admin/support/settings',supportAdminSettings).then(r=>{setSupportAdminSettings(r.data.settings);flash('Support settings saved.');}).catch(e=>setError(errorText(e)))}>Save support settings</button>
          </div>

          <div className="profit-cal-tabs support-filter-tabs" role="tablist" aria-label="Filter support conversations">
            {([
              ['all', `All (${supportConversations.length})`],
              ['waiting', `Waiting (${supportConversations.filter((c:any)=>c.status==='waiting').length})`],
              ['human', `Human (${supportConversations.filter((c:any)=>c.mode==='human').length})`],
              ['active', `Active (${supportConversations.filter((c:any)=>c.status==='active').length})`],
              ['closed', `Closed (${supportConversations.filter((c:any)=>c.status==='closed').length})`]
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={adminSupportFilter === key ? 'active' : ''}
                onClick={() => setAdminSupportFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {supportConversations.length ? (
            <div className="support-admin-grid">
              <div className="support-thread-list" aria-label="Customer support threads">
                {filteredSupportConversations.length ? filteredSupportConversations.map((conversation:any) => (
                  <button
                    key={conversation.id}
                    type="button"
                    className={'support-thread ' + (activeSupportConversation === conversation.id ? 'active' : '')}
                    onClick={async () => {
                      setActiveSupportConversation(conversation.id);
                      const m = await api.get('/api/support/messages?conversationId=' + encodeURIComponent(conversation.id));
                      setSupportMessages(m.data.messages || []);
                    }}
                  >
                    <b>{conversation.customerName}</b>
                    <small>{conversation.email || conversation.customerId}</small>
                    <span>{conversation.lastMessage?.message || 'New support request'}</span>
                    <em>
                      {conversation.mode === 'human' ? 'Human mode' : 'AI mode'} ·{' '}
                      {conversation.status === 'waiting' ? 'Waiting' : conversation.status === 'on_hold' ? 'On hold' : conversation.status === 'active' ? 'Active' : 'Closed'}
                    </em>
                  </button>
                )) : <p className="muted support-empty-thread">No conversations match this filter.</p>}
              </div>

              <div className="support-admin-thread-pane">
                {activeSupportConversation ? (
                  <>
                    <div className="support-admin-messages" ref={supportAdminMessagesRef}>
                      {supportMessages.filter(m => m.conversationId === activeSupportConversation).map((m:any) => (
                        <div key={m.id} className={'support-admin-msg is-' + m.sender}>
                          <small>{m.sender === 'admin' ? (isPrimaryOwner ? 'You (Owner)' : (adminProfile?.name || 'Admin Support')) : m.sender === 'assistant' ? 'Yakaji AI Assistant' : m.customerName || 'Customer'}</small>
                          <p>{m.message}</p>
                        </div>
                      ))}
                      {!supportMessages.filter(m => m.conversationId === activeSupportConversation).length && (
                        <p className="muted">No messages in this thread yet.</p>
                      )}
                    </div>

                    <div className="support-admin-thread-actions">
                      <button type="button" className="primary-btn compact-btn" onClick={()=>updateSupportConversationStatus(activeSupportConversation,'active','human')}>Take over (Human)</button>
                      <button type="button" className="secondary-btn compact-btn" onClick={()=>updateSupportConversationStatus(activeSupportConversation,'active','ai')}>Resume AI</button>
                      <button type="button" className="secondary-btn compact-btn" onClick={()=>updateSupportConversationStatus(activeSupportConversation,'on_hold','human')}>Hold</button>
                      <button type="button" className="secondary-btn compact-btn" onClick={()=>updateSupportConversationStatus(activeSupportConversation,'closed','human')}>Close chat</button>
                      <button type="button" className="secondary-btn compact-btn" onClick={()=>updateSupportConversationStatus(activeSupportConversation,'active','human')}>Reopen</button>
                    </div>

                    <DictationStatusBar
                      listening={adminSupportDictation.listening}
                      interimText={adminSupportDictation.interimText}
                      onStop={adminSupportDictation.stopListening}
                    />
                    <form className="support-send-row" onSubmit={sendAdminReply}>
                      <input
                        required
                        maxLength={1500}
                        value={adminReply}
                        onChange={e=>setAdminReply(e.target.value)}
                        placeholder={adminSupportDictation.listening ? 'Listening — speak your reply...' : 'Write or dictate a private reply to this customer...'}
                      />
                      <DictateComposerButton
                        supported={adminSupportDictation.supported}
                        listening={adminSupportDictation.listening}
                        disabled={!activeSupportConversation}
                        onToggle={adminSupportDictation.toggleListening}
                        compact
                      />
                      <button type="submit" className="primary-btn" disabled={busy || !activeSupportConversation || !adminReply.trim()}>
                        {busy ? 'Sending…' : 'Send reply'}
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="support-admin-empty">
                    <MessageSquare size={28} />
                    <b>Select a customer thread</b>
                    <small>Messages scroll inside this fixed-height desk so the dashboard layout stays compact.</small>
                  </div>
                )}
              </div>
            </div>
          ) : <p className="muted">No support conversations yet.</p>}
        </>}
      </section>
      )}

      {activeAdminWorkspace === 'orders' && canAdmin('orders', 'view') && (
      <section className="panel" id="admin-orders">
        <div className="panel-title">
          <div>
            <span className="eyebrow">{isPrimaryOwner ? 'OWNER CONTROL · ACTIVE ORDER QUEUE' : 'ORDER MANAGEMENT · ACTIVE QUEUE'}</span>
            <h2>Order Management</h2>
            <p>Active orders in compact collapsible rows. Completed, cancelled and refunded transactions move to Order History.</p>
          </div>
          <div className="admin-support-header-actions">
            <button
              type="button"
              className="secondary-btn"
              disabled={!activeAdminOrders.length}
              onClick={exportActiveOrdersCsv}
            >
              <Download size={15}/> Export CSV ({activeAdminOrders.length})
            </button>
            <button type="button" className="secondary-btn" onClick={() => void openAdminOrderHistory()}>
              <History size={15}/> Order History ({allFulfilledOrders.length})
            </button>
            <button type="button" className="secondary-btn" onClick={() => void loadAdmin()}>Refresh orders</button>
          </div>
        </div>

        <div className="stats-row tabular-nums">
          <div><small>New orders</small><b>{orders.filter(o => o.status === 'New').length}</b></div>
          <div><small>Being processed</small><b>{orders.filter(o => ['Confirmed','Processing','Ready for Shipping'].includes(o.status)).length}</b></div>
          <div><small>In delivery</small><b>{orders.filter(o => ['Shipped','Out for Delivery','Delivered'].includes(o.status)).length}</b></div>
          <div><small>Fulfilled / closed (History)</small><b>{allFulfilledOrders.length}</b></div>
        </div>

        <div className="admin-order-toolbar">
          <label className="admin-inline-search">
            <Search size={15}/>
            <input
              type="search"
              value={adminOrderSearch}
              onChange={e => setAdminOrderSearch(e.target.value)}
              placeholder="Search active orders by #, customer, phone or item..."
            />
          </label>
          <div className="profit-cal-tabs" role="tablist" aria-label="Filter active orders">
            {([
              ['all', 'All active'],
              ['New', 'New'],
              ['processing', 'Processing'],
              ['delivery', 'Delivery'],
              ['unpaid', 'Unpaid']
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={adminOrderFilter === key ? 'active' : ''}
                onClick={() => setAdminOrderFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {activeAdminOrders.length > 0 && canAdmin('orders', 'edit') && (
          <div
            className={'admin-bulk-order-bar' + (selectedVisibleOrderIds.length > 0 ? ' has-selection' : '')}
            role="region"
            aria-label="Bulk order status actions"
          >
            <div className="bulk-action-summary">
              <label className="bulk-select-all-label">
                <input
                  ref={selectAllOrdersCheckboxRef}
                  type="checkbox"
                  checked={allVisibleOrdersSelected}
                  disabled={bulkOrderBusy}
                  aria-label={`Select all ${activeAdminOrders.length} active orders`}
                  onChange={() =>
                    setSelectedOrderIds(current => toggleSelectAllVisibleOrders(current, activeAdminOrders))
                  }
                />
                <span>Select all ({activeAdminOrders.length})</span>
              </label>
              <span className="bulk-action-sep" aria-hidden="true">·</span>
              <span className="bulk-selection-count tabular-nums">
                {selectedVisibleOrderIds.length > 0
                  ? `${selectedVisibleOrderIds.length} order${selectedVisibleOrderIds.length === 1 ? '' : 's'} selected`
                  : 'Select orders for batch status update'}
              </span>
            </div>

            <div className="bulk-action-controls">
              <label className="bulk-status-field">
                <span>Batch status</span>
                <select
                  className="compact-stage-select"
                  aria-label="Bulk target order status"
                  value={bulkOrderStatus}
                  disabled={bulkOrderBusy}
                  onChange={e => setBulkOrderStatus(e.target.value)}
                >
                  {BULK_ORDER_STATUSES.map(stage => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="primary-btn compact-btn"
                disabled={bulkOrderBusy || selectedVisibleOrderIds.length === 0}
                onClick={() => void applyBulkOrderStatus()}
              >
                {bulkOrderBusy
                  ? 'Updating orders...'
                  : selectedVisibleOrderIds.length > 0
                    ? `Apply to ${selectedVisibleOrderIds.length} order${selectedVisibleOrderIds.length === 1 ? '' : 's'}`
                    : 'Apply batch update'}
              </button>
              {selectedVisibleOrderIds.length > 0 && (
                <button
                  type="button"
                  className="secondary-btn compact-btn"
                  disabled={bulkOrderBusy}
                  onClick={() => setSelectedOrderIds([])}
                >
                  Clear selection
                </button>
              )}
            </div>
          </div>
        )}

        <div className="compact-order-list">
          {activeAdminOrders.length ? activeAdminOrders.map(order => (
            <AdminOrderRow
              key={'fulfilment-' + order.id}
              order={order}
              mode="fulfilment"
              selectable
              selected={selectedOrderIds.includes(order.id)}
              onToggleSelect={(id) => setSelectedOrderIds(current => toggleOrderSelection(current, id))}
              expanded={Boolean(expandedOrderIds[order.id])}
              onToggleExpand={() => setExpandedOrderIds(current => ({ ...current, [order.id]: !current[order.id] }))}
              money={money}
              paymentStatusLabel={paymentStatusLabel}
              onChangeStatus={(id, status) => void changeOrderStatus(id, status)}
              onUpdateOrder={(id, patch) => updateAdminOrder(id, patch)}
              onConfirmPayment={(id, manual) => void confirmPayment(id, manual)}
              onReviewPayment={(id, decision) => void reviewPayment(id, decision)}
              onResendEmails={(id) => void resendOrderEmails(id)}
              onOpenDetails={openAdminOrderDetails}
              resendingEmail={resendingOrderId === order.id}
            />
          )) : (
            <div className="chart-empty compact">
              <CheckCircle2 size={27}/>
              <b>{orders.length ? 'No active orders match this filter' : 'No customer orders yet'}</b>
              <small>{allFulfilledOrders.length > 0 ? 'All fulfilled orders are stored cleanly in Order History.' : 'Incoming customer orders will appear here.'}</small>
            </div>
          )}
        </div>
      </section>
      )}

      {activeAdminWorkspace === 'orders' && canAdmin('financial', 'view') && (
      <section className="panel" id="admin-payments">
        <div className="panel-title">
          <div>
            <span className="eyebrow">{isPrimaryOwner ? 'OWNER CONTROL · PAYMENT VERIFICATION' : 'FINANCE ADMIN · PAYMENT VERIFICATION'}</span>
            <h2>Order Payment Management</h2>
            <p>Verify received money before fulfilment. Expand any compact row for items, reference and manual review.</p>
          </div>
          <div className="admin-support-header-actions">
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShowPaidInPayments(current => !current)}
            >
              {showPaidInPayments ? 'Show pending only' : 'Include already paid active orders'}
            </button>
            <button type="button" className="secondary-btn" onClick={() => void loadAdmin()}>Refresh</button>
          </div>
        </div>

        <div className="stats-row tabular-nums">
          <div><small>Awaiting payment</small><b>{orders.filter(o => o.paymentStatus !== 'completed' && !['Cancelled','Refunded'].includes(o.status)).length}</b></div>
          <div><small>Payment completed</small><b>{orders.filter(o => o.paymentStatus === 'completed').length}</b></div>
          <div><small>Rejected payments</small><b>{orders.filter(o => o.paymentStatus === 'rejected').length}</b></div>
        </div>

        <div className="compact-order-list">
          {paymentQueueOrders.length ? paymentQueueOrders.map(order => (
            <AdminOrderRow
              key={'payment-' + order.id}
              order={order}
              mode="payment"
              expanded={Boolean(expandedPaymentIds[order.id])}
              onToggleExpand={() => setExpandedPaymentIds(current => ({ ...current, [order.id]: !current[order.id] }))}
              money={money}
              paymentStatusLabel={paymentStatusLabel}
              onChangeStatus={(id, status) => void changeOrderStatus(id, status)}
              onUpdateOrder={(id, patch) => updateAdminOrder(id, patch)}
              onConfirmPayment={(id, manual) => void confirmPayment(id, manual)}
              onReviewPayment={(id, decision) => void reviewPayment(id, decision)}
              onResendEmails={(id) => void resendOrderEmails(id)}
              onOpenDetails={openAdminOrderDetails}
              resendingEmail={resendingOrderId === order.id}
            />
          )) : (
            <div className="chart-empty compact">
              <CheckCircle2 size={27}/>
              <b>No pending order payments</b>
              <small>All active order payments are currently verified.</small>
            </div>
          )}
        </div>
      </section>
      )}

      {activeAdminWorkspace === 'orders' && canAdmin('commissions', 'view') && (
        <AdminProfitCalendar commissionAnalytics={adminAnalytics?.commissionAnalytics} money={money} />
      )}

      {activeAdminWorkspace === 'overview' && canAdmin('analytics', 'view') && (
      <>
      <section className="admin-chart-grid" id="admin-analytics">
        <article className="admin-chart-card admin-chart-wide">
          <div className="admin-chart-head"><div><span className="eyebrow">REVENUE PERFORMANCE</span><h2>Paid revenue by month</h2><p>Last 6 months · verified completed payments only</p></div><span className="chart-key"><i/> Paid revenue</span></div>
          {monthlyTrend.some((point:any)=>Number(point.paidRevenue)>0) ? <div className="revenue-bars tabular-nums">{monthlyTrend.map((point:any)=><div className="revenue-bar-column" key={point.label}><b>{money(point.paidRevenue)}</b><div className="revenue-bar-track"><span style={{height:Math.max(4,(Number(point.paidRevenue)/maxTrendRevenue)*100)+'%'}}/></div><small>{point.label}</small></div>)}</div> : <div className="chart-empty"><BarChart3 size={30}/><b>No verified revenue yet</b><small>When payments are completed, monthly revenue will appear here.</small></div>}
        </article>
        <article className="admin-chart-card">
          <div className="admin-chart-head"><div><span className="eyebrow">ORDER ACTIVITY</span><h2>Daily orders</h2><p>Last 14 days · all order statuses</p></div><span className="chart-total tabular-nums">{orders.length}</span></div>
          {dailyTrend.some((point:any)=>Number(point.orders)>0) ? <div className="daily-bars">{dailyTrend.map((point:any,index:number)=><div className="daily-bar-column" key={index} title={point.label+': '+point.orders+' orders'}><span style={{height:Math.max(4,(Number(point.orders)/maxTrendOrders)*100)+'%'}}/><small>{index%2===0?point.label:''}</small></div>)}</div> : <div className="chart-empty compact"><Package size={27}/><b>No orders yet</b><small>New orders will be charted here.</small></div>}
        </article>
      </section>
      <section className="admin-chart-grid admin-chart-grid-lower">
        <article className="admin-chart-card">
          <div className="admin-chart-head"><div><span className="eyebrow">FULFILMENT</span><h2>Order status breakdown</h2><p>Current order pipeline</p></div></div>
          {orderStatuses.some((row:any)=>row.count>0) ? <div className="status-chart-list tabular-nums">{orderStatuses.map((row:any)=><div className="status-chart-row" key={row.status}><div><span>{row.status}</span><b>{row.count}</b></div><div className="status-track"><i style={{width:(orders.length?row.count/orders.length*100:0)+'%'}}/></div></div>)}</div> : <div className="chart-empty compact"><Package size={27}/><b>No order statuses yet</b></div>}
        </article>
        <article className="admin-chart-card">
          <div className="admin-chart-head"><div><span className="eyebrow">PAYMENT CHANNELS</span><h2>Payment methods</h2><p>Based on recorded orders</p></div></div>
          {paymentMethods.length ? <div className="payment-method-list tabular-nums">{paymentMethods.map((row:any)=><div className="payment-method-row" key={row.method}><span>{row.method}</span><b>{row.count} orders</b></div>)}</div> : <div className="chart-empty compact"><Wallet size={27}/><b>No payment records yet</b></div>}
        </article>
      </section>

      <section className="panel" id="admin-sales-reports"><h2>Sales reports by period</h2><p className="muted">All marketplace vendors and Yakaji Digital Hub owner products are included.</p><div className="category-list">{(['day','week','month','year'] as const).map(period=><button key={period} className={analyticsPeriod===period?'selected':''} onClick={()=>setAnalyticsPeriod(period)}>{period==='day'?'Today':period==='week'?'This week':period==='month'?'This month':'This year'}</button>)}</div><div className="stats-row tabular-nums"><div><small>Orders</small><b>{adminAnalytics?.reports?.[analyticsPeriod]?.orders || 0}</b></div><div><small>Units sold</small><b>{adminAnalytics?.reports?.[analyticsPeriod]?.unitsSold || 0}</b></div><div><small>Gross sales</small><b>{money(adminAnalytics?.reports?.[analyticsPeriod]?.grossSales || 0)}</b></div><div><small>Completed earnings</small><b>{money(adminAnalytics?.reports?.[analyticsPeriod]?.completedEarnings || 0)}</b></div><div><small>Pending sales</small><b>{money(adminAnalytics?.reports?.[analyticsPeriod]?.pendingSales || 0)}</b></div></div><h3>Vendor sales ranking</h3><div className="admin-scroll-list tabular-nums">{(adminAnalytics?.vendorSales || []).map((v:any)=><div className="manage-row" key={v.vendorId}><div className="manage-main"><b>{v.shopName}</b><small>{v.orders} orders · {v.unitsSold} units · Completed {money(v.completedEarnings)}</small></div><b>{money(v.grossSales)}</b></div>)}</div></section>
      </>
      )}

      {activeAdminWorkspace === 'growth' && canAdmin('affiliates', 'view') && (
      <section className="panel" id="admin-affiliate-marketing">
        <div className="panel-title"><div><span className="eyebrow">AFFILIATE PROGRAM MANAGEMENT</span><h2>Affiliate Marketing Dashboard</h2><p>One place to monitor affiliate applicants, approved marketers, tracked sales, commissions and withdrawal requests.</p></div><button className="secondary-btn" onClick={() => void loadAdmin()}>Refresh affiliate data</button></div>
        <div className="stats-row tabular-nums">
          <div><small>Affiliate applications</small><b>{Number(affiliateData.summary?.totalApplicants||0)}</b></div>
          <div><small>Awaiting approval</small><b>{Number(affiliateData.summary?.pendingApplicants||0)}</b></div>
          <div><small>Active affiliates</small><b>{Number(affiliateData.summary?.activeAffiliates||0)}</b></div>
          <div><small>Tracked sales</small><b>{Number(affiliateData.summary?.totalTrackedSales||0)}</b></div>
          <div><small>Total affiliate commissions</small><b>{money(Number(affiliateData.summary?.totalCommission||0))}</b></div>
          <div><small>Commission awaiting payout</small><b>{money(Number(affiliateData.summary?.payableCommission||0))}</b></div>
          <div><small>Paid affiliate commissions</small><b>{money(Number(affiliateData.summary?.paidCommission||0))}</b></div>
          <div><small>Pending withdrawals</small><b>{Number(affiliateData.summary?.pendingWithdrawals||0)} · {money(Number(affiliateData.summary?.withdrawalAmountPending||0))}</b></div>
        </div>
        <h3>Affiliate registration applicants</h3>
        <p className="muted">Review applicant details and approve, reject or suspend affiliate accounts. Registration payment status is shown when supplied by the registration system.</p>
        {affiliateData.affiliates?.length ? affiliateData.affiliates.map((a:any)=><div className="manage-row" key={a.id}><div className="manage-main"><b>{a.fullName || a.name || a.email || 'Affiliate applicant'}</b><small>{a.email || 'No email'} · {a.phone || 'No phone'} · WhatsApp {a.whatsapp || 'Not provided'}</small><small>{a.address || ''} {a.city || ''} {a.state || ''} · Promotion: {a.promotionMethod || 'Not supplied'}</small><small>Applied {a.createdAt ? new Date(a.createdAt).toLocaleString() : 'Date not recorded'} · Payment: {a.registrationPaymentStatus || a.paymentStatus || 'Not recorded'} · Method: {a.registrationPaymentMethod || 'Not selected'} · Fee {money(Number(a.registrationFee || 2000))}{a.registrationPaymentMethod==='Crypto' && a.cryptoTotalUsdt ? ` · ${formatUsdt(Number(a.cryptoTotalUsdt))} (${a.cryptoSymbol || 'USDT'} · ${a.cryptoNetwork || ''})` : ''}</small>{a.cryptoTxHash && <small>Crypto TX hash: <b className="word-break-all">{a.cryptoTxHash}</b></small>}</div><span className={'status '+(a.status==='approved'?'approved':a.status==='rejected'?'rejected':a.status==='suspended'?'suspended':'pending')}>{a.status || 'pending'}</span>{['Bank transfer','Crypto'].includes(a.registrationPaymentMethod) && a.registrationPaymentStatus==='pending_confirmation' && <button className="primary-btn" onClick={async()=>{try{await api.post('/api/admin/affiliates/'+a.id+'/confirm-transfer',{});await loadAdmin();flash(a.registrationPaymentMethod==='Crypto' ? 'Affiliate crypto payment confirmed.' : 'Affiliate transfer confirmed.');}catch(e){setError(errorText(e));}}}>{a.registrationPaymentMethod==='Crypto' ? 'Confirm crypto payment' : 'Confirm received transfer'}</button>}<select aria-label={'Affiliate status for '+(a.email||a.id)} value={a.status || 'pending'} onChange={e=>updateAffiliateStatus(a.id,e.target.value)}><option value="pending">Pending review</option><option value="approved" disabled={a.registrationPaymentStatus!=='paid'}>Approve affiliate</option><option value="rejected">Reject application</option><option value="suspended">Suspend affiliate</option></select></div>) : <div className="chart-empty compact"><Users size={27}/><b>No affiliate applications yet</b><small>New applications will appear here when the affiliate registration form is connected.</small></div>}
        <h3>Affiliate sales &amp; commission records</h3>
        {affiliateData.commissions?.length ? affiliateData.commissions.map((c:any)=><div className="manage-row" key={c.id}><div className="manage-main"><b>{c.affiliateName || c.affiliateEmail || 'Affiliate'} · {c.productName || 'Product sale'}</b><small>Order {c.orderNumber || c.orderId || 'Not recorded'} · Sale {money(Number(c.saleAmount||0))} · Rate {Number(c.commissionPercent||0)}% · {c.createdAt ? new Date(c.createdAt).toLocaleString() : ''}</small></div><b>{money(Number(c.commissionAmount||0))}</b><span className={'status '+(c.status==='paid'?'approved':'pending')}>{c.status || 'pending'}</span></div>) : <p className="muted">No affiliate-attributed sales or commission records yet.</p>}
        <h3>Affiliate withdrawal requests</h3>
        {affiliateData.withdrawals?.length ? affiliateData.withdrawals.map((w:any)=><div className="manage-row" key={w.id}><div className="manage-main"><b>{w.affiliateName || w.affiliateEmail || 'Affiliate'} · {money(Number(w.amount||0))}</b><small>{w.bankName || 'Bank not provided'} · {w.accountName || ''} · {w.accountNumber || ''} · Requested {w.createdAt ? new Date(w.createdAt).toLocaleString() : ''}</small></div><span className={'status '+(w.status==='paid'?'approved':w.status==='rejected'?'rejected':'pending')}>{w.status || 'pending'}</span><select aria-label={'Affiliate withdrawal status '+w.id} value={w.status || 'pending'} onChange={e=>updateAffiliateWithdrawal(w.id,e.target.value)}><option value="pending">Pending</option><option value="approved" disabled={w.status!=='pending'}>Approve</option><option value="rejected" disabled={!['pending','approved'].includes(w.status)}>Reject</option><option value="paid" disabled={w.status!=='approved'}>Mark paid</option></select></div>) : <p className="muted">No affiliate withdrawal requests yet.</p>}
        <div className="checkout-note"><b>Affiliate programme:</b> Approved affiliates can access eligible active products, create unique product links, track clicks and verified completed sales, and request bank withdrawals. Each product uses the commission percentage selected by its vendor.</div>
      </section>
      )}

      {activeAdminWorkspace === 'catalog' && canAdmin('products', 'view') && (
      <>
      {(canAdmin('products', 'create') || (editing && canAdmin('products', 'edit'))) && (
      <section className="panel" id="admin-products"><div className="panel-title" id="product-editor"><div><h2>{editing ? 'Edit marketplace product' : 'Add a product to Yakaji Digital Hub'}</h2><p>Publish products directly to the marketplace. Add photos, videos, social media profiles, category specs, eBooks, course files, options and stock.</p></div>{editing && <button className="secondary-btn" onClick={startNewProduct}>Cancel edit</button>}</div><form className="product-form" onSubmit={saveProduct}><label>Product name<input required value={draft.name} onChange={e => setDraft({...draft,name:e.target.value})} placeholder="Enter product name"/></label><label>Category<select value={draft.category} onChange={e => { const nextCategory = e.target.value; setDraft(current => ({ ...current, category: nextCategory, ...(nextCategory === 'Social Media' && !current.socialMediaDetails ? { socialMediaDetails: createDefaultSocialMediaDetails() } : {}), ...(!editing && current.digitalAssets.length === 0 ? { digitalProductType: getDefaultDigitalProductType(nextCategory) } : {}) })); }}>{categories.map(x=><option key={x}>{x}</option>)}</select></label><label>Standard price (₦)<input required type="number" min="1" value={draft.price} onChange={e => setDraft({...draft,price:e.target.value})}/></label>
        <label>Discount method<select value={draft.discountMode} onChange={e=>setDraft({...draft,discountMode:e.target.value,discountValue:''})}><option value="none">No discount</option><option value="manual">Enter discount price</option><option value="percentage">Enter discount percentage</option></select></label>
        {draft.discountMode !== 'none' && <label>{draft.discountMode === 'manual' ? 'Discount price (₦)' : 'Discount percentage (%)'}<input required type="number" min="1" max={draft.discountMode === 'percentage' ? 99 : undefined} step="1" value={draft.discountValue} onChange={e=>setDraft({...draft,discountValue:e.target.value})}/><small>{draft.discountMode === 'manual' ? 'Enter the exact sale price. It must be lower than the standard price.' : 'The sale price will be calculated automatically from the standard price.'}</small></label>}
        {draft.discountMode !== 'none' && <><label>Discount starts (optional)<input type="datetime-local" value={draft.discountStartAt} onChange={e=>setDraft({...draft,discountStartAt:e.target.value})}/></label><label>Discount ends (optional)<input type="datetime-local" value={draft.discountEndAt} onChange={e=>setDraft({...draft,discountEndAt:e.target.value})}/></label></>}<label>Available stock<input required type="number" min="0" value={draft.stock} onChange={e => setDraft({...draft,stock:e.target.value})}/></label><label>Product label<input value={draft.tag} onChange={e => setDraft({...draft,tag:e.target.value})} placeholder="New / Popular / Sale"/></label><label>Options / variations<input value={draft.options} onChange={e => setDraft({...draft,options:e.target.value})} placeholder="Small, Medium, Large or Basic, Pro"/></label><label>Affiliate commission (%)<input type="number" required min="0" max="25" step="1" value={draft.affiliateCommissionPercent} onChange={e => setDraft({...draft,affiliateCommissionPercent:e.target.value})}/><small>Choose 0% to disable affiliate earnings, or 5%–25% to pay an affiliate on verified sales.</small></label>{isPrimaryOwner && <label>Marketplace commission (%)<input type="number" min="0" max="100" step="0.1" value={draft.marketplaceCommissionPercent} onChange={e=>setDraft({...draft,marketplaceCommissionPercent:e.target.value})} placeholder={'Use marketplace default: '+(settings?.commissionPercent ?? 8)+'%'}/><small>Owner only. Leave blank to use the current marketplace default of {settings?.commissionPercent ?? 8}%.</small></label>}<label className="full-field">Description<textarea required rows={3} value={draft.description} onChange={e => setDraft({...draft,description:e.target.value})} placeholder="Describe the product clearly"/></label><ProductMediaPicker selectedFiles={selectedFiles} onChangeFiles={setSelectedFiles} allowVideos={true} disabled={busy} savedImagesCount={draft.images.length} savedVideosCount={draft.videos.length} helperText="Choose photos or videos directly from your gallery. Existing media stays unless you remove it below. Any photo format up to 15MB and videos up to 35MB each." />{editing && draft.id && <div className="full-field product-media-editor"><b>Current product photos</b><div className="product-media-edit-grid">{(products.find(p=>p.id===draft.id)?.images || []).map((src,index)=><div className="product-media-edit-item" key={draft.images[index] || index}><img src={src} alt={'Product photo '+(index+1)}/><button type="button" className="danger-icon" onClick={()=>setDraft(current=>({...current,images:current.images.filter((_,i)=>i!==index)}))}>Remove photo</button></div>)}</div><small>Photo changes are optional. Removing a photo updates the product gallery when you save.</small></div>}{draft.category === 'Social Media' ? <SocialMediaListingEditor value={draft.socialMediaDetails} disabled={busy} onChange={(nextSocial) => setDraft(current => ({ ...current, socialMediaDetails: nextSocial }))}/> : <CategorySpecsEditor category={draft.category} value={draft.categorySpecs} disabled={busy} onChange={(nextSpecs) => setDraft(current => ({ ...current, categorySpecs: nextSpecs }))}/>}<DigitalAssetsEditor productId={editing ? draft.id : undefined} category={draft.category} digitalProductType={draft.digitalProductType} digitalAssets={draft.digitalAssets} digitalDeliveryNote={draft.digitalDeliveryNote} disabled={busy} onChangeType={(nextType) => setDraft(current => ({ ...current, digitalProductType: nextType }))} onChangeAssets={(nextAssets) => setDraft(current => ({ ...current, digitalAssets: nextAssets }))} onChangeNote={(nextNote) => setDraft(current => ({ ...current, digitalDeliveryNote: nextNote }))}/><button className="primary-btn" disabled={busy}>{busy ? 'Saving product...' : editing ? 'Save changes' : 'Publish product'} <UploadCloud size={17}/></button></form>
      </section>
      )}

      <section className="panel" id={!canAdmin('products', 'create') ? 'admin-products' : undefined}><div className="panel-title"><div><h2>All marketplace products ({products.length})</h2><p>Review, edit product details, photos, pricing, stock and affiliate commission.</p></div>{isPrimaryOwner && <button className="secondary-btn" onClick={setDefaultAffiliateRates} disabled={busy}>Set missing affiliate rates to 5%</button>}</div><div className="admin-scroll-list">{products.map(p=><div className="manage-row" key={p.id}><div className="mini-product">{(p.images?.[0] || p.socialMediaDetails?.screenshots?.[0])?<img src={p.images?.[0] || p.socialMediaDetails?.screenshots?.[0]} alt=""/>:<Package/>}</div><div className="manage-main"><b>{p.name}</b><small>{p.vendorName} · {money(p.price)} · Affiliate {Number(p.affiliateCommissionPercent ?? 0)}% · {p.status}{p.category === 'Social Media' && p.socialMediaDetails ? ' · ' + summarizeSocialMediaBadge(p.socialMediaDetails) : (p.categorySpecs && summarizeCategorySpecsLine(p.category, p.categorySpecs, 2) ? ' · ' + summarizeCategorySpecsLine(p.category, p.categorySpecs, 2) : '')}{(p.digitalAssetsMeta?.length || p.digitalAssets?.length || (p.digitalProductType && p.digitalProductType !== 'physical')) ? ' · ' + getDigitalProductSummaryLine(p.digitalProductType || 'digital_file', p.digitalAssets?.length ?? p.digitalAssetsMeta?.length ?? 0) : ''}</small></div>{canAdmin('products', 'edit') && <button onClick={()=>startEdit(p)}>Edit</button>}{canAdmin('products', 'approve') && p.status !== 'approved' && <button onClick={()=>approveProduct(p.id,'approved')}>Approve</button>}{(canAdmin('products', 'approve') || canAdmin('products', 'manage')) && <select aria-label={'Product status for '+p.name} value={p.status} onChange={e=>approveProduct(p.id,e.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>}{canAdmin('products', 'delete') && <button className="danger-icon" onClick={()=>deleteProduct(p.id)}><Trash2 size={17}/></button>}</div>)}</div></section>
      </>
      )}

      {activeAdminWorkspace === 'catalog' && canAdmin('vendors', 'view') && (
      <section className="panel" id="admin-vendors">
        <h2>Vendor applications and permissions</h2>
        {vendors.length ? vendors.map(v => {
          const badgeActive = isVendorVerificationActive(v);
          return (
            <div className="manage-row" key={v.id}>
              <div className="vendor-avatar"><Store/></div>
              <div className="manage-main">
                <b className="shop-inline-verified">
                  <span>{v.shopName}</span>
                  <VerifiedShopBadge verified={badgeActive} tierId={v.verificationTier} size="sm" showLabel />
                </b>
                <small>{v.ownerName} · {v.email} · {v.phone}</small>
                <small>{v.description}</small>
              </div>
              <span className={'status ' + v.status}>{v.status}</span>
              {(canAdmin('vendors', 'approve') || canAdmin('vendors', 'manage')) && (
                <select value={v.status} onChange={e => approveVendor(v.id, e.target.value)}>
                  <option value="pending">Pending</option>
                  <option value="approved">Approve vendor</option>
                  <option value="rejected">Reject</option>
                  <option value="suspended">Suspend</option>
                </select>
              )}
            </div>
          );
        }) : <p className="muted">No vendor applications yet.</p>}

        <div id="admin-verifications">
          <AdminVerificationQueue
            verifications={adminVerifications}
            money={money}
            busy={adminVerifyBusy}
            onConfirmTransfer={confirmAdminVerificationTransfer}
            onReviewVerification={reviewAdminVerification}
            onRefresh={async () => { await loadAdmin(); }}
          />
        </div>
      </section>
      )}

      {activeAdminWorkspace === 'catalog' && (canAdmin('marketing', 'view') || canAdmin('vendors', 'view') || canAdmin('financial', 'view')) && (
        <AdminBoostQueue
          boosts={adminBoosts}
          money={money}
          busy={adminBoostBusy}
          onConfirmPayment={confirmAdminBoostPayment}
          onUpdateStatus={updateAdminBoostStatus}
          onRefresh={async () => { await loadAdmin(); }}
        />
      )}

      {activeAdminWorkspace === 'catalog' && canAdmin('marketing', 'view') && (
      <section className="panel" id="admin-coupons"><div className="panel-title"><div><h2>Marketplace coupon management</h2><p>Create coupons that apply to all marketplace products or selected products. Choose an exact expiry date and time.</p></div></div>
        <form className="product-form" onSubmit={saveAdminCoupon}>
          <label>Coupon code<input required minLength={3} maxLength={32} value={adminCouponDraft.code} onChange={e=>setAdminCouponDraft({...adminCouponDraft,code:e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g,'')})} placeholder="e.g. YAKAJI20"/></label>
          <label>Discount type<select value={adminCouponDraft.discountType} onChange={e=>setAdminCouponDraft({...adminCouponDraft,discountType:e.target.value})}><option value="percentage">Percentage (%)</option><option value="fixed">Fixed amount (₦)</option></select></label>
          <label>Discount value<input required type="number" min="1" max={adminCouponDraft.discountType==='percentage'?100:10000000} value={adminCouponDraft.discountValue} onChange={e=>setAdminCouponDraft({...adminCouponDraft,discountValue:e.target.value})}/></label>
          <label>Products covered<select multiple value={adminCouponDraft.productIds} onChange={e=>setAdminCouponDraft({...adminCouponDraft,productIds:Array.from(e.target.selectedOptions).map(option=>option.value)})}>{products.filter(p=>p.status==='approved').map(p=><option key={p.id} value={p.id}>{p.name} — {p.vendorName}</option>)}</select><small>Leave unselected to apply to all approved marketplace products.</small></label>
          <label>Minimum order amount (₦)<input type="number" min="0" value={adminCouponDraft.minOrderAmount} onChange={e=>setAdminCouponDraft({...adminCouponDraft,minOrderAmount:e.target.value})}/></label>
          <label>Maximum discount (₦)<input type="number" min="0" value={adminCouponDraft.maxDiscount} onChange={e=>setAdminCouponDraft({...adminCouponDraft,maxDiscount:e.target.value})}/></label>
          <label>Maximum uses<input type="number" min="0" step="1" value={adminCouponDraft.usageLimit} onChange={e=>setAdminCouponDraft({...adminCouponDraft,usageLimit:e.target.value})}/><small>0 means unlimited.</small></label>
          <label>Starts at (optional)<input type="datetime-local" value={adminCouponDraft.startsAt} onChange={e=>setAdminCouponDraft({...adminCouponDraft,startsAt:e.target.value})}/></label>
          <label>Expiry date and time<input required type="datetime-local" value={adminCouponDraft.expiresAt} onChange={e=>setAdminCouponDraft({...adminCouponDraft,expiresAt:e.target.value})}/></label>
          <button className="primary-btn" disabled={busy}>{busy?'Creating coupon...':'Create marketplace coupon'}</button>
        </form>
        <h3>Marketplace coupons</h3>{adminCoupons.filter(coupon=>coupon.vendorId==='marketplace').length ? adminCoupons.filter(coupon=>coupon.vendorId==='marketplace').map(coupon=><div className="manage-row" key={coupon.id}><div className="manage-main"><b>{coupon.code} · {coupon.discountType==='percentage'?coupon.discountValue+'%':money(Number(coupon.discountValue))} off</b><small>Expires {new Date(coupon.expiresAt).toLocaleString()} · Used {coupon.usedCount || 0}{coupon.usageLimit?' / '+coupon.usageLimit:''}</small></div><span className={'status '+(coupon.status==='active'?'approved':'suspended')}>{new Date(coupon.expiresAt).getTime()<=Date.now()?'expired':coupon.status}</span>{coupon.status==='active' && <button className="secondary-btn" onClick={()=>updateAdminCoupon(coupon.id,'inactive')}>Deactivate</button>}{coupon.status==='inactive' && <button className="secondary-btn" onClick={()=>updateAdminCoupon(coupon.id,'active')}>Activate</button>}<button className="danger-icon" onClick={()=>deleteAdminCoupon(coupon.id)}><Trash2 size={17}/></button></div>) : <p className="muted">No marketplace coupons created yet.</p>}
      </section>
      )}

      {activeAdminWorkspace === 'finance' && canAdmin('settings', 'view') && (
        <section className="panel" id="admin-finance">
          <h2>Marketplace fees &amp; earnings settings</h2>
          <div className="product-form">
            <label>Customer transfer fee (₦)<input type="number" min="0" value={settings?.customerTransferFee ?? 100} onChange={e=>setSettings(current => ({...normalizeMarketSettings(current),customerTransferFee:Number(e.target.value)}))}/></label>
            <label>Vendor Naira withdrawal fee (₦)<input type="number" value={VENDOR_NGN_WITHDRAWAL_FEE} readOnly/><small>Fixed at {money(VENDOR_NGN_WITHDRAWAL_FEE)} for vendor Naira withdrawals.</small></label>
            <label>Customer Naira withdrawal fee &amp; cap<input type="text" value={`${money(CUSTOMER_NGN_WITHDRAWAL_FEE)} fee · Max ${money(CUSTOMER_NGN_WITHDRAWAL_MAX)}`} readOnly/><small>Fixed customer Naira fee and max per request.</small></label>
            <label>Crypto withdrawal fees &amp; cap<input type="text" value={`Vendor ${VENDOR_CRYPTO_WITHDRAWAL_FEE_USDT} USDT · Customer ${CUSTOMER_CRYPTO_WITHDRAWAL_FEE_USDT} USDT · Max ${CRYPTO_WITHDRAWAL_MAX_USDT} USDT`} readOnly/><small>Enforced on all vendor and customer USDT withdrawals.</small></label>
            <label>Default marketplace commission (%)<input type="number" min="0" max="100" step="0.1" value={settings?.commissionPercent ?? 8} onChange={e=>setSettings(current => ({...normalizeMarketSettings(current),commissionPercent:Number(e.target.value)}))}/><small>Default is 8%. The owner can override this percentage on individual products.</small></label>
            <label>Wallet funding fee<input type="text" value={`₦100 Bank/Paystack · ${CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT} USDT Crypto`} readOnly/><small>Fixed fees for wallet top-ups.</small></label>
            <label>Customer cashback (%)<input type="number" min="0" max="100" step="0.1" value={settings?.cashbackPercent ?? 1} onChange={e=>setSettings(current => ({...normalizeMarketSettings(current),cashbackPercent:Number(e.target.value)}))}/></label>
            <button className="primary-btn" onClick={saveSettings}>Save marketplace settings</button>
          </div>
          <p className="muted">Cashback percentage is stored as a setting; customer wallet crediting is not enabled in this release.</p>
        </section>
      )}
      {activeAdminWorkspace === 'finance' && canAdmin('settings', 'view') && (
        <AdminCryptoPanel
          cryptoSettings={cryptoSettings}
          onChangeCryptoSettings={setCryptoSettings}
          onSaveCryptoSettings={saveAdminCryptoSettings}
          onSyncGoogleRate={syncAdminGoogleCryptoRate}
          saving={cryptoSettingsBusy}
          syncingRate={cryptoRateSyncBusy}
        />
      )}
      {activeAdminWorkspace === 'finance' && canAdmin('settings', 'view') && (
        <section className="panel">
          <AdminPaystackPanel
            paystackStatus={paystackStatus}
            onRefresh={refreshPaystackStatus}
            onCopied={flash}
          />
        </section>
      )}
      {activeAdminWorkspace === 'finance' && canAdmin('settings', 'view') && (
        <section className="panel">
          <AdminSendGridPanel
            emailStatus={emailStatus}
            onRefresh={refreshEmailStatus}
            onToggleActivity={saveEmailActivitySettings}
            onSendTestEmail={sendAdminTestEmail}
          />
        </section>
      )}
      {activeAdminWorkspace === 'finance' && (canAdmin('wallet', 'create') || canAdmin('wallet', 'manage')) && (
        <section className="panel" id="admin-vendor-funding"><h2>Fund a vendor wallet</h2><p className="muted">Manually add funds to an approved vendor&apos;s spendable wallet balance.</p><form className="product-form" onSubmit={fundVendorWallet}><label>Vendor<select required value={vendorCreditForm.vendorId} onChange={e=>setVendorCreditForm({...vendorCreditForm,vendorId:e.target.value})}><option value="">Select approved vendor</option>{vendors.filter(v=>v.status==='approved').map(v=><option key={v.id} value={v.id}>{v.shopName} — {v.email}</option>)}</select></label><label>Amount to add (₦)<input type="number" min="1" max="10000000" required value={vendorCreditForm.amount} onChange={e=>setVendorCreditForm({...vendorCreditForm,amount:e.target.value})}/></label><button className="primary-btn" disabled={busy || !vendorCreditForm.vendorId}>Add money to vendor wallet</button></form></section>
      )}
      {activeAdminWorkspace === 'finance' && (canAdmin('deposits', 'view') || canAdmin('financial', 'view')) && (
        <section className="panel" id="admin-topups">
          <h2>Customer wallet top-up requests</h2>
          <p className="muted">Review all incoming wallet funding (Paystack, manual bank transfers, and USDT cryptocurrency deposits). Crypto and bank transfers credit only after confirmation.</p>
          {walletTopups.length ? walletTopups.map(t=>(
            <div className="manage-row tabular-nums" key={t.id}>
              <div className="manage-main">
                <b>{t.userName || t.email || 'Customer'} · {money(t.amount)} wallet credit{t.paymentMethod==='Crypto' && t.totalUsdt ? ` · ${formatUsdt(Number(t.totalUsdt))}` : ''}</b>
                <small>
                  {t.role} · {t.email || 'No email'} · {t.paymentMethod}
                  {t.paymentMethod === 'Crypto'
                    ? ` · ${t.cryptoSymbol || 'USDT'} (${t.cryptoNetwork || ''}) · Deposit ${formatUsdt(Number(t.depositUsdt || 0))} + Fee ${formatUsdt(Number(t.feeUsdt ?? CUSTOMER_WALLET_FUNDING_CRYPTO_FEE_USDT))}`
                    : ` · Fee ${money(t.fee)} · Total received ${money(t.total)}`}
                  {' · '}{new Date(t.createdAt).toLocaleString()}
                </small>
                <small>
                  Reference: {t.id}
                  {t.paystackReference ? ' · Paystack reference: '+t.paystackReference : ''}
                  {t.cryptoTxHash ? ' · TX hash: '+t.cryptoTxHash : ''}
                  {' · '}Status: {t.status}
                </small>
              </div>
              {t.status==='pending' && (
                <>
                  {t.paymentMethod==='Bank transfer' ? (
                    <button className="primary-btn" onClick={()=>confirmWalletTopup(t.id)}>Confirm received transfer &amp; credit</button>
                  ) : t.paymentMethod==='Crypto' ? (
                    <button className="primary-btn" onClick={()=>confirmWalletTopup(t.id)}>Confirm crypto receipt &amp; credit</button>
                  ) : t.paymentMethod==='Paystack' ? (
                    <button className="primary-btn" onClick={()=>confirmWalletTopup(t.id)}>Verify Paystack &amp; credit if successful</button>
                  ) : null}
                  <button className="secondary-btn" onClick={()=>rejectWalletTopup(t.id)}>Reject request</button>
                </>
              )}
              <span className={'status '+(t.status==='completed'?'approved':t.status==='rejected'?'rejected':'pending')}>{t.status}</span>
            </div>
          )) : <p className="muted">No customer wallet top-up requests.</p>}
        </section>
      )}
      {activeAdminWorkspace === 'finance' && (canAdmin('wallet', 'create') || canAdmin('wallet', 'manage')) && (
        <section className="panel" id="admin-customer-funding"><h2>Manually fund a customer wallet</h2><p className="muted">Select a customer and add funds directly to their spendable wallet balance. This is separate from vendor wallet funding and customer top-up requests.</p><form className="product-form" onSubmit={fundCustomerWallet}><label>Customer<select required value={customerCreditForm.customerId} onChange={e=>setCustomerCreditForm({...customerCreditForm,customerId:e.target.value})}><option value="">Select customer account</option>{adminUsers.filter(u=>u.vendorStatus==='customer').map(u=><option key={u.id} value={u.id}>{u.fullName || 'Customer'} — {u.email || u.id}</option>)}</select></label><label>Amount to add (₦)<input type="number" min="1" max="10000000" required value={customerCreditForm.amount} onChange={e=>setCustomerCreditForm({...customerCreditForm,amount:e.target.value})} placeholder="Enter amount"/></label><button type="submit" className="primary-btn" disabled={busy || !customerCreditForm.customerId || !customerCreditForm.amount}>Manually add money to customer wallet</button></form><p className="checkout-note">Customer accounts appear after they sign in and open their profile. Manual credits are recorded in wallet transaction history.</p></section>
      )}
      {activeAdminWorkspace === 'finance' && (canAdmin('withdrawals', 'view') || canAdmin('financial', 'view')) && (
        <section className="panel" id="admin-withdrawals">
          <h2>Customer &amp; vendor withdrawals (Naira &amp; Crypto)</h2>
          <p className="muted">Review customer wallet withdrawals and vendor sales withdrawals (both Bank transfer and USDT Crypto payouts). Rejecting a customer request returns the reserved Naira amount and fee to their wallet.</p>
          {withdrawals.length ? withdrawals.map(w => {
            const isCryptoW = String(w.withdrawMethod || 'bank') === 'crypto';
            return (
              <div className="manage-row tabular-nums" key={w.id}>
                <div className="manage-main">
                  <b>
                    {w.withdrawalType==='customer' ? (w.customerName || w.email || 'Customer') : (w.shopName || 'Vendor')} ·{' '}
                    {isCryptoW ? formatUsdt(Number(w.amountUsdt || 0)) : money(w.amount)}
                  </b>
                  <small>
                    {w.withdrawalType==='customer' ? 'CUSTOMER WALLET' : 'VENDOR SALES'} ·{' '}
                    {isCryptoW
                      ? `CRYPTO (${w.cryptoSymbol || 'USDT'} · ${w.cryptoNetwork || ''}) · ${w.cryptoAddress || ''}${w.cryptoMemo ? ` · Memo: ${w.cryptoMemo}` : ''}`
                      : `BANK · ${w.bankName} · ${w.accountNumber} · ${w.accountName}`}
                  </small>
                  <small>
                    {isCryptoW
                      ? `Fee ${formatUsdt(Number(w.feeUsdt || 0))} · Net ${formatUsdt(Number(w.netUsdt || 0))} · NGN reserved ${money(w.totalDebited ?? w.amount)}`
                      : `Fee ${money(w.fee)} · ${w.withdrawalType==='customer' ? 'Customer receives' : 'Vendor receives'} ${money(w.netAmount ?? Math.max(0,Number(w.amount)-Number(w.fee)))}`}
                  </small>
                </div>
                <span className={'status '+(w.status==='paid'?'approved':w.status==='rejected'?'rejected':'pending')}>{w.status}</span>
                <select value={w.status} onChange={e=>updateWithdrawal(w.id,e.target.value)}>
                  <option value="pending">Pending</option>
                  <option value="approved" disabled={w.status!=='pending'}>Approve</option>
                  <option value="rejected" disabled={!['pending','approved'].includes(w.status)}>Reject</option>
                  <option value="paid" disabled={w.status!=='approved'}>Mark paid</option>
                </select>
              </div>
            );
          }) : <p className="muted">No withdrawal requests.</p>}
        </section>
      )}
      {activeAdminWorkspace === 'customers' && canAdmin('customers', 'view') && (
      <section className="panel" id="admin-users">
        <div className="panel-title">
          <div>
            <h2>Registered customers &amp; accounts ({adminUsers.length})</h2>
            <p className="muted">Complete customer directory with profile records, contact &amp; delivery addresses, wallet balances, recent orders, and password reset tools.</p>
          </div>
        </div>
        <div className="stats-row tabular-nums">
          <div><small>Total registered accounts</small><b>{adminUsers.length}</b></div>
          <div><small>Customers</small><b>{adminUsers.filter(u=>u.vendorStatus==='customer' && u.accountRole!=='admin').length}</b></div>
          <div><small>Vendor accounts</small><b>{adminUsers.filter(u=>u.vendorStatus!=='customer').length}</b></div>
          <div><small>Saved login passwords</small><b>{adminUsers.filter(u=>u.hasPasswordAccount).length}</b></div>
        </div>
        <div className="admin-users-toolbar">
          <label className="admin-inline-search">
            <Search size={15}/>
            <input
              type="search"
              value={adminUserSearch}
              onChange={e => setAdminUserSearch(e.target.value)}
              placeholder="Search customer by name, email, phone, address, or ID..."
            />
          </label>
          <select value={adminUserFilter} onChange={e => setAdminUserFilter(e.target.value as 'all' | 'customers' | 'vendors' | 'affiliates')}>
            <option value="all">All accounts ({adminUsers.length})</option>
            <option value="customers">Customers only</option>
            <option value="vendors">Vendors</option>
            <option value="affiliates">Affiliates</option>
          </select>
        </div>
        <div className="admin-scroll-list admin-users-list">
          {(() => {
            const q = adminUserSearch.trim().toLowerCase();
            const filtered = adminUsers.filter(u => {
              if (adminUserFilter === 'customers' && (u.vendorStatus !== 'customer' || u.accountRole === 'admin')) return false;
              if (adminUserFilter === 'vendors' && u.vendorStatus === 'customer') return false;
              if (adminUserFilter === 'affiliates' && (!u.affiliateStatus || u.affiliateStatus === 'none')) return false;
              if (!q) return true;
              return [u.id, u.fullName, u.email, u.phone, u.whatsapp, u.address, u.city, u.state, u.country, u.shopName, u.affiliateCode]
                .some(v => String(v || '').toLowerCase().includes(q));
            });
            if (!filtered.length) {
              return <p className="muted">{adminUsers.length ? 'No customer accounts match your search or filter.' : 'No registered user profiles yet. Users appear here after creating an account.'}</p>;
            }
            return filtered.map(u => {
              const isExpanded = Boolean(expandedUserIds[u.id]);
              const isOwnerRow = u.accountRole === 'admin';
              const resetCodeInfo = adminUserResetCodes[u.id];
              return (
                <article className={'admin-user-card' + (isExpanded ? ' expanded' : '')} key={u.id}>
                  <div className="user-directory-row">
                    <div className="directory-avatar">{u.avatarUrl ? <img src={u.avatarUrl} alt=""/> : <UserRound size={20}/>}</div>
                    <div className="manage-main">
                      <b>{u.fullName || 'Name not provided'}</b>
                      <small>{u.email || 'No email'} · {u.phone || 'No phone'} · {u.whatsapp ? 'WhatsApp ' + u.whatsapp : 'No WhatsApp'}</small>
                      <small>{[u.address, u.city, u.state, u.country].filter(Boolean).join(', ') || 'Delivery address not provided'}</small>
                      <small className="tabular-nums">
                        {u.orderCount || 0} orders · Paid {money(u.totalSpent || 0)} · Wallet {money(u.walletBalance || 0)} · {isOwnerRow ? 'Owner Admin' : u.vendorStatus === 'customer' ? 'Customer' : `Vendor (${u.vendorStatus})`}{u.affiliateStatus && u.affiliateStatus !== 'none' ? ` · Affiliate (${u.affiliateStatus})` : ''}{u.hasPasswordAccount ? ' · Password saved' : ''}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => setExpandedUserIds(current => ({ ...current, [u.id]: !current[u.id] }))}
                    >
                      {isExpanded ? <><ChevronUp size={15}/> Hide details</> : <><ChevronDown size={15}/> Details &amp; password</>}
                    </button>
                  </div>
                  {isExpanded && (
                    <div className="admin-user-details">
                      <div className="admin-user-detail-grid">
                        <div><small>User ID</small><b>{u.id}</b></div>
                        <div><small>Email address</small><b>{u.email || 'Not provided'}</b></div>
                        <div><small>Phone number</small><b>{u.phone || 'Not provided'}</b></div>
                        <div><small>WhatsApp</small><b>{u.whatsapp || 'Not provided'}</b></div>
                        <div><small>Street address</small><b>{u.address || 'Not provided'}</b></div>
                        <div><small>City / State / Country</small><b>{[u.city, u.state, u.country].filter(Boolean).join(', ') || 'Not provided'}</b></div>
                        <div><small>Wallet balance</small><b className="tabular-nums">{money(u.walletBalance || 0)}</b></div>
                        <div><small>Paid orders / total spent</small><b className="tabular-nums">{u.paidOrderCount || 0} paid · {money(u.totalSpent || 0)}</b></div>
                        <div><small>Account registered</small><b>{u.createdAt ? new Date(u.createdAt).toLocaleString() : 'Unknown'}</b></div>
                        <div><small>Last login</small><b>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}</b></div>
                        <div><small>Last password reset</small><b>{u.lastPasswordResetAt ? new Date(u.lastPasswordResetAt).toLocaleString() : 'Never'}</b></div>
                        <div><small>Credential status</small><b>{u.passwordStatus || (u.hasPasswordAccount ? 'Protected' : 'Not set')}</b></div>
                      </div>

                      {(() => {
                        const customerOrders: Order[] =
                          Array.isArray(u.orders) && u.orders.length
                            ? u.orders
                            : Array.isArray(u.recentOrders)
                              ? u.recentOrders
                              : [];
                        if (!customerOrders.length) return null;
                        return (
                          <div className="admin-user-subbox">
                            <div className="admin-user-orders-head">
                              <b>Customer orders ({customerOrders.length})</b>
                              <small className="muted">Inspect items, delivery address, payment verification, and tracking for every order</small>
                            </div>
                            <div className="admin-user-orders">
                              {customerOrders.map((ord) => {
                                const items = Array.isArray(ord.items) ? ord.items : [];
                                const itemCount = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
                                const itemsPreview = items
                                  .slice(0, 3)
                                  .map(it => `${it.name}${it.option ? ` (${it.option})` : ''} ×${it.quantity}`)
                                  .join(', ') + (items.length > 3 ? ` +${items.length - 3} more` : '');
                                return (
                                  <div key={ord.id} className="admin-user-order-item is-detailed">
                                    <div className="admin-user-order-main">
                                      <div className="admin-user-order-topline">
                                        <b className="tabular-nums">#{ord.orderNumber}</b>
                                        <span className={'status ' + (ord.status === 'Completed' ? 'approved' : ['Cancelled', 'Refunded', 'Returned'].includes(ord.status) ? 'rejected' : '')}>{ord.status}</span>
                                        <span className={'status ' + (ord.paymentStatus === 'completed' ? 'approved' : ord.paymentStatus === 'rejected' ? 'rejected' : 'pending')}>{paymentStatusLabel(ord.paymentStatus)}</span>
                                      </div>
                                      <small>
                                        {new Date(ord.createdAt).toLocaleString()} · {ord.paymentMethod || 'Payment'}
                                        {itemCount ? ` · ${itemCount} item${itemCount === 1 ? '' : 's'}: ${itemsPreview}` : ''}
                                      </small>
                                      {(ord.address || ord.courier || ord.trackingNumber) && (
                                        <small>
                                          {ord.address ? `Address: ${ord.address}` : ''}
                                          {ord.address && (ord.courier || ord.trackingNumber) ? ' · ' : ''}
                                          {(ord.courier || ord.trackingNumber) ? `Tracking: ${[ord.courier, ord.trackingNumber].filter(Boolean).join(' #')}` : ''}
                                        </small>
                                      )}
                                    </div>
                                    <div className="admin-user-order-actions">
                                      <b className="tabular-nums">{money(ord.total || 0)}</b>
                                      <button
                                        type="button"
                                        className="secondary-btn compact-expand-btn"
                                        onClick={() => openAdminOrderDetails(ord)}
                                      >
                                        <Eye size={14} /> Full details
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {!isOwnerRow && (isPrimaryOwner || canAdmin('customers', 'manage')) && (
                        <div className="admin-user-subbox admin-user-security-box">
                          <div className="admin-user-security-head">
                            <div>
                              <b>Customer password &amp; account recovery</b>
                              <small>Customer passwords are stored with one-way salted scrypt encryption so plaintext passwords cannot be viewed. Use these owner controls to set a new password or generate a 6-digit verification code for this customer.</small>
                            </div>
                          </div>
                          <div className="admin-user-pw-actions">
                            <div className="admin-user-pw-form">
                              <input
                                type="password"
                                minLength={8}
                                maxLength={128}
                                value={adminUserPwDrafts[u.id] || ''}
                                onChange={e => setAdminUserPwDrafts(current => ({ ...current, [u.id]: e.target.value }))}
                                placeholder="Enter new password (min 8 characters)"
                                aria-label={'New password for ' + (u.fullName || u.email)}
                              />
                              <button
                                type="button"
                                className="primary-btn"
                                disabled={adminUserPwBusyId === u.id || String(adminUserPwDrafts[u.id] || '').length < 8}
                                onClick={() => void adminResetCustomerPassword(u.id)}
                              >
                                {adminUserPwBusyId === u.id ? 'Saving...' : 'Set new password'}
                              </button>
                            </div>
                            <button
                              type="button"
                              className="secondary-btn"
                              disabled={adminUserPwBusyId === 'code:' + u.id}
                              onClick={() => void adminIssueCustomerResetCode(u.id)}
                            >
                              {adminUserPwBusyId === 'code:' + u.id ? 'Generating...' : 'Generate 6-digit reset code'}
                            </button>
                          </div>
                          {resetCodeInfo && (
                            <div className="admin-reset-code-banner">
                              <div>
                                <small>{resetCodeInfo.emailed ? 'Code emailed & active' : 'Active 6-digit verification code'}</small>
                                <strong>{resetCodeInfo.code}</strong>
                                <small>Expires {new Date(resetCodeInfo.expiresAt).toLocaleTimeString()}</small>
                              </div>
                              <button
                                type="button"
                                className="secondary-btn"
                                onClick={() => navigator.clipboard?.writeText(resetCodeInfo.code).then(() => flash('6-digit reset code copied.'))}
                              >
                                <Copy size={14}/> Copy code
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            });
          })()}
        </div>
      </section>
      )}

      {activeAdminWorkspace === 'team' && isPrimaryOwner && (
      <section className="panel" id="admin-security">
        <div className="panel-title">
          <div>
            <span className="eyebrow">OWNER CREDENTIALS · ACCESS CONTROL</span>
            <h2>Owner Admin Login &amp; Password Security</h2>
            <p className="muted">Dedicated owner login for <b>{adminSecurity?.ownerEmail || 'salimaminu103@gmail.com'}</b>. Signing in with this account routes directly to this Owner Admin Console.</p>
          </div>
          <span className="status approved">{adminSecurity?.hasEnvOverride ? 'Managed via ADMIN_PASSWORD secret' : adminSecurity?.hasSavedHash ? 'Saved encrypted password' : 'Active session'}</span>
        </div>
        {adminSecurity?.serverlessMode && (!adminSecurity?.supabasePrimaryReady || !adminSecurity?.hasEnvOverride || !adminSecurity?.hasPersistentSessionSecret) && (
          <p className="checkout-note">
            Serverless hosting check: set <code>SUPABASE_SECRET_KEY</code>, <code>ADMIN_PASSWORD</code>, and <code>SESSION_SECRET</code> in Netlify Environment Variables so owner logins, database writes, and sessions persist across all deployments.
          </p>
        )}
        {adminSecurity?.hasEnvOverride ? (
          <p className="checkout-note">Admin login password is currently controlled by the <code>ADMIN_PASSWORD</code> environment secret. To change it, update <code>ADMIN_PASSWORD</code> in Settings → Secrets.</p>
        ) : (
          <form className="product-form" onSubmit={saveAdminPassword}>
            <label>Current admin password<input type="password" required value={adminPwForm.currentPassword} onChange={e=>setAdminPwForm({...adminPwForm,currentPassword:e.target.value})} placeholder="Enter current password"/></label>
            <label>New admin password (min 8 chars)<input type="password" required minLength={8} value={adminPwForm.newPassword} onChange={e=>setAdminPwForm({...adminPwForm,newPassword:e.target.value})} placeholder="Enter new password"/></label>
            <label>Confirm new password<input type="password" required minLength={8} value={adminPwForm.confirmPassword} onChange={e=>setAdminPwForm({...adminPwForm,confirmPassword:e.target.value})} placeholder="Re-enter new password"/></label>
            <button type="submit" className="primary-btn" disabled={adminPwBusy}>{adminPwBusy ? 'Updating password...' : 'Update Owner Password'}</button>
          </form>
        )}
      </section>
      )}

      {activeAdminWorkspace === 'team' && isPrimaryOwner && (
      <section className="panel" id="admin-backups">
        <div className="panel-title">
          <div>
            <span className="eyebrow">DATA PROTECTION · DAILY BACKUPS &amp; RECOVERY</span>
            <h2>Automated Backups &amp; Safe Recovery ({adminBackups.length})</h2>
            <p className="muted">Daily verified snapshots protect all customers, vendors, affiliates, wallets, products, and orders with 30-day automatic retention (90 days for manual snapshots).</p>
          </div>
          <button type="button" className="primary-btn" disabled={backupBusy} onClick={() => void runManualBackup()}>
            <ShieldCheck size={16}/> {backupBusy ? 'Working...' : 'Run Verified Backup Now'}
          </button>
        </div>
        <div className="compact-order-list">
          {adminBackups.length ? adminBackups.slice(0, 10).map((b) => (
            <div className="user-admin-card" key={b.id}>
              <div>
                <b>{b.backupType === 'daily_auto' ? 'Daily Automatic Backup' : b.backupType === 'pre_migration' ? 'Pre-Migration Snapshot' : 'Manual Backup'} · {b.id}</b>
                <div className="muted">
                  {new Date(b.createdAt).toLocaleString('en-NG')} · {b.recordCount.toLocaleString()} records · Retention: {b.retentionDays} days · SHA-256: {b.checksumSha256.slice(0, 14)}...
                </div>
              </div>
              <div className="order-actions">
                <span className={'status ' + (b.verified ? 'approved' : 'pending')}>
                  {b.verified ? 'Verified' : b.status}
                </span>
                <button type="button" className="secondary-btn" disabled={backupBusy} onClick={() => void verifyBackup(b.id)}>Verify</button>
                <button type="button" className="secondary-btn" disabled={backupBusy} onClick={() => void restoreBackupSafe(b.id)}>Safe Restore</button>
              </div>
            </div>
          )) : (
            <p className="muted">No backups recorded yet. Click "Run Verified Backup Now" to create your first verified snapshot.</p>
          )}
        </div>
      </section>
      )}

      {activeAdminWorkspace === 'orders' && canAdmin('orders', 'view') && (
      <section className="panel" id="admin-order-history">
        <div className="panel-title">
          <div>
            <span className="eyebrow">ARCHIVE · FULFILLED &amp; CLOSED ORDERS</span>
            <h2>Fulfilled Order History ({allFulfilledOrders.length})</h2>
            <p>Completed, cancelled, returned and refunded transactions are archived cleanly here.</p>
          </div>
          <button type="button" className="primary-btn" onClick={() => void openAdminOrderHistory()}>
            <History size={16}/> Open dedicated Order History page
          </button>
        </div>

        <div className="compact-order-list">
          {allFulfilledOrders.length ? allFulfilledOrders.slice(0, 6).map(order => (
            <AdminOrderRow
              key={'bottom-history-' + order.id}
              order={order}
              mode="history"
              expanded={Boolean(expandedHistoryIds['bottom-' + order.id])}
              onToggleExpand={() => setExpandedHistoryIds(current => ({ ...current, ['bottom-' + order.id]: !current['bottom-' + order.id] }))}
              money={money}
              paymentStatusLabel={paymentStatusLabel}
              onChangeStatus={(id, status) => void changeOrderStatus(id, status)}
              onUpdateOrder={(id, patch) => updateAdminOrder(id, patch)}
              onConfirmPayment={(id, manual) => void confirmPayment(id, manual)}
              onReviewPayment={(id, decision) => void reviewPayment(id, decision)}
              onResendEmails={(id) => void resendOrderEmails(id)}
              onOpenDetails={openAdminOrderDetails}
              resendingEmail={resendingOrderId === order.id}
            />
          )) : (
            <div className="chart-empty compact">
              <History size={26}/>
              <b>No fulfilled orders archived yet</b>
              <small>Once orders are marked Completed, Cancelled, Returned or Refunded, they appear here and on the Order History page.</small>
            </div>
          )}
        </div>

        {allFulfilledOrders.length > 6 && (
          <div className="history-footer-cta">
            <button type="button" className="secondary-btn" onClick={() => void openAdminOrderHistory()}>
              View all {allFulfilledOrders.length} archived transactions <ArrowRight size={15}/>
            </button>
          </div>
        )}
      </section>
      )}

        </div>
      </div>
      </>}
    </main>;
    })()}

    {page === 'admin-history' && <main className="workspace">
      <div className="history-page-nav-row">
        {isAdmin && <button className="back-link" onClick={() => void openAdmin()}><ArrowLeft size={16}/> Back to Admin Dashboard</button>}
        <button className="back-link" onClick={navigateHome}>Marketplace Home</button>
      </div>
      {!(isAdmin && canAdmin('orders', 'view')) ? (
        <div className="panel centered">
          <Package size={40}/>
          <h2>Page unavailable</h2>
          <p>This marketplace page is not available for your current account.</p>
          <button className="primary-btn" onClick={navigateHome}>Return to marketplace</button>
        </div>
      ) : (
        <>
          <div className="admin-heading">
            <div className="workspace-heading">
              <div>
                <span className="eyebrow">YAKAJI DIGITAL HUB · ARCHIVE LEDGER</span>
                <h1>Order History</h1>
                <p>Complete archive of fulfilled, completed, cancelled, returned and refunded marketplace transactions.</p>
              </div>
              <span className="role-pill"><History size={16}/> Fulfilled Archive</span>
            </div>
            <div className="admin-heading-actions">
              <button type="button" className="secondary-btn" onClick={() => void openAdmin()}>
                <LayoutDashboard size={16}/> Admin Overview
              </button>
              <button type="button" className="secondary-btn" onClick={() => void loadAdmin()}>
                <TrendingUp size={16}/> Refresh archive
              </button>
            </div>
          </div>

          <section className="admin-kpis tabular-nums">
            <article className="admin-kpi kpi-green">
              <span><History size={18}/></span>
              <small>Total archived orders</small>
              <b>{allFulfilledOrders.length.toLocaleString()}</b>
              <em>Completed &amp; closed records</em>
            </article>
            <article className="admin-kpi">
              <span><CheckCircle2 size={18}/></span>
              <small>Completed orders</small>
              <b>{allFulfilledOrders.filter(o => o.status === 'Completed').length.toLocaleString()}</b>
              <em>Successfully fulfilled</em>
            </article>
            <article className="admin-kpi">
              <span><Wallet size={18}/></span>
              <small>Completed order volume</small>
              <b>{money(allFulfilledOrders.filter(o => o.status === 'Completed' && o.paymentStatus === 'completed').reduce((sum, o) => sum + Number(o.total || 0), 0))}</b>
              <em>Verified paid completed orders</em>
            </article>
            <article className="admin-kpi">
              <span><Package size={18}/></span>
              <small>Cancelled / refunded / returned</small>
              <b>{allFulfilledOrders.filter(o => o.status !== 'Completed').length.toLocaleString()}</b>
              <em>Closed non-fulfilled orders</em>
            </article>
            <article className="admin-kpi">
              <span><Search size={18}/></span>
              <small>Matching current filter</small>
              <b>{filteredFulfilledOrders.length.toLocaleString()}</b>
              <em>Showing in ledger below</em>
            </article>
          </section>

          <OrderHistoryChart
            filteredOrders={filteredFulfilledOrders}
            allFulfilledOrders={allFulfilledOrders}
            fromDate={adminHistoryFrom}
            toDate={adminHistoryTo}
            hasActiveFilters={Boolean(adminHistorySearch || adminHistoryStatus !== 'all' || adminHistoryFrom || adminHistoryTo)}
            money={money}
          />

          <section className="panel">
            <div className="admin-history-filters">
              <label className="admin-inline-search">
                <Search size={15}/>
                <input
                  type="search"
                  value={adminHistorySearch}
                  onChange={e => setAdminHistorySearch(e.target.value)}
                  placeholder="Search order #, customer, phone, email or item..."
                />
              </label>

              <label>
                Status
                <select
                  value={adminHistoryStatus}
                  onChange={e => setAdminHistoryStatus(e.target.value as 'all' | 'Completed' | 'Cancelled' | 'Refunded' | 'Returned')}
                >
                  <option value="all">All fulfilled / closed</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Refunded">Refunded</option>
                  <option value="Returned">Returned</option>
                </select>
              </label>

              <label>
                From date
                <input type="date" value={adminHistoryFrom} onChange={e => setAdminHistoryFrom(e.target.value)}/>
              </label>

              <label>
                To date
                <input type="date" value={adminHistoryTo} onChange={e => setAdminHistoryTo(e.target.value)}/>
              </label>

              {(adminHistorySearch || adminHistoryStatus !== 'all' || adminHistoryFrom || adminHistoryTo) && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    setAdminHistorySearch('');
                    setAdminHistoryStatus('all');
                    setAdminHistoryFrom('');
                    setAdminHistoryTo('');
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>

            <div className="compact-order-list">
              {filteredFulfilledOrders.length ? filteredFulfilledOrders.map(order => (
                <AdminOrderRow
                  key={'history-page-' + order.id}
                  order={order}
                  mode="history"
                  expanded={Boolean(expandedHistoryIds[order.id])}
                  onToggleExpand={() => setExpandedHistoryIds(current => ({ ...current, [order.id]: !current[order.id] }))}
                  money={money}
                  paymentStatusLabel={paymentStatusLabel}
                  onChangeStatus={(id, status) => void changeOrderStatus(id, status)}
                  onUpdateOrder={(id, patch) => updateAdminOrder(id, patch)}
                  onConfirmPayment={(id, manual) => void confirmPayment(id, manual)}
                  onReviewPayment={(id, decision) => void reviewPayment(id, decision)}
                  onResendEmails={(id) => void resendOrderEmails(id)}
                  onOpenDetails={openAdminOrderDetails}
                  resendingEmail={resendingOrderId === order.id}
                />
              )) : (
                <div className="chart-empty">
                  <History size={30}/>
                  <b>No archived orders match your filter</b>
                  <small>Try clearing the search or date range filter, or check the active Order Management queue on the main dashboard.</small>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </main>}
    </Suspense>

    {selectedProduct && <div className="overlay product-detail-overlay" onClick={closeProduct}><section className="product-detail-panel temu-detail" onClick={e=>e.stopPropagation()}><div className="checkout-head"><div><span className="eyebrow">YAKAJI MARKETPLACE · PRODUCT</span><h2>{selectedProduct.name}</h2></div><button className="icon-btn" aria-label="Close product details" onClick={closeProduct}><X/></button></div><div className="detail-gallery"><button className="detail-main-image" onClick={()=>photoCount && !failedImages['detail:' + selectedProduct.id + ':' + selectedImageIndex] && setPhotoViewerOpen(true)} aria-label="Open full size product photos">{detailGalleryImages.length && !failedImages['detail:' + selectedProduct.id + ':' + selectedImageIndex] ? <img src={detailGalleryImages[Math.min(selectedImageIndex,detailGalleryImages.length-1)]} alt={selectedProduct.name} referrerPolicy="no-referrer" onError={() => markImageFailed('detail:' + selectedProduct.id + ':' + selectedImageIndex)}/> : <div className="media-placeholder"><Package size={54}/><span>{selectedProduct.category}</span></div>}<span className="photo-open-hint">{photoCount ? 'Tap photo to view full size' : 'No product photos'}</span></button>{detailGalleryImages.length>1 && <div className="detail-thumbnails">{detailGalleryImages.map((url,index)=><button className={selectedImageIndex===index?'active':''} key={url+index} onClick={()=>setSelectedImageIndex(index)}><img src={url} alt={'Product view '+(index+1)} referrerPolicy="no-referrer"/></button>)}</div>}{selectedProduct.videos?.length>0 && <div className="detail-video-list">{selectedProduct.videos.map((url,index)=><video key={index} src={url} controls playsInline/> )}</div>}</div><div className="detail-product-info"><div className="detail-meta-strip"><span className="product-meta-cat">{selectedProduct.category}</span>{isProductBoostActive(selectedProduct) && <span className="product-promoted-text"><Megaphone size={11} /> Sponsored Ad</span>}</div><h2 className="detail-title">{selectedProduct.name}</h2><div className="detail-price-row"><div className="detail-price-stack tabular-nums"><b>{selectedProduct.discountActive ? <span className="sale-prices"><del>{money(selectedProduct.standardPrice || selectedProduct.price)}</del><strong>{money(selectedProduct.price)}</strong><small>-{selectedProduct.discountPercent}%</small></span> : money(selectedProduct.price)}</b>{getProductSavingsAmount(selectedProduct) > 0 && <span className="detail-savings-pill">You save {money(getProductSavingsAmount(selectedProduct))}</span>}<span className="detail-usdt-price">≈ {usdtText(selectedProduct.price)} <small>(1 USDT = ₦{activeUsdtRate.toLocaleString('en-NG')})</small></span></div><span className={selectedProduct.stock>0?'stock-live':'stock-out'}>{selectedProduct.stock>0?'In stock · '+selectedProduct.stock+' available':'Out of stock'}</span></div><p className="detail-description">{selectedProduct.description}</p>
      {selectedProduct.category === 'Social Media' && selectedProduct.socialMediaDetails && (() => {
        const sm = selectedProduct.socialMediaDetails!;
        const meta = getSocialPlatformMeta(sm.platform, sm.customPlatformName);
        const safeLiveUrl = sanitizeSocialAccountUrl(sm.accountLink);
        return (
          <div className="detail-social-dossier">
            <div className="detail-social-head">
              <div className="detail-social-identity">
                <SocialPlatformIcon platform={sm.platform} size="lg" customName={sm.customPlatformName} />
                <div>
                  <span className="digital-eyebrow">{getSocialListingTypeLabel(sm.listingType).toUpperCase()}</span>
                  <h3>
                    {meta.name}
                    {sm.handleOrUsername ? ` · ${sm.handleOrUsername}` : ''}
                  </h3>
                </div>
              </div>
              {safeLiveUrl && (
                <a
                  href={safeLiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="secondary-btn detail-social-link-btn"
                >
                  <ExternalLink size={14} /> Inspect Live Link
                </a>
              )}
            </div>

            <div className="detail-social-metrics tabular-nums">
              {sm.followersCount && (
                <div>
                  <small>{meta.audienceLabel}</small>
                  <strong>{sm.followersCount}</strong>
                </div>
              )}
              {sm.monthlyReachOrViews && (
                <div>
                  <small>Reach / Views</small>
                  <strong>{sm.monthlyReachOrViews}</strong>
                </div>
              )}
              {sm.niche && (
                <div>
                  <small>Niche</small>
                  <strong>{sm.niche}</strong>
                </div>
              )}
              {sm.accountAge && (
                <div>
                  <small>Account Age</small>
                  <strong>{sm.accountAge}</strong>
                </div>
              )}
              {sm.audienceCountry && (
                <div>
                  <small>Audience Regions</small>
                  <strong>{sm.audienceCountry}</strong>
                </div>
              )}
              <div>
                <small>Account Standing</small>
                <strong>{getSocialHealthLabel(sm.accountHealth)}</strong>
              </div>
            </div>

            {(sm.monetized || sm.ogEmailIncluded || sm.transferFeatures.length > 0) && (
              <div className="detail-social-features">
                {sm.monetized && (
                  <span className="detail-social-feature-item">
                    <CheckCircle2 size={14} /> Monetization Enabled
                  </span>
                )}
                {sm.ogEmailIncluded && (
                  <span className="detail-social-feature-item">
                    <CheckCircle2 size={14} /> Original Email (OG) Included
                  </span>
                )}
                {sm.transferFeatures.map((feat) => (
                  <span className="detail-social-feature-item" key={feat}>
                    <CheckCircle2 size={14} /> {feat}
                  </span>
                ))}
              </div>
            )}

            {sm.screenshots.length > 0 && (
              <div className="detail-social-shots">
                <b>Analytics &amp; Proof Screenshots ({sm.screenshots.length})</b>
                <div className="detail-social-shots-grid">
                  {sm.screenshots.map((shotUrl, sIdx) => {
                    const viewerIdx = detailGalleryImages.indexOf(shotUrl);
                    return (
                      <button
                        type="button"
                        key={shotUrl + sIdx}
                        className="detail-social-shot-thumb"
                        aria-label={`View proof screenshot ${sIdx + 1}`}
                        onClick={() => {
                          setSelectedImageIndex(viewerIdx >= 0 ? viewerIdx : 0);
                          setPhotoViewerOpen(true);
                        }}
                      >
                        <img src={shotUrl} alt={`${meta.name} proof screenshot ${sIdx + 1}`} referrerPolicy="no-referrer" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {sm.handoverInstructions && (
              <p className="detail-digital-note">
                <strong>Handover process:</strong> {sm.handoverInstructions}
              </p>
            )}
          </div>
        );
      })()}
      {selectedProduct.category !== 'Social Media' && (() => {
        const specEntries = formatCategorySpecEntries(selectedProduct.category, selectedProduct.categorySpecs);
        if (!specEntries.length) return null;
        return (
          <div className="detail-category-specs">
            <span className="digital-eyebrow">{selectedProduct.category.toUpperCase()} SPECIFICATIONS</span>
            <div className="detail-category-specs-grid">
              {specEntries.map(entry => (
                <div className="detail-category-spec-item" key={entry.key}>
                  <small>{entry.label}</small>
                  <strong>{entry.value}</strong>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
      {(selectedProduct.isDigital || (selectedProduct.digitalAssetsMeta && selectedProduct.digitalAssetsMeta.length > 0)) && (
        <div className="detail-digital-curriculum">
          <div className="detail-digital-head">
            <div>
              <span className="digital-eyebrow">INSTANT DIGITAL DELIVERY</span>
              <h3>
                {resolveDigitalProductType(selectedProduct) === 'course'
                  ? 'Included Course Lessons & Files'
                  : resolveDigitalProductType(selectedProduct) === 'ebook'
                    ? 'Included eBook & Reading Files'
                    : 'Included Digital Downloads'}
              </h3>
            </div>
            <span className="detail-digital-count tabular-nums">
              {selectedProduct.digitalAssetsMeta?.length
                ? `${selectedProduct.digitalAssetsMeta.length} file${selectedProduct.digitalAssetsMeta.length === 1 ? '' : 's'} unlocked on payment`
                : 'Digital delivery on payment'}
            </span>
          </div>
          {selectedProduct.digitalAssetsMeta && selectedProduct.digitalAssetsMeta.length > 0 ? (
            <div className="detail-curriculum-list">
              {selectedProduct.digitalAssetsMeta.map((asset, index) => (
                <div className="detail-curriculum-row" key={asset.id}>
                  <span className="detail-curriculum-num tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                  <div className="detail-curriculum-main">
                    <b>{asset.title}</b>
                    <small>
                      {asset.kind === 'video' ? <Film size={13} /> : asset.kind === 'audio' ? <Headphones size={13} /> : asset.kind === 'ebook' ? <BookOpen size={13} /> : asset.kind === 'archive' ? <FileArchive size={13} /> : <FileText size={13} />}
                      <span>{getDigitalKindLabel(asset.kind)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDigitalFileSize(asset.sizeBytes)}</span>
                      {asset.durationOrPages && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{asset.durationOrPages}</span>
                        </>
                      )}
                    </small>
                  </div>
                  <span className="detail-curriculum-lock">
                    <Lock size={13} /> Included
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="detail-digital-note">
              Delivered digitally right after payment is confirmed — access anytime in My Orders &amp; Downloads, with an automatic copy sent to your order email.
            </p>
          )}
          {selectedProduct.digitalDeliveryNote && (
            <p className="detail-digital-note">{selectedProduct.digitalDeliveryNote}</p>
          )}
        </div>
      )}
      {(() => {
        const productShop = shops.find(s => s.id === selectedProduct.vendorId);
        const isShopFollowed = productShop ? (followedShopIds.includes(productShop.id) || productShop.isFollowed) : false;
        return (
          <div className="detail-vendor-card">
            <div className="detail-vendor-info">
              <ShopAvatar
                shopName={productShop?.shopName || selectedProduct.vendorName || 'Yakaji Digital Hub'}
                iconUrl={productShop?.iconUrl}
                size="sm"
              />
              <div>
                <b className="shop-inline-verified">
                  <span>{productShop?.shopName || selectedProduct.vendorName || 'Yakaji Digital Hub'}</span>
                  <VerifiedShopBadge
                    verified={Boolean(productShop?.isVerified || selectedProduct.vendorVerified)}
                    tierId={productShop?.verificationTier || selectedProduct.vendorVerificationTier}
                    size="sm"
                    showLabel
                  />
                </b>
                <small className="tabular-nums">
                  {productShop
                    ? `${productShop.followerCount} follower${productShop.followerCount === 1 ? '' : 's'} · ${productShop.productCount} listing${productShop.productCount === 1 ? '' : 's'}`
                    : 'Marketplace Seller'}
                </small>
              </div>
            </div>
            <div className="detail-vendor-actions">
              {productShop && (
                <>
                  <button
                    type="button"
                    className={isShopFollowed ? 'follow-shop-btn is-following sm' : 'follow-shop-btn sm'}
                    disabled={followBusyId === productShop.id}
                    onClick={() => void toggleFollowShop(productShop)}
                  >
                    {isShopFollowed ? <Check size={14} /> : <Heart size={14} />}
                    <span>{isShopFollowed ? 'Following' : 'Follow'}</span>
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => openPublicShop(productShop.id)}
                  >
                    <Store size={14} /> Visit shop
                  </button>
                </>
              )}
              <button
                type="button"
                className="secondary-btn chat-vendor-btn"
                onClick={() => void openChatInbox(selectedProduct)}
              >
                <MessageCircle size={15} /> Chat
              </button>
            </div>
          </div>
        );
      })()}<div className="product-share-panel"><b>Share this product</b><div className="product-share-actions"><button type="button" className="secondary-btn" onClick={()=>copyProductLink(selectedProduct)}><Copy size={15}/> Copy link</button><button type="button" className="primary-btn" onClick={()=>shareProduct(selectedProduct)}><Share2 size={15}/> Share</button><a className="share-social whatsapp" href={'https://wa.me/?text='+encodeURIComponent(selectedProduct.name+' — '+money(selectedProduct.price)+' ('+usdtText(selectedProduct.price)+'). View on Yakaji Digital Hub: '+productShareUrl(selectedProduct))} target="_blank" rel="noopener noreferrer"><MessageCircle size={15}/> WhatsApp</a><a className="share-social" href={'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(productShareUrl(selectedProduct))} target="_blank" rel="noopener noreferrer">Facebook</a><a className="share-social" href={'https://twitter.com/intent/tweet?url='+encodeURIComponent(productShareUrl(selectedProduct))+'&text='+encodeURIComponent(selectedProduct.name+' — '+money(selectedProduct.price))} target="_blank" rel="noopener noreferrer">X / Twitter</a></div><small className="muted">Anyone who opens this link will go directly to this product.</small></div>{selectedProduct.options?.length>0 && <label className="detail-option">Select an option<select value={selectedProductOption} onChange={e=>setSelectedProductOption(e.target.value)}>{selectedProduct.options.map(option=><option key={option}>{option}</option>)}</select></label>}<div className="detail-quantity"><b>Quantity</b><div><button disabled={detailQuantity<=1} onClick={()=>setDetailQuantity(q=>Math.max(1,q-1))}>−</button><span>{detailQuantity}</span><button disabled={detailQuantity>=selectedProduct.stock} onClick={()=>setDetailQuantity(q=>Math.min(selectedProduct.stock,q+1))}>+</button></div></div><div className="detail-assurances"><div><span className="detail-assurances-icon"><Truck size={16}/></span><p><b>Delivery arrangement</b><small>Confirm delivery details at checkout</small></p></div><div><span className="detail-assurances-icon"><Lock size={16}/></span><p><b>Secure payment choices</b><small>Naira (Wallet, Paystack, Bank) or USDT Crypto</small></p></div><div><span className="detail-assurances-icon"><Headphones size={16}/></span><p><b>Marketplace support</b><small>Order assistance from Yakaji Digital Hub</small></p></div></div>
      <section className="product-review-section">
        <div className="review-heading">
          <div>
            <h3>Customer reviews</h3>
            <p className="review-summary">
              <b>{reviewAverage.toFixed(1)} / 5</b>{' '}
              <span aria-label={`${reviewAverage.toFixed(1)} out of 5 stars`}>
                {reviewCount > 0
                  ? '★'.repeat(Math.round(reviewAverage)) + '☆'.repeat(5 - Math.round(reviewAverage))
                  : '☆☆☆☆☆'}
              </span>{' '}
              · {reviewCount} review(s)
            </p>
          </div>
          <span className="review-verified-label">Customer ratings &amp; reviews</span>
        </div>
        {productReviews.length ? productReviews.map((review: any) => (
          <article className="product-review" key={review.id}>
            <div className="product-review-top">
              <b>{'★'.repeat(Math.min(5, Math.max(1, Number(review.rating || 5))))}{'☆'.repeat(5 - Math.min(5, Math.max(1, Number(review.rating || 5))))}</b>
              {review.verifiedPurchase && <span className="review-verified-badge">Verified buyer</span>}
            </div>
            <small>{review.customerName} · {new Date(review.updatedAt || review.createdAt).toLocaleDateString()}</small>
            <p>{review.comment}</p>
          </article>
        )) : (
          <p className="muted">No customer reviews yet. Be the first customer to rate and review this product.</p>
        )}
        {user ? (
          <form onSubmit={submitProductReview} className="review-form">
            <div className="review-star-picker">
              <span>Your star rating</span>
              <div role="radiogroup" aria-label="Choose your star rating">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    type="button"
                    key={star}
                    role="radio"
                    aria-checked={reviewRating === star}
                    aria-label={star + ' star' + (star === 1 ? '' : 's')}
                    className={reviewRating >= star ? 'selected' : ''}
                    onClick={() => { setReviewRating(star); setReviewError(''); }}
                  >
                    ★
                  </button>
                ))}
              </div>
              <small>{reviewRating} out of 5 stars ({['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][reviewRating - 1]})</small>
            </div>
            <label>
              Write your review
              <textarea
                required
                minLength={2}
                maxLength={1200}
                value={reviewComment}
                onChange={e => { setReviewComment(e.target.value); if (reviewError) setReviewError(''); }}
                placeholder="Share your rating and review about quality, delivery or experience..."
              />
            </label>
            {reviewError && <div className="review-inline-alert error" role="alert">{reviewError}</div>}
            {reviewNotice && <div className="review-inline-alert success" role="status">{reviewNotice}</div>}
            <button className="primary-btn" disabled={reviewSubmitting || reviewComment.trim().length < 2}>
              {reviewSubmitting
                ? 'Submitting review...'
                : productReviews.some((r: any) => r.userId === user.userId)
                  ? 'Update my review'
                  : 'Submit my review'}
            </button>
            <small className="muted">Rate 1–5 stars and publish your review anytime. One review per product; you can update it anytime.</small>
          </form>
        ) : (
          <div className="review-signin">
            <p>Sign in to rate with stars and write your review for this product.</p>
            <button type="button" className="secondary-btn" onClick={() => void signIn('login')}>Sign in to review</button>
          </div>
        )}
      </section>
      <div className="detail-buy-actions">
        <button
          type="button"
          className="primary-btn detail-add-btn"
          disabled={selectedProduct.stock < 1}
          onClick={() => {
            addToCart(selectedProduct, selectedProductOption, detailQuantity);
            setSelectedProduct(null);
          }}
        >
          <ShoppingBag size={17}/> Add {detailQuantity} to Cart · {money(selectedProduct.price * detailQuantity)}
        </button>
        <button
          type="button"
          className="detail-buy-now-btn"
          disabled={selectedProduct.stock < 1}
          onClick={() => {
            addToCart(selectedProduct, selectedProductOption, detailQuantity);
            setSelectedProduct(null);
            setCheckoutOpen(true);
          }}
        >
          <Zap size={17}/> Buy Now · {usdtText(selectedProduct.price * detailQuantity)}
        </button>
      </div>
      {activeMarketplaceAds.some((ad) => ad.id !== selectedProduct.id) && (
        <SponsoredAdBanner
          products={activeMarketplaceAds}
          variant="inline"
          excludeProductId={selectedProduct.id}
          cycleTick={marketAdCycleTick}
          money={money}
          usdtText={usdtText}
          isAddedMap={recentlyAddedIds}
          resolveShopVerification={resolveShopVerificationForAd}
          onOpenProduct={openProduct}
          onAddToCart={addToCart}
          onVisibleProductChange={(prod) => recordBoostImpressions([prod])}
        />
      )}

      {(() => {
        const related = getRelatedProducts(selectedProduct, approvedProducts, 4);
        if (!related.length) return null;
        return (
          <section className="detail-related-section" aria-label="Related products">
            <div className="detail-related-head">
              <h3>Related Products</h3>
              <button type="button" className="view-all-link" onClick={() => { const cat = selectedProduct.category; closeProduct(); navigateCategory(cat); }}>
                More in {selectedProduct.category} <ArrowRight size={14}/>
              </button>
            </div>
            <div className="detail-related-grid">
              {related.map((rel) => {
                const relImg = rel.images?.[0] || rel.socialMediaDetails?.screenshots?.[0] || '';
                const relDisc = getProductDiscountBadgeText(rel);
                return (
                  <button
                    type="button"
                    className="detail-related-card"
                    key={rel.id}
                    onClick={() => openProduct(rel)}
                  >
                    <div className="detail-related-media">
                      {relImg ? (
                        <img src={relImg} alt={rel.name} loading="lazy" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="media-placeholder"><Package size={22}/></div>
                      )}
                      {relDisc && <span className="detail-related-badge">{relDisc}</span>}
                    </div>
                    <div className="detail-related-body">
                      <b>{rel.name}</b>
                      <small className="tabular-nums">{money(rel.price)}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })()}
      </div></section></div>}
    {photoViewerOpen && selectedProduct && photoCount>0 && <div className="photo-viewer-overlay" onClick={()=>setPhotoViewerOpen(false)}><div className="photo-viewer" onClick={e=>e.stopPropagation()} onTouchStart={e=>setTouchStartX(e.touches[0].clientX)} onTouchEnd={e=>{if(touchStartX!==null){const delta=e.changedTouches[0].clientX-touchStartX;if(Math.abs(delta)>45)changePhoto(delta<0?1:-1);}setTouchStartX(null);}}><div className="photo-viewer-toolbar"><span>{selectedProduct.name} · {selectedImageIndex+1} / {photoCount}</span><button className="photo-viewer-close" aria-label="Close photo viewer" onClick={()=>setPhotoViewerOpen(false)}><X/></button></div><button className="photo-viewer-arrow previous" aria-label="Previous photo" onClick={()=>changePhoto(-1)} disabled={photoCount<2}><ChevronLeft/></button><img className="photo-viewer-image" src={activePhoto} alt={selectedProduct.name+' full size photo '+(selectedImageIndex+1)} referrerPolicy="no-referrer"/><button className="photo-viewer-arrow next" aria-label="Next photo" onClick={()=>changePhoto(1)} disabled={photoCount<2}><ChevronRight/></button><div className="photo-viewer-thumbnails">{detailGalleryImages.map((url,index)=><button key={url+index} className={selectedImageIndex===index?'active':''} onClick={()=>setSelectedImageIndex(index)}><img src={url} alt={'Select photo '+(index+1)} referrerPolicy="no-referrer"/></button>)}</div><small>Swipe left or right to browse photos · Use arrow keys on desktop</small></div></div>}
    {checkoutOpen && <div className="overlay" onClick={()=>setCheckoutOpen(false)}><section className="checkout" onClick={e=>e.stopPropagation()}><div className="checkout-head"><div><span className="eyebrow">YOUR SHOPPING CART</span><h2>Checkout</h2></div><button className="icon-btn" onClick={()=>setCheckoutOpen(false)}><X/></button></div>{cart.length ? <><div className="cart-lines">{cart.map(line=><div className="cart-line" key={line.product.id}><div><b>{line.product.name}</b><small className="tabular-nums">{line.product.discountActive ? <><del>{money(line.product.standardPrice || line.product.price)}</del> {money(line.product.price)} sale price</> : money(line.product.price)} · ≈ {usdtText(line.product.price)} each</small>{line.product.options.length>0&&<select value={line.option} onChange={e=>setCart(items=>items.map(x=>x.product.id===line.product.id?{...x,option:e.target.value}:x))}>{line.product.options.map(o=><option key={o}>{o}</option>)}</select>}</div><div className="qty"><button onClick={()=>setCart(items=>items.map(x=>x.product.id===line.product.id?{...x,quantity:Math.max(1,x.quantity-1)}:x))}>−</button><b>{line.quantity}</b><button onClick={()=>setCart(items=>items.map(x=>x.product.id===line.product.id?{...x,quantity:Math.min(x.product.stock,x.quantity+1)}:x))}>+</button><button className="remove" onClick={()=>setCart(items=>items.filter(x=>x.product.id!==line.product.id))}><Trash2 size={15}/></button></div></div>)}</div><div className="total-line tabular-nums"><span>Products subtotal</span><b>{money(cartSubtotal)} · ≈ {usdtText(cartSubtotal)}</b></div>
      <div className="coupon-entry"><label>Have a coupon code?</label><div><input value={couponCode} onChange={e=>{setCouponCode(e.target.value.toUpperCase());setAppliedCoupon(null);}} placeholder="Enter coupon code"/><button type="button" className="secondary-btn" onClick={applyCoupon} disabled={couponBusy || !couponCode.trim()}>{couponBusy?'Checking...':'Apply'}</button></div>{appliedCoupon && <small className="coupon-success">✓ {appliedCoupon.code} applied — you save {money(couponSavings)} ({usdtText(couponSavings)})</small>}</div>
      {couponSavings>0 && <div className="total-line coupon-saving tabular-nums"><span>Coupon discount</span><b>−{money(couponSavings)} · −{usdtText(couponSavings)}</b></div>}
      {customer.paymentMethod === 'Bank transfer' && <div className="total-line tabular-nums"><span>Bank transfer fee</span><b>{money(transferFee)}</b></div>}
      {customer.paymentMethod === 'Crypto' && <div className="total-line tabular-nums"><span>Crypto transfer fee ({formatUsdt(cryptoBreakdown.transferFeeUsdt)})</span><b>+{formatUsdt(cryptoBreakdown.transferFeeUsdt)} ({money(cryptoBreakdown.transferFeeNgn)})</b></div>}
      <div className="total-line tabular-nums"><span>Total to pay</span><b>{customer.paymentMethod === 'Crypto' ? `${formatUsdt(cryptoBreakdown.totalUsdt)} · ${money(cartTotal)}` : `${money(cartTotal)} · ≈ ${usdtText(cartTotal)}`}</b></div><form className="checkout-form" action={ORDER_FORMSPREE_ENDPOINT} method="POST" onSubmit={placeOrder}><input type="hidden" name="subtotalNgn" value={String(cartSubtotal)} /><input type="hidden" name="couponCode" value={appliedCoupon?.code || ''} /><input type="hidden" name="couponDiscountNgn" value={String(couponSavings)} /><input type="hidden" name="totalNgn" value={String(cartTotal)} /><label>Full name<input required name="customerName" value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})}/></label><label>Phone / WhatsApp<input required name="phone" type="tel" minLength={7} value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})}/></label><label>Email {cartHasDigitalProducts ? '(required — exact digital product is auto-sent here)' : customer.paymentMethod === 'Paystack' ? '(required for payment receipt)' : '(optional for guest checkout)'}<input required={customer.paymentMethod === 'Paystack' || cartHasDigitalProducts} name="email" type="email" value={customer.email} onChange={e=>setCustomer({...customer,email:e.target.value})} placeholder="name@example.com"/></label><label>Delivery address / instructions<textarea name="address" rows={2} value={customer.address} onChange={e=>setCustomer({...customer,address:e.target.value})}/></label><label>Payment method<select name="paymentMethod" value={customer.paymentMethod} onChange={e=>setCustomer({...customer,paymentMethod:e.target.value})}><option value="Wallet" disabled={!user}>1. Pay with wallet ({money(walletSummary?.balance || 0)} available)</option><option value="Paystack" disabled={!paystackReady}>2. Pay online with Paystack (Card / Bank / USSD){paystackReady ? '' : ' — awaiting setup'}</option><option value="Bank transfer">3. Manual bank transfer (Naira)</option>{publicCrypto.enabled && activeCryptoWallets.length > 0 ? <option value="Crypto">4. Pay with USDT Dollar / Crypto ({[...new Set(activeCryptoWallets.map((w) => w.symbol))].join(' / ')}) · +{formatUsdt(activeCryptoFeeUsdt)} fee</option> : <option value="Crypto" disabled>4. Pay with USDT Dollar / Crypto — awaiting wallet setup</option>}</select></label>
      {customer.paymentMethod === 'Crypto' && activeCryptoWallets.length > 0 && (
        <div className="full-field checkout-crypto-box">
          <div className="checkout-crypto-rate-summary tabular-nums">
            <div>
              <span>Exchange rate: 1 USDT = ₦{cryptoBreakdown.usdtNgnRate.toLocaleString('en-NG')}</span>
              <span>Items: {formatUsdt(cryptoBreakdown.itemsUsdt)} + Fee: {formatUsdt(cryptoBreakdown.transferFeeUsdt)}</span>
            </div>
            <div className="checkout-crypto-due-row">
              <strong>Exact total to send: {formatUsdt(cryptoBreakdown.totalUsdt)}</strong>
              <button
                type="button"
                className="secondary-btn crypto-copy-inline"
                onClick={() => navigator.clipboard?.writeText(cryptoBreakdown.totalUsdt.toFixed(2)).then(() => flash(`Copied ${cryptoBreakdown.totalUsdt.toFixed(2)} USDT to clipboard.`))}
              >
                <Copy size={13}/> Copy {cryptoBreakdown.totalUsdt.toFixed(2)}
              </button>
            </div>
          </div>
          <div className="checkout-crypto-head">
            <b><Coins size={15}/> Choose coin &amp; blockchain network</b>
            <small>{publicCrypto.checkoutNote}</small>
          </div>
          <div className="checkout-crypto-grid">
            {activeCryptoWallets.map((w) => {
              const selected = selectedCheckoutCryptoWallet?.id === w.id;
              return (
                <button
                  type="button"
                  key={w.id}
                  className={'checkout-crypto-option' + (selected ? ' selected' : '')}
                  onClick={() => setCryptoWalletId(w.id)}
                >
                  <b>{w.symbol}</b>
                  <span>{w.network}</span>
                </button>
              );
            })}
          </div>
          {selectedCheckoutCryptoWallet && (
            <Suspense fallback={null}>
              <CryptoWalletQrPanel
                address={selectedCheckoutCryptoWallet.address}
                coin={selectedCheckoutCryptoWallet.coin}
                symbol={selectedCheckoutCryptoWallet.symbol}
                network={selectedCheckoutCryptoWallet.network}
                amountUsdt={cryptoBreakdown.totalUsdt}
                instructions={selectedCheckoutCryptoWallet.instructions}
                defaultMode="qr"
                compact
                onCopied={flash}
              />
            </Suspense>
          )}
          <label className="checkout-crypto-hash-field">
            Transaction hash / sender reference (optional)
            <input
              name="cryptoTxHash"
              maxLength={140}
              value={cryptoTxHash}
              onChange={(e) => setCryptoTxHash(e.target.value)}
              placeholder="Paste TXID or wallet reference after sending, or leave blank and submit after checkout"
            />
          </label>
        </div>
      )}
      {cartHasDigitalProducts && (
        <div className="digital-inline-notice success" role="status">
          Automatic digital delivery: As soon as payment is confirmed, your exact digital product files and backup download links will be sent automatically to your email.
        </div>
      )}
      <p className="checkout-note">You can order as a guest without creating an account. {cartHasDigitalProducts ? 'Email is required for digital orders so your exact digital files are delivered automatically upon payment.' : 'Email is optional for manual bank transfer or crypto checkout, but required for Paystack receipts.'} Create an account or sign in if you want to use your wallet, save your profile and manage your account when you return. Manual bank &amp; cryptocurrency transfers are verified by Yakaji Digital Hub. {paystackMode === 'test' ? 'Paystack is currently in TEST MODE: test payments are simulations and cannot collect real customer money.' : paystackMode === 'live' ? 'Paystack is connected in LIVE MODE.' : ''}</p><button className="primary-btn full-btn" disabled={busy}>{busy?'Placing order...':'Place order'} <ArrowRight size={17}/></button></form></> : <div className="empty-box"><ShoppingBag size={40}/><h3>Your cart is empty</h3><p>Add products from the marketplace to begin.</p><button className="primary-btn" onClick={()=>setCheckoutOpen(false)}>Continue shopping</button></div>}</section></div>}
    {walletTransferDetails && <div className="overlay" onClick={()=>setWalletTransferDetails(null)}><section className="checkout transfer-instructions" onClick={e=>e.stopPropagation()}><div className="checkout-head"><div><span className="eyebrow">WALLET FUNDING · MANUAL BANK TRANSFER</span><h2>Continue funding your wallet</h2></div><button className="icon-btn" onClick={()=>setWalletTransferDetails(null)}><X/></button></div><div className="transfer-card"><p>Wallet funding reference: <b>{walletTransferDetails.reference}</b></p><p>Wallet amount to credit: <b>{money(walletTransferDetails.amount)}</b> · Fee: {money(walletTransferDetails.fee)}</p><p>Amount to transfer: <strong>{money(walletTransferDetails.total)}</strong></p><hr/><p>Account name</p><h3>Yakaji Digital Hub</h3><p>Account number</p><h2>3005758913</h2><p>Bank</p><h3>Moniepoint MFB</h3><p className="checkout-note">Use the wallet funding reference above as your transfer narration so Yakaji Digital Hub can identify your payment.</p><button className="secondary-btn full-btn" onClick={()=>navigator.clipboard?.writeText('3005758913').then(()=>flash('Account number copied.'))}>Copy account number</button></div><p className="checkout-note">Your wallet will be credited only after Yakaji Digital Hub confirms the transfer. This is a wallet funding action only; it does not submit or change any withdrawal request.</p><button className="primary-btn full-btn" onClick={()=>setWalletTransferDetails(null)}>I understand</button></section></div>}
    {walletCryptoDetails && (
      <div className="overlay" onClick={() => setWalletCryptoDetails(null)}>
        <section className="checkout transfer-instructions" onClick={(e) => e.stopPropagation()}>
          <div className="checkout-head">
            <div>
              <span className="eyebrow">WALLET FUNDING · CRYPTOCURRENCY DEPOSIT</span>
              <h2>Send {formatUsdt(walletCryptoDetails.totalUsdt)} to fund wallet</h2>
            </div>
            <button className="icon-btn" onClick={() => setWalletCryptoDetails(null)} aria-label="Close crypto funding instructions">
              <X />
            </button>
          </div>
          <div className="transfer-card tabular-nums">
            <p>Reference: <b>{walletCryptoDetails.reference}</b></p>
            <p>Wallet credit: <b>{money(walletCryptoDetails.amount)}</b> ({formatUsdt(walletCryptoDetails.depositUsdt)})</p>
            <p>Crypto funding fee: <b>+{formatUsdt(walletCryptoDetails.feeUsdt)}</b> ({money(walletCryptoDetails.feeNgn)})</p>
            <p>Rate: <b>1 USDT = ₦{walletCryptoDetails.usdtNgnRate.toLocaleString('en-NG')}</b></p>
            <p>Exact amount to send: <strong>{formatUsdt(walletCryptoDetails.totalUsdt)}</strong></p>
            <hr />
            <p>Selected coin &amp; network</p>
            <h3>{walletCryptoDetails.coin} ({walletCryptoDetails.symbol}) · {walletCryptoDetails.network}</h3>
            <Suspense fallback={null}>
              <CryptoWalletQrPanel
                address={walletCryptoDetails.address}
                coin={walletCryptoDetails.coin}
                symbol={walletCryptoDetails.symbol}
                network={walletCryptoDetails.network}
                amountUsdt={walletCryptoDetails.totalUsdt}
                instructions={walletCryptoDetails.instructions}
                defaultMode="qr"
                onCopied={flash}
              />
            </Suspense>
            {walletCryptoDetails.txHash && (
              <p className="crypto-modal-tx">
                Submitted TX hash: <b>{walletCryptoDetails.txHash}</b>
              </p>
            )}
          </div>
          <p className="checkout-note">
            Your wallet will be credited with {money(walletCryptoDetails.amount)} after Yakaji Digital Hub verifies your crypto transfer. You can submit or update your TX hash anytime in My Wallet.
          </p>
          <button className="primary-btn full-btn" onClick={() => setWalletCryptoDetails(null)}>Done</button>
        </section>
      </div>
    )}
    {manualTransferOrder && <div className="overlay" onClick={()=>setManualTransferOrder(null)}><section className="checkout transfer-instructions" onClick={e=>e.stopPropagation()}><div className="checkout-head"><div><span className="eyebrow">MANUAL BANK TRANSFER</span><h2>{manualTransferOrder.creditAmount ? 'Fund your wallet' : 'Complete your payment'}</h2></div><button className="icon-btn" onClick={()=>setManualTransferOrder(null)}><X/></button></div><div className="transfer-card"><p>{manualTransferOrder.creditAmount ? 'Top-up reference:' : 'Order number:'} <b>{manualTransferOrder.orderNumber}</b></p>{manualTransferOrder.creditAmount && <p>Wallet amount to credit: <b>{money(manualTransferOrder.creditAmount)}</b> · Fee: {money(manualTransferOrder.fee || 0)}</p>}<p>Amount to transfer: <strong>{money(manualTransferOrder.total)}</strong></p><hr/><p>Account name</p><h3>Yakaji Digital Hub</h3><p>Account number</p><h2>3005758913</h2><p>Bank</p><h3>Moniepoint MFB</h3>{manualTransferOrder.creditAmount && <p className="checkout-note">Use the top-up reference above as your transfer narration so Yakaji Digital Hub can identify your payment.</p>}<button className="secondary-btn full-btn" onClick={()=>navigator.clipboard?.writeText('3005758913').then(()=>flash('Account number copied.'))}>Copy account number</button></div><p className="checkout-note">After making the transfer, keep your receipt. Your order or wallet top-up will remain pending until Yakaji Digital Hub confirms the money received. Do not make a second payment for the same reference.</p><button className="primary-btn full-btn" onClick={()=>setManualTransferOrder(null)}>I understand</button></section></div>}
    {cryptoPaymentOrder && (
      <div className="overlay" onClick={() => setCryptoPaymentOrder(null)}>
        <section className="checkout transfer-instructions" onClick={(e) => e.stopPropagation()}>
          <div className="checkout-head">
            <div>
              <span className="eyebrow">USDT / CRYPTOCURRENCY PAYMENT</span>
              <h2>Send {formatUsdt(cryptoPaymentOrder.totalUsdt)} to complete order</h2>
            </div>
            <button className="icon-btn" onClick={() => setCryptoPaymentOrder(null)} aria-label="Close crypto instructions">
              <X />
            </button>
          </div>
          <div className="transfer-card tabular-nums">
            <p>Order number: <b>{cryptoPaymentOrder.orderNumber}</b></p>
            <p>Products subtotal (USDT): <b>{formatUsdt(cryptoPaymentOrder.itemsUsdt)}</b></p>
            <p>Crypto transfer fee: <b>+{formatUsdt(cryptoPaymentOrder.transferFeeUsdt)}</b> ({money(cryptoPaymentOrder.transferFeeNgn)})</p>
            <p>Locked exchange rate: <b>1 USDT = ₦{cryptoPaymentOrder.usdtNgnRate.toLocaleString('en-NG')}</b></p>
            <p>Exact amount to send: <strong>{formatUsdt(cryptoPaymentOrder.totalUsdt)}</strong> ({money(cryptoPaymentOrder.total)})</p>
            <button
              type="button"
              className="secondary-btn full-btn"
              onClick={() =>
                navigator.clipboard?.writeText(cryptoPaymentOrder.totalUsdt.toFixed(2)).then(() => flash(`Copied ${cryptoPaymentOrder.totalUsdt.toFixed(2)} USDT.`))
              }
            >
              <Copy size={15} /> Copy exact USDT amount ({cryptoPaymentOrder.totalUsdt.toFixed(2)})
            </button>
            <hr />
            <p>Selected coin &amp; network</p>
            <h3>{cryptoPaymentOrder.coin} ({cryptoPaymentOrder.symbol}) · {cryptoPaymentOrder.network}</h3>
            <Suspense fallback={null}>
              <CryptoWalletQrPanel
                address={cryptoPaymentOrder.address}
                coin={cryptoPaymentOrder.coin}
                symbol={cryptoPaymentOrder.symbol}
                network={cryptoPaymentOrder.network}
                amountUsdt={cryptoPaymentOrder.totalUsdt}
                defaultMode="qr"
                onCopied={flash}
              />
            </Suspense>
            {cryptoPaymentOrder.txHash && (
              <p className="crypto-modal-tx">
                Submitted TX hash: <b>{cryptoPaymentOrder.txHash}</b>
              </p>
            )}
          </div>
          {cryptoPaymentOrder.instructions && (
            <p className="checkout-note">{cryptoPaymentOrder.instructions}</p>
          )}
          <p className="checkout-note">
            Send the exact <b>{formatUsdt(cryptoPaymentOrder.totalUsdt)}</b> (including the <b>{formatUsdt(cryptoPaymentOrder.transferFeeUsdt)}</b> transfer fee) via <b>{cryptoPaymentOrder.symbol}</b> on the <b>{cryptoPaymentOrder.network}</b> network. Your order stays pending until Yakaji Digital Hub verifies receipt on-chain.
          </p>
          <button type="button" className="primary-btn full-btn" onClick={() => setCryptoPaymentOrder(null)}>
            I have noted the crypto wallet details
          </button>
        </section>
      </div>
    )}
    {notificationsOpen && <div className="overlay" onClick={()=>setNotificationsOpen(false)}><section className="checkout notifications-panel" onClick={e=>e.stopPropagation()}><div className="checkout-head"><div><span className="eyebrow">YAKAJI DIGITAL HUB</span><h2>Notifications</h2></div><button className="icon-btn" onClick={()=>setNotificationsOpen(false)} aria-label="Close notifications"><X/></button></div><div className="notification-actions"><button className="secondary-btn" onClick={enablePushNotifications}>Enable device alerts</button>{unreadNotifications>0 && <button className="secondary-btn" onClick={markAllNotificationsRead}>Mark all as read</button>}</div><div className="notification-list">{userNotifications.length ? userNotifications.map(n=>{
      const kind = String(n.kind || '').toLowerCase();
      const icon = kind === 'order' ? <Package size={16}/> : kind === 'chat' ? <MessageSquare size={16}/> : kind === 'support' ? <Headphones size={16}/> : kind === 'announcement' ? <Megaphone size={16}/> : kind === 'wallet' || kind === 'topup' || kind === 'withdrawal' ? <Wallet size={16}/> : kind === 'vendor_verification' ? <ShieldCheck size={16}/> : kind === 'vendor' || kind === 'shop' ? <Store size={16}/> : kind === 'affiliate' ? <TrendingUp size={16}/> : kind === 'product' ? <ShoppingBag size={16}/> : kind === 'profile' || kind === 'security' ? <UserRound size={16}/> : <Bell size={16}/>;
      return <article className={'notification-item '+(n.read?'read':'unread')} key={n.id} onClick={()=>void openNotificationTarget(n)} role="button" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); void openNotificationTarget(n); } }}><span className="notification-dot">{icon}</span><div className="notification-copy"><b>{n.title}</b><p>{n.message}</p><div className="notification-footer-row"><small>{new Date(n.createdAt).toLocaleString()}</small><span className="notification-item-cta">View details <ArrowRight size={12}/></span></div>{!n.read && <button type="button" className="notification-mark-read" onClick={e => { e.stopPropagation(); void markNotificationRead(String(n.id)); }}>Mark as read</button>}</div></article>;
    }) : <div className="empty-box"><Bell size={34}/><h3>You're all caught up</h3><p>Order updates, wallet activity, approvals, messages, and announcements will appear here.</p></div>}</div></section></div>}
    {digitalSuccessOrder && (
      <Suspense fallback={null}>
        <DigitalPurchaseSuccessModal
          payload={digitalSuccessOrder}
          onClose={() => setDigitalSuccessOrder(null)}
          onOpenLibrary={user ? () => {
            setDigitalSuccessOrder(null);
            setHighlightedOrderId(digitalSuccessOrder?.orderId || '');
            setPage('orders');
            void loadCustomerOrders();
          } : undefined}
          onEmailSent={({ recipient, attachedCount, sentAt }) => {
            setDigitalSuccessOrder((prev) =>
              prev
                ? {
                    ...prev,
                    autoEmailSent: true,
                    autoEmailedTo: recipient,
                    autoAttachedCount: attachedCount,
                    autoEmailError: '',
                  }
                : null
            );
            setCustomerOrders((prev) =>
              prev.map((item) =>
                item.id === digitalSuccessOrder?.orderId
                  ? {
                      ...item,
                      digitalDeliveryEmailSentAt: sentAt,
                      digitalDeliveryAutoRecipient: recipient,
                      digitalDeliveryAutoAttachedCount: attachedCount,
                      digitalDeliveryEmailLastError: undefined,
                    }
                  : item
              )
            );
          }}
          onToast={flash}
        />
      </Suspense>
    )}
    {chatOpen && (
      <Suspense fallback={null}>
        <DirectChatModal
          open={chatOpen}
          currentUserId={user?.userId}
          conversations={chatConversations}
          activeChatId={activeChatId}
          messages={chatMessages}
          draft={chatDraft}
          busy={chatBusy}
          onClose={() => setChatOpen(false)}
          onSelectChat={(id) => setActiveChatId(id)}
          onChangeDraft={(next) => setChatDraft(next)}
          onUploadMedia={uploadChatMedia}
          onSendMessage={sendChatMessage}
          onError={(msg) => setError(msg)}
        />
      </Suspense>
    )}
    {isAdmin && activeDetailOrder && (
      <Suspense fallback={null}>
        <AdminOrderDetailsModal
          order={activeDetailOrder}
          onClose={() => {
            setDetailOrderId('');
            setDetailOrderFallback(null);
          }}
          money={money}
          paymentStatusLabel={paymentStatusLabel}
          onChangeStatus={(id, status) => void changeOrderStatus(id, status)}
          onUpdateOrder={(id, patch) => updateAdminOrder(id, patch)}
          onConfirmPayment={(id, manual) => void confirmPayment(id, manual)}
          onReviewPayment={(id, decision) => void reviewPayment(id, decision)}
          onResendEmails={(id) => void resendOrderEmails(id)}
          resendingEmail={resendingOrderId === activeDetailOrder.id}
        />
      </Suspense>
    )}
    {error && <div className="alert-error"><span>{error}</span><button onClick={()=>setError('')}><X size={16}/></button></div>}
    {notice && <div className="toast"><CheckCircle2 size={18}/>{notice}</div>}
    {!isAdmin && page !== 'support' && page !== 'login' && page !== 'signup' && page !== 'reset-password' && page !== 'admin-invite' && <button type="button" className="floating-support-help" onClick={()=>setPage('support')} aria-label="Open customer support"><MessageCircle size={18}/><span>Live Support</span></button>}
    <footer className="footer">
      <div className="footer-box">
        <div className="footer-inner">
          <div className="footer-brand">
            <MarketplaceLogo size="sm" dark />
            <span>Shop · Learn · Grow</span>
            <small>Curated international marketplace for digital goods, courses, business services, and verified physical storefronts.</small>
          </div>
          <div className="footer-links">
            <button onClick={navigateHome}>Marketplace</button>
            <button onClick={navigateProperties}>Properties</button>
            <button onClick={() => { setPage('support'); pushCleanPath('/contact'); window.scrollTo({ top: 0, behavior: 'auto' }); }}>Contact Us</button>
            <button onClick={() => setPage('support')}>Help &amp; Support</button>
            <button onClick={navigateTerms}>Terms of Service</button>
            <button onClick={navigatePrivacy}>Privacy Policy</button>
            <button onClick={openVendor}>Vendor Portal</button>
            <button onClick={openAffiliate}>Affiliate Programme</button>
            <button onClick={() => { if (user) void openWallet(); else navigateLogin(); }}>My Wallet</button>
            <button onClick={() => { if (user) void openProfile(); else navigateLogin(); }}>My Account</button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Yakaji Digital Hub. All rights reserved.</span>
          <span>Secure Checkout · Verified Independent Vendors · <button type="button" className="footer-legal-link" onClick={navigateTerms}>Terms of Service</button> · <button type="button" className="footer-legal-link" onClick={navigatePrivacy}>Privacy Policy</button></span>
        </div>
      </div>
    </footer>

    {page !== 'login' && page !== 'signup' && page !== 'reset-password' && page !== 'admin-invite' && (
      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <button
          type="button"
          className={page === 'home' ? 'active' : ''}
          onClick={navigateHome}
        >
          <Home size={19}/>
          <span>Home</span>
        </button>
        <button
          type="button"
          className={page === 'catalog' || page === 'category' ? 'active' : ''}
          onClick={() => navigateCatalog()}
        >
          <LayoutDashboard size={19}/>
          <span>Categories</span>
        </button>
        <button
          type="button"
          className={page === 'shops' || page === 'shop' ? 'active' : ''}
          onClick={() => navigateShops('all')}
        >
          <Store size={19}/>
          <span>Shops</span>
        </button>
        <button
          type="button"
          className={checkoutOpen ? 'active' : ''}
          onClick={() => setCheckoutOpen(true)}
        >
          <span className="mobile-nav-icon-wrap">
            <ShoppingBag size={19}/>
            {cartCount > 0 && <b className="mobile-nav-badge">{cartCount > 99 ? '99+' : cartCount}</b>}
          </span>
          <span>Cart</span>
        </button>
        <button
          type="button"
          className={page === 'profile' || page === 'wallet' || page === 'orders' ? 'active' : ''}
          onClick={user ? openProfile : navigateLogin}
        >
          <UserRound size={19}/>
          <span>{user ? 'Account' : 'Sign in'}</span>
        </button>
      </nav>
    )}
  </div>;
}
export default App;
