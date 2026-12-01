export const DEDICATED_SUPABASE_TABLES = new Set([
  'users',
  'profiles',
  'email_accounts',
  'password_resets',
  'vendors',
  'affiliates',
  'wallet_accounts',
  'wallet_transactions',
  'products',
  'orders',
]);

export interface SupabasePublicConfig {
  projectName: string;
  projectId: string;
  url: string;
  restUrl: string;
  publishableKey: string;
}

export function normalizeSupabaseUrl(rawUrl: string | undefined | null): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const cleanedPath = parsed.pathname
      .replace(/\/+$/, '')
      .replace(/\/rest\/v1$/i, '');
    return `${parsed.origin}${cleanedPath}`.replace(/\/+$/, '');
  } catch {
    return trimmed
      .replace(/\/+$/, '')
      .replace(/\/rest\/v1$/i, '');
  }
}

export function buildSupabaseRestUrl(rawUrl: string | undefined | null): string {
  const base = normalizeSupabaseUrl(rawUrl);
  return base ? `${base}/rest/v1` : '';
}

export function extractSupabaseProjectRef(rawUrl: string | undefined | null): string {
  const base = normalizeSupabaseUrl(rawUrl);
  if (!base) return '';
  try {
    const { hostname } = new URL(base);
    const match = hostname.match(/^([a-z0-9-]+)\.supabase\.(co|in|net)$/i);
    return match ? match[1] : '';
  } catch {
    return '';
  }
}

export function isPublishableSupabaseKey(key: string | undefined | null): boolean {
  const trimmed = String(key || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('sb_publishable_')) return true;
  return isJwtWithRole(trimmed, 'anon');
}

export function isSecretSupabaseKey(key: string | undefined | null): boolean {
  const trimmed = String(key || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('sb_secret_')) return true;
  return isJwtWithRole(trimmed, 'service_role');
}

function isJwtWithRole(token: string, expectedRole: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const payloadJson = decodeBase64Url(parts[1]);
    const payload = JSON.parse(payloadJson) as { role?: unknown };
    return payload?.role === expectedRole;
  } catch {
    return false;
  }
}

function decodeBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const mod = padded.length % 4;
  const base64 = mod === 0 ? padded : padded + '='.repeat(4 - mod);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(base64, 'base64').toString('utf8');
  }
  return atob(base64);
}

export function resolveSupabasePublicConfig(sources: {
  envUrl?: string;
  envProjectId?: string;
  envPublishableKey?: string;
  fileConfig?: Partial<SupabasePublicConfig> | null;
}): SupabasePublicConfig {
  const rawUrl = sources.envUrl?.trim() || sources.fileConfig?.url || sources.fileConfig?.restUrl || '';
  const url = normalizeSupabaseUrl(rawUrl);
  const restUrl = buildSupabaseRestUrl(url);
  const projectId =
    sources.envProjectId?.trim() ||
    sources.fileConfig?.projectId?.trim() ||
    extractSupabaseProjectRef(url);
  const projectName = sources.fileConfig?.projectName?.trim() || 'yakaji-digital-hub-marketplace';
  const rawPub = sources.envPublishableKey?.trim() || sources.fileConfig?.publishableKey?.trim() || '';
  const publishableKey = isSecretSupabaseKey(rawPub) ? '' : rawPub;

  return {
    projectName,
    projectId,
    url,
    restUrl,
    publishableKey,
  };
}

export function canonicalEmailKey(email: string): string {
  const normalized = String(email || '').trim().toLowerCase();
  const at = normalized.lastIndexOf('@');
  if (at <= 0) return normalized;
  const local = normalized.slice(0, at);
  const domain = normalized.slice(at + 1);
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const plusIdx = local.indexOf('+');
    const baseLocal = (plusIdx >= 0 ? local.slice(0, plusIdx) : local).replace(/\./g, '');
    return `${baseLocal}@gmail.com`;
  }
  return `${local}@${domain}`;
}

export const KNOWN_TABLE_KEYS: Record<string, Set<string>> = {
  users: new Set([
    'id',
    'email',
    'canonicalEmail',
    'fullName',
    'phone',
    'role',
    'passwordHash',
    'accountStatus',
    'lastLoginAt',
    'lastPasswordResetAt',
    'createdAt',
    'updatedAt',
  ]),
  profiles: new Set([
    'id',
    'email',
    'fullName',
    'phone',
    'whatsapp',
    'address',
    'city',
    'state',
    'country',
    'avatarPath',
    'lastSeenAt',
    'createdAt',
    'updatedAt',
  ]),
  email_accounts: new Set(['id', 'userId', 'email', 'createdAt']),
  password_resets: new Set([
    'id',
    'userId',
    'email',
    'codeHash',
    'expiresAt',
    'attempts',
    'usedAt',
    'createdAt',
  ]),
  vendors: new Set([
    'id',
    'shopName',
    'ownerName',
    'email',
    'phone',
    'description',
    'status',
    'reviewedAt',
    'createdAt',
  ]),
  affiliates: new Set([
    'id',
    'userId',
    'fullName',
    'email',
    'phone',
    'whatsapp',
    'address',
    'city',
    'state',
    'socialHandle',
    'promotionMethod',
    'referralCode',
    'status',
    'registrationPaymentStatus',
    'registrationPaymentMethod',
    'registrationFee',
    'reviewedAt',
    'reviewedBy',
    'createdAt',
  ]),
  wallet_accounts: new Set(['id', 'balance', 'updatedAt']),
  wallet_transactions: new Set([
    'id',
    'userId',
    'amount',
    'type',
    'description',
    'reference',
    'actorId',
    'createdAt',
  ]),
  products: new Set([
    'id',
    'name',
    'category',
    'price',
    'discountPrice',
    'discountPercent',
    'discountStartAt',
    'discountEndAt',
    'description',
    'stock',
    'tag',
    'affiliateCommissionPercent',
    'marketplaceCommissionPercent',
    'options',
    'images',
    'videos',
    'vendorId',
    'vendorName',
    'status',
    'createdAt',
    'updatedAt',
  ]),
  orders: new Set([
    'id',
    'orderNumber',
    'customerUserId',
    'customerName',
    'phone',
    'email',
    'address',
    'paymentMethod',
    'paymentStatus',
    'status',
    'subtotal',
    'couponCode',
    'couponDiscount',
    'transferFee',
    'total',
    'paymentGatewayFee',
    'affiliateId',
    'affiliateReferralCode',
    'items',
    'trackingNumber',
    'courier',
    'adminNote',
    'paystackReference',
    'paymentReference',
    'paymentCompletedAt',
    'paymentNotificationSentAt',
    'refundStatus',
    'refundedAt',
    'cancelledAt',
    'cancelledBy',
    'createdAt',
    'updatedAt',
  ]),
};

function pickExtra(rec: Record<string, unknown>, knownKeys: Set<string>): Record<string, unknown> {
  const extra: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (!knownKeys.has(k) && v !== undefined) {
      extra[k] = v;
    }
  }
  return extra;
}

function cleanHydratedRecord(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null) {
      out[k] = v;
    }
  }
  return out;
}

export function dbRowToRecord(table: string, row: Record<string, unknown>): Record<string, unknown> {
  const extra = (row.extra && typeof row.extra === 'object' ? row.extra : {}) as Record<string, unknown>;
  switch (table) {
    case 'users':
      return cleanHydratedRecord({
        ...extra,
        id: row.id,
        email: row.email,
        canonicalEmail: row.canonical_email,
        fullName: row.full_name,
        phone: row.phone,
        role: row.role,
        passwordHash: row.password_hash ?? undefined,
        accountStatus: row.account_status,
        lastLoginAt: row.last_login_at ?? undefined,
        lastPasswordResetAt: row.last_password_reset_at ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    case 'profiles':
      return cleanHydratedRecord({
        ...extra,
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        whatsapp: row.whatsapp,
        address: row.address,
        city: row.city,
        state: row.state,
        country: row.country,
        avatarPath: row.avatar_path,
        lastSeenAt: row.last_seen_at ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    case 'email_accounts':
      return cleanHydratedRecord({
        id: row.id,
        userId: row.user_id,
        email: row.email,
        createdAt: row.created_at,
      });
    case 'password_resets':
      return cleanHydratedRecord({
        id: row.id,
        userId: row.user_id,
        email: row.email,
        codeHash: row.code_hash,
        expiresAt: row.expires_at,
        attempts: Number(row.attempts || 0),
        usedAt: row.used_at ?? undefined,
        createdAt: row.created_at,
      });
    case 'vendors':
      return cleanHydratedRecord({
        ...extra,
        id: row.id,
        shopName: row.shop_name,
        ownerName: row.owner_name,
        email: row.email,
        phone: row.phone,
        description: row.description,
        status: row.status,
        reviewedAt: row.reviewed_at ?? undefined,
        createdAt: row.created_at,
      });
    case 'affiliates':
      return cleanHydratedRecord({
        ...extra,
        id: row.id,
        userId: row.user_id,
        fullName: row.full_name,
        email: row.email,
        phone: row.phone,
        whatsapp: row.whatsapp,
        address: row.address,
        city: row.city,
        state: row.state,
        socialHandle: row.social_handle,
        promotionMethod: row.promotion_method,
        referralCode: row.referral_code,
        status: row.status,
        registrationPaymentStatus: row.registration_payment_status,
        registrationPaymentMethod: row.registration_payment_method,
        registrationFee: Number(row.registration_fee || 0),
        reviewedAt: row.reviewed_at ?? undefined,
        reviewedBy: row.reviewed_by ?? undefined,
        createdAt: row.created_at,
      });
    case 'wallet_accounts':
      return cleanHydratedRecord({
        id: row.id,
        balance: Number(row.balance || 0),
        updatedAt: row.updated_at,
      });
    case 'wallet_transactions':
      return cleanHydratedRecord({
        ...extra,
        id: row.id,
        userId: row.user_id,
        amount: Number(row.amount || 0),
        type: row.type,
        description: row.description,
        reference: row.reference,
        actorId: row.actor_id,
        createdAt: row.created_at,
      });
    case 'products':
      return cleanHydratedRecord({
        ...extra,
        id: row.id,
        name: row.name,
        category: row.category,
        price: Number(row.price || 0),
        discountPrice: Number(row.discount_price || 0),
        discountPercent: Number(row.discount_percent || 0),
        discountStartAt: row.discount_start_at ?? undefined,
        discountEndAt: row.discount_end_at ?? undefined,
        description: row.description,
        stock: Number(row.stock || 0),
        tag: row.tag,
        affiliateCommissionPercent: Number(row.affiliate_commission_percent || 0),
        marketplaceCommissionPercent:
          row.marketplace_commission_percent === null || row.marketplace_commission_percent === undefined
            ? undefined
            : Number(row.marketplace_commission_percent),
        options: Array.isArray(row.options) ? row.options : [],
        images: Array.isArray(row.images) ? row.images : [],
        videos: Array.isArray(row.videos) ? row.videos : [],
        vendorId: row.vendor_id,
        vendorName: row.vendor_name,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at ?? undefined,
      });
    case 'orders':
      return cleanHydratedRecord({
        ...extra,
        id: row.id,
        orderNumber: row.order_number,
        customerUserId: row.customer_user_id ?? undefined,
        customerName: row.customer_name,
        phone: row.phone,
        email: row.email,
        address: row.address,
        paymentMethod: row.payment_method,
        paymentStatus: row.payment_status,
        status: row.status,
        subtotal: row.subtotal === null || row.subtotal === undefined ? undefined : Number(row.subtotal),
        couponCode: row.coupon_code ?? undefined,
        couponDiscount:
          row.coupon_discount === null || row.coupon_discount === undefined
            ? undefined
            : Number(row.coupon_discount),
        transferFee:
          row.transfer_fee === null || row.transfer_fee === undefined ? undefined : Number(row.transfer_fee),
        total: Number(row.total || 0),
        paymentGatewayFee:
          row.payment_gateway_fee === null || row.payment_gateway_fee === undefined
            ? undefined
            : Number(row.payment_gateway_fee),
        affiliateId: row.affiliate_id ?? undefined,
        affiliateReferralCode: row.affiliate_referral_code ?? undefined,
        items: Array.isArray(row.items) ? row.items : [],
        trackingNumber: row.tracking_number ?? undefined,
        courier: row.courier ?? undefined,
        adminNote: row.admin_note ?? undefined,
        paystackReference: row.paystack_reference ?? undefined,
        paymentReference: row.payment_reference ?? undefined,
        paymentCompletedAt: row.payment_completed_at ?? undefined,
        paymentNotificationSentAt: row.payment_notification_sent_at ?? undefined,
        refundStatus: row.refund_status ?? undefined,
        refundedAt: row.refunded_at ?? undefined,
        cancelledAt: row.cancelled_at ?? undefined,
        cancelledBy: row.cancelled_by ?? undefined,
        createdAt: row.created_at,
        updatedAt: row.updated_at ?? undefined,
      });
    default: {
      const data = (row.data && typeof row.data === 'object' ? row.data : {}) as Record<string, unknown>;
      return { ...data, id: String(data.id || row.record_id || '') };
    }
  }
}

export function recordToDbRow(
  table: string,
  rec: Record<string, unknown>,
  nowIso: string = new Date().toISOString()
): Record<string, unknown> {
  const id = String(rec.id || '');
  switch (table) {
    case 'users': {
      const email = String(rec.email || '').trim().toLowerCase();
      return {
        id,
        email,
        canonical_email: String(rec.canonicalEmail || canonicalEmailKey(email)),
        full_name: String(rec.fullName || ''),
        phone: String(rec.phone || ''),
        role: String(rec.role || 'customer'),
        password_hash: rec.passwordHash ? String(rec.passwordHash) : null,
        account_status: String(rec.accountStatus || 'active'),
        last_login_at: rec.lastLoginAt ? String(rec.lastLoginAt) : null,
        last_password_reset_at: rec.lastPasswordResetAt ? String(rec.lastPasswordResetAt) : null,
        created_at: String(rec.createdAt || nowIso),
        updated_at: String(rec.updatedAt || nowIso),
        extra: pickExtra(rec, KNOWN_TABLE_KEYS.users),
      };
    }
    case 'profiles':
      return {
        id,
        email: String(rec.email || ''),
        full_name: String(rec.fullName || ''),
        phone: String(rec.phone || ''),
        whatsapp: String(rec.whatsapp || ''),
        address: String(rec.address || ''),
        city: String(rec.city || ''),
        state: String(rec.state || ''),
        country: String(rec.country || 'Nigeria'),
        avatar_path: String(rec.avatarPath || ''),
        last_seen_at: rec.lastSeenAt ? String(rec.lastSeenAt) : null,
        created_at: String(rec.createdAt || nowIso),
        updated_at: String(rec.updatedAt || ''),
        extra: pickExtra(rec, KNOWN_TABLE_KEYS.profiles),
      };
    case 'email_accounts':
      return {
        id,
        user_id: String(rec.userId || ''),
        email: String(rec.email || ''),
        created_at: String(rec.createdAt || nowIso),
      };
    case 'password_resets':
      return {
        id,
        user_id: String(rec.userId || ''),
        email: String(rec.email || ''),
        code_hash: String(rec.codeHash || ''),
        expires_at: String(rec.expiresAt || nowIso),
        attempts: Number(rec.attempts || 0),
        used_at: rec.usedAt ? String(rec.usedAt) : null,
        created_at: String(rec.createdAt || nowIso),
      };
    case 'vendors':
      return {
        id,
        shop_name: String(rec.shopName || ''),
        owner_name: String(rec.ownerName || ''),
        email: String(rec.email || ''),
        phone: String(rec.phone || ''),
        description: String(rec.description || ''),
        status: String(rec.status || 'pending'),
        reviewed_at: rec.reviewedAt ? String(rec.reviewedAt) : null,
        created_at: String(rec.createdAt || nowIso),
        extra: pickExtra(rec, KNOWN_TABLE_KEYS.vendors),
      };
    case 'affiliates':
      return {
        id,
        user_id: String(rec.userId || id),
        full_name: String(rec.fullName || rec.name || ''),
        email: String(rec.email || ''),
        phone: String(rec.phone || ''),
        whatsapp: String(rec.whatsapp || ''),
        address: String(rec.address || ''),
        city: String(rec.city || ''),
        state: String(rec.state || ''),
        social_handle: String(rec.socialHandle || ''),
        promotion_method: String(rec.promotionMethod || ''),
        referral_code: String(rec.referralCode || ''),
        status: String(rec.status || 'pending'),
        registration_payment_status: String(rec.registrationPaymentStatus || 'pending'),
        registration_payment_method: String(rec.registrationPaymentMethod || ''),
        registration_fee: Number(rec.registrationFee || 0),
        reviewed_at: rec.reviewedAt ? String(rec.reviewedAt) : null,
        reviewed_by: rec.reviewedBy ? String(rec.reviewedBy) : null,
        created_at: String(rec.createdAt || nowIso),
        extra: pickExtra(rec, KNOWN_TABLE_KEYS.affiliates),
      };
    case 'wallet_accounts':
      return {
        id,
        balance: Number(rec.balance || 0),
        updated_at: String(rec.updatedAt || nowIso),
      };
    case 'wallet_transactions':
      return {
        id,
        user_id: String(rec.userId || ''),
        amount: Number(rec.amount || 0),
        type: String(rec.type || 'credit'),
        description: String(rec.description || ''),
        reference: String(rec.reference || ''),
        actor_id: String(rec.actorId || ''),
        created_at: String(rec.createdAt || nowIso),
        extra: pickExtra(rec, KNOWN_TABLE_KEYS.wallet_transactions),
      };
    case 'products':
      return {
        id,
        name: String(rec.name || ''),
        category: String(rec.category || 'Other'),
        price: Number(rec.price || 0),
        discount_price: Number(rec.discountPrice || 0),
        discount_percent: Number(rec.discountPercent || 0),
        discount_start_at: rec.discountStartAt ? String(rec.discountStartAt) : null,
        discount_end_at: rec.discountEndAt ? String(rec.discountEndAt) : null,
        description: String(rec.description || ''),
        stock: Math.floor(Number(rec.stock || 0)),
        tag: String(rec.tag || ''),
        affiliate_commission_percent: Number(rec.affiliateCommissionPercent || 0),
        marketplace_commission_percent:
          rec.marketplaceCommissionPercent !== undefined && rec.marketplaceCommissionPercent !== null
            ? Number(rec.marketplaceCommissionPercent)
            : null,
        options: Array.isArray(rec.options) ? rec.options : [],
        images: Array.isArray(rec.images) ? rec.images : [],
        videos: Array.isArray(rec.videos) ? rec.videos : [],
        vendor_id: String(rec.vendorId || ''),
        vendor_name: String(rec.vendorName || ''),
        status: String(rec.status || 'pending'),
        created_at: String(rec.createdAt || nowIso),
        updated_at: rec.updatedAt ? String(rec.updatedAt) : null,
        extra: pickExtra(rec, KNOWN_TABLE_KEYS.products),
      };
    case 'orders':
      return {
        id,
        order_number: String(rec.orderNumber || ''),
        customer_user_id: rec.customerUserId ? String(rec.customerUserId) : null,
        customer_name: String(rec.customerName || ''),
        phone: String(rec.phone || ''),
        email: String(rec.email || ''),
        address: String(rec.address || ''),
        payment_method: String(rec.paymentMethod || ''),
        payment_status: String(rec.paymentStatus || 'pending'),
        status: String(rec.status || 'New'),
        subtotal: rec.subtotal !== undefined && rec.subtotal !== null ? Number(rec.subtotal) : null,
        coupon_code: rec.couponCode !== undefined && rec.couponCode !== null ? String(rec.couponCode) : null,
        coupon_discount:
          rec.couponDiscount !== undefined && rec.couponDiscount !== null ? Number(rec.couponDiscount) : null,
        transfer_fee: rec.transferFee !== undefined && rec.transferFee !== null ? Number(rec.transferFee) : null,
        total: Number(rec.total || 0),
        payment_gateway_fee:
          rec.paymentGatewayFee !== undefined && rec.paymentGatewayFee !== null
            ? Number(rec.paymentGatewayFee)
            : null,
        affiliate_id: rec.affiliateId ? String(rec.affiliateId) : null,
        affiliate_referral_code: rec.affiliateReferralCode ? String(rec.affiliateReferralCode) : null,
        items: Array.isArray(rec.items) ? rec.items : [],
        tracking_number: rec.trackingNumber ? String(rec.trackingNumber) : null,
        courier: rec.courier ? String(rec.courier) : null,
        admin_note: rec.adminNote ? String(rec.adminNote) : null,
        paystack_reference: rec.paystackReference ? String(rec.paystackReference) : null,
        payment_reference: rec.paymentReference ? String(rec.paymentReference) : null,
        payment_completed_at: rec.paymentCompletedAt ? String(rec.paymentCompletedAt) : null,
        payment_notification_sent_at: rec.paymentNotificationSentAt
          ? String(rec.paymentNotificationSentAt)
          : null,
        refund_status: rec.refundStatus ? String(rec.refundStatus) : null,
        refunded_at: rec.refundedAt ? String(rec.refundedAt) : null,
        cancelled_at: rec.cancelledAt ? String(rec.cancelledAt) : null,
        cancelled_by: rec.cancelledBy ? String(rec.cancelledBy) : null,
        created_at: String(rec.createdAt || nowIso),
        updated_at: rec.updatedAt ? String(rec.updatedAt) : null,
        extra: pickExtra(rec, KNOWN_TABLE_KEYS.orders),
      };
    default:
      return {
        id: `${table}::${id}`,
        table_name: table,
        record_id: id,
        data: { ...rec, id },
        created_at: String(rec.createdAt || nowIso),
        updated_at: String(rec.updatedAt || nowIso),
      };
  }
}
