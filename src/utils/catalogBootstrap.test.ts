import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CATALOG_CACHE_MAX_AGE_MS,
  CATALOG_CACHE_STORAGE_KEY,
  injectCatalogBootstrapIntoHtml,
  readCachedCatalog,
  resolveInitialCatalogState,
  serializeCatalogBootstrapScript,
  writeCachedCatalog,
} from './catalogBootstrap';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => {
      store.set(key, val);
    },
  };
}

test('serializeCatalogBootstrapScript escapes HTML script breakouts safely', () => {
  const script = serializeCatalogBootstrapScript({
    products: [
      { id: 'p1', name: 'Widget </script><script>alert(1)</script>', status: 'approved' },
      { id: 'p2', name: 'Draft Product', status: 'pending' },
    ],
    shops: [{ id: 'v1', shopName: 'Yakaji Studio' }],
    updatedAt: 1700000000000,
  });

  assert.equal(script.includes('</script><script>alert'), false);
  assert.match(script, /\\u003c\/script\\u003e/);
  assert.match(script, /"id":"p1"/);
  assert.equal(script.includes('"id":"p2"'), false);
});

test('injectCatalogBootstrapIntoHtml injects before </head> when present', () => {
  const html = '<!doctype html><html><head><title>App</title></head><body><div id="root"></div></body></html>';
  const out = injectCatalogBootstrapIntoHtml(html, {
    products: [{ id: 'p1', name: 'Course Pack', status: 'approved' }],
    shops: [],
    updatedAt: 1700000000000,
  });

  assert.match(out, /window\.__YAKAJI_INITIAL_CATALOG__/);
  assert.ok(out.indexOf('window.__YAKAJI_INITIAL_CATALOG__') < out.indexOf('</head>'));
});

test('writeCachedCatalog and readCachedCatalog round-trip fresh cache and expire stale entries', () => {
  const storage = createMemoryStorage();
  const baseTime = 1700000000000;

  writeCachedCatalog(
    {
      products: [
        { id: 'p1', name: 'UI Kit', status: 'approved' },
        { id: 'p2', name: 'Rejected Item', status: 'rejected' },
      ],
      shops: [{ id: 's1', shopName: 'Creator Studio' }],
    },
    storage,
    baseTime
  );

  assert.ok(storage.getItem(CATALOG_CACHE_STORAGE_KEY));

  const fresh = readCachedCatalog(storage, baseTime + 5000);
  assert.equal(fresh.products.length, 1);
  assert.equal((fresh.products[0] as { id: string }).id, 'p1');
  assert.equal(fresh.shops.length, 1);

  const expired = readCachedCatalog(storage, baseTime + CATALOG_CACHE_MAX_AGE_MS + 1000);
  assert.equal(expired.products.length, 0);
  assert.equal(expired.shops.length, 0);
});

test('resolveInitialCatalogState prioritizes server-injected window bootstrap over cached fallback', () => {
  const state = resolveInitialCatalogState({
    windowBootstrap: {
      products: [{ id: 'live-1', name: 'Live Item', status: 'approved' }],
      shops: [{ id: 'shop-live', shopName: 'Live Shop' }],
    },
    cachedCatalog: {
      products: [{ id: 'cached-1', name: 'Cached Item', status: 'approved' }],
      shops: [{ id: 'shop-cached', shopName: 'Cached Shop' }],
    },
  });

  assert.equal(state.hasPreloadedProducts, true);
  assert.equal((state.products[0] as { id: string }).id, 'live-1');
  assert.equal((state.shops[0] as { id: string }).id, 'shop-live');

  const fallback = resolveInitialCatalogState({
    windowBootstrap: undefined,
    cachedCatalog: {
      products: [{ id: 'cached-1', name: 'Cached Item', status: 'approved' }],
      shops: [],
      publicSettings: { commissionPercent: 8 },
      paystackStatus: { paystackConfigured: true, paystackValid: true, mode: 'live' },
    },
  });
  assert.equal(fallback.hasPreloadedProducts, true);
  assert.equal((fallback.products[0] as { id: string }).id, 'cached-1');
  assert.equal((fallback.paystackStatus as { paystackValid?: boolean }).paystackValid, true);
});
