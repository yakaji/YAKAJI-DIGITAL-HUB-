export type CatalogBootstrapData<P = Record<string, unknown>, S = Record<string, unknown>> = {
  products: P[];
  shops: S[];
  publicSettings?: Record<string, unknown> | null;
  publicCrypto?: Record<string, unknown> | null;
  announcements?: Array<Record<string, unknown>>;
  paystackStatus?: Record<string, unknown> | null;
  updatedAt?: number;
};

export const CATALOG_CACHE_STORAGE_KEY = 'yakaji-catalog-cache-v1';
export const CATALOG_CACHE_MAX_AGE_MS = 1000 * 60 * 30;

function isApprovedProductCandidate(item: unknown): item is Record<string, unknown> {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return Boolean(rec.id) && Boolean(rec.name) && rec.status === 'approved';
}

function isValidShopCandidate(item: unknown): item is Record<string, unknown> {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return Boolean(rec.id) && Boolean(rec.shopName);
}

export function normalizeCatalogBootstrapPayload<P = Record<string, unknown>, S = Record<string, unknown>>(
  raw: unknown
): CatalogBootstrapData<P, S> {
  if (!raw || typeof raw !== 'object') {
    return { products: [], shops: [] };
  }
  const obj = raw as {
    products?: unknown;
    shops?: unknown;
    publicSettings?: unknown;
    publicCrypto?: unknown;
    announcements?: unknown;
    paystackStatus?: unknown;
    updatedAt?: unknown;
  };
  const products = Array.isArray(obj.products)
    ? (obj.products.filter(isApprovedProductCandidate) as unknown as P[])
    : [];
  const shops = Array.isArray(obj.shops)
    ? (obj.shops.filter(isValidShopCandidate) as unknown as S[])
    : [];
  const publicSettings =
    obj.publicSettings && typeof obj.publicSettings === 'object' && !Array.isArray(obj.publicSettings)
      ? (obj.publicSettings as Record<string, unknown>)
      : undefined;
  const publicCrypto =
    obj.publicCrypto && typeof obj.publicCrypto === 'object' && !Array.isArray(obj.publicCrypto)
      ? (obj.publicCrypto as Record<string, unknown>)
      : undefined;
  const announcements = Array.isArray(obj.announcements)
    ? (obj.announcements.filter((a) => Boolean(a && typeof a === 'object')) as Array<Record<string, unknown>>)
    : undefined;
  const paystackStatus =
    obj.paystackStatus && typeof obj.paystackStatus === 'object' && !Array.isArray(obj.paystackStatus)
      ? (obj.paystackStatus as Record<string, unknown>)
      : undefined;
  const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : undefined;
  return {
    products,
    shops,
    ...(publicSettings ? { publicSettings } : {}),
    ...(publicCrypto ? { publicCrypto } : {}),
    ...(announcements ? { announcements } : {}),
    ...(paystackStatus ? { paystackStatus } : {}),
    ...(updatedAt !== undefined ? { updatedAt } : {}),
  };
}

export function serializeCatalogBootstrapScript(payload: CatalogBootstrapData): string {
  const normalized = normalizeCatalogBootstrapPayload({
    products: payload.products,
    shops: payload.shops,
    publicSettings: payload.publicSettings,
    publicCrypto: payload.publicCrypto,
    announcements: payload.announcements,
    paystackStatus: payload.paystackStatus,
    updatedAt: payload.updatedAt || Date.now(),
  });
  const safeJson = JSON.stringify(normalized)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return `<script>window.__YAKAJI_INITIAL_CATALOG__=${safeJson};</script>`;
}

export function injectCatalogBootstrapIntoHtml(html: string, payload: CatalogBootstrapData | null | undefined): string {
  if (!html || !payload) return html;
  const scriptTag = serializeCatalogBootstrapScript(payload);
  if (html.includes('</head>')) {
    return html.replace('</head>', `    ${scriptTag}\n  </head>`);
  }
  if (html.includes('<div id="root"></div>')) {
    return html.replace('<div id="root"></div>', `${scriptTag}\n    <div id="root"></div>`);
  }
  return `${scriptTag}\n${html}`;
}

export function readCachedCatalog<P = Record<string, unknown>, S = Record<string, unknown>>(
  storage?: Pick<Storage, 'getItem'> | null,
  now = Date.now()
): CatalogBootstrapData<P, S> {
  if (!storage) return { products: [], shops: [] };
  try {
    const raw = storage.getItem(CATALOG_CACHE_STORAGE_KEY);
    if (!raw) return { products: [], shops: [] };
    const parsed = JSON.parse(raw) as unknown;
    const normalized = normalizeCatalogBootstrapPayload<P, S>(parsed);
    if (
      typeof normalized.updatedAt === 'number' &&
      now - normalized.updatedAt > CATALOG_CACHE_MAX_AGE_MS
    ) {
      return { products: [], shops: [] };
    }
    return normalized;
  } catch {
    return { products: [], shops: [] };
  }
}

export function writeCachedCatalog<P = Record<string, unknown>, S = Record<string, unknown>>(
  payload: CatalogBootstrapData<P, S>,
  storage?: Pick<Storage, 'setItem'> | null,
  now = Date.now()
): void {
  if (!storage) return;
  try {
    const normalized = normalizeCatalogBootstrapPayload<P, S>({
      products: payload.products,
      shops: payload.shops,
      publicSettings: payload.publicSettings,
      publicCrypto: payload.publicCrypto,
      announcements: payload.announcements,
      paystackStatus: payload.paystackStatus,
      updatedAt: now,
    });
    storage.setItem(CATALOG_CACHE_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveInitialCatalogState<P = Record<string, unknown>, S = Record<string, unknown>>(input: {
  windowBootstrap?: unknown;
  cachedCatalog?: CatalogBootstrapData<P, S>;
}): CatalogBootstrapData<P, S> & { hasPreloadedProducts: boolean } {
  const fromWindow = normalizeCatalogBootstrapPayload<P, S>(input.windowBootstrap);
  const fromCache = normalizeCatalogBootstrapPayload<P, S>(input.cachedCatalog);

  const products = fromWindow.products.length > 0 ? fromWindow.products : fromCache.products;
  const shops = fromWindow.shops.length > 0 ? fromWindow.shops : fromCache.shops;
  const publicSettings = fromWindow.publicSettings ?? fromCache.publicSettings;
  const publicCrypto = fromWindow.publicCrypto ?? fromCache.publicCrypto;
  const announcements = fromWindow.announcements ?? fromCache.announcements;
  const paystackStatus = fromWindow.paystackStatus ?? fromCache.paystackStatus;

  return {
    products,
    shops,
    ...(publicSettings ? { publicSettings } : {}),
    ...(publicCrypto ? { publicCrypto } : {}),
    ...(announcements ? { announcements } : {}),
    ...(paystackStatus ? { paystackStatus } : {}),
    hasPreloadedProducts: products.length > 0,
  };
}
