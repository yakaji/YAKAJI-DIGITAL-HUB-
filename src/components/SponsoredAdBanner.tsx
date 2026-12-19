import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Package,
  Pause,
  Play,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { type BoostedProductLike } from '../utils/productBoost';
import { getProductDiscountBadgeText } from '../utils/storefrontSections';
import { VerifiedShopBadge } from './VerifiedShopBadge';

export interface SponsoredBannerProductLike extends BoostedProductLike {
  id: string;
  name: string;
  category: string;
  price: number;
  standardPrice?: number;
  discountPercent?: number;
  discountActive?: boolean;
  description?: string;
  images?: string[];
  vendorId: string;
  vendorName?: string;
  vendorVerified?: boolean;
  vendorVerificationTier?: string;
  averageRating?: number;
  reviewCount?: number;
  stock: number;
  socialMediaDetails?: { screenshots?: string[] };
}

export interface SponsoredAdBannerProps<T extends SponsoredBannerProductLike> {
  products: ReadonlyArray<T>;
  variant?: 'spotlight' | 'inline';
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  cycleTick?: number;
  excludeProductId?: string | null;
  intervalMs?: number;
  money: (value: number) => string;
  usdtText: (value: number) => string;
  isAddedMap?: Record<string, boolean>;
  resolveShopVerification?: (product: T) => { verified: boolean; tierId?: string };
  onOpenProduct: (product: T) => void;
  onAddToCart: (product: T) => void;
  onOpenShop?: (vendorId: string) => void;
  onExploreMarketplace?: () => void;
  onPromoteClick?: () => void;
  onVisibleProductChange?: (product: T) => void;
}

export function SponsoredAdBanner<T extends SponsoredBannerProductLike>({
  products,
  variant = 'spotlight',
  eyebrow = 'SPONSORED PRODUCT ADVERT',
  title = 'Sponsored Products',
  subtitle = 'Live circulating vendor adverts active across Yakaji Digital Hub.',
  cycleTick = 0,
  excludeProductId = null,
  intervalMs = 5000,
  money,
  usdtText,
  isAddedMap = {},
  resolveShopVerification,
  onOpenProduct,
  onAddToCart,
  onOpenShop,
  onExploreMarketplace,
  onPromoteClick,
  onVisibleProductChange,
}: SponsoredAdBannerProps<T>) {
  const pool = useMemo(
    () => products.filter((p) => !excludeProductId || p.id !== excludeProductId),
    [products, excludeProductId]
  );

  const [manualOffset, setManualOffset] = useState<number | null>(null);
  const [imageIdx, setImageIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHoveredOrFocused, setIsHoveredOrFocused] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [stepCount, setStepCount] = useState(0);

  const lastReportedIdRef = useRef<string>('');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => setIsDocumentHidden(document.hidden);
    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const totalCount = pool.length;
  const activeIndex =
    totalCount > 0
      ? (((manualOffset !== null ? manualOffset : cycleTick) % totalCount) + totalCount) % totalCount
      : 0;
  const activeProduct = totalCount > 0 ? pool[activeIndex] : null;

  const autoRunning =
    totalCount > 1 && !isPaused && !isHoveredOrFocused && !isDocumentHidden && !reducedMotion;

  const stepBy = useCallback(
    (delta: number) => {
      if (totalCount <= 1) return;
      setManualOffset((prev) => {
        const base = prev !== null ? prev : cycleTick;
        return ((base + delta) % totalCount + totalCount) % totalCount;
      });
      setImageIdx(0);
      setStepCount((s) => s + 1);
    },
    [cycleTick, totalCount]
  );

  useEffect(() => {
    if (!autoRunning) return;
    const id = window.setInterval(() => {
      stepBy(1);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [autoRunning, intervalMs, stepBy]);

  // Also gently cycle gallery angles on spotlight ads when a single product has multiple photos
  const productImages = useMemo(() => {
    if (!activeProduct) return [];
    const list = [
      ...(activeProduct.images || []),
      ...(activeProduct.socialMediaDetails?.screenshots || []),
    ].filter(Boolean);
    return Array.from(new Set(list));
  }, [activeProduct]);

  useEffect(() => {
    setImageIdx(0);
  }, [activeProduct?.id]);

  useEffect(() => {
    if (variant !== 'spotlight' || productImages.length <= 1 || isHoveredOrFocused || reducedMotion || isDocumentHidden) {
      return;
    }
    const id = window.setInterval(() => {
      setImageIdx((prev) => (prev + 1) % productImages.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [variant, productImages.length, isHoveredOrFocused, reducedMotion, isDocumentHidden]);

  useEffect(() => {
    if (!activeProduct || !onVisibleProductChange) return;
    if (lastReportedIdRef.current === activeProduct.id) return;
    lastReportedIdRef.current = activeProduct.id;
    onVisibleProductChange(activeProduct);
  }, [activeProduct, onVisibleProductChange]);

  if (!activeProduct) return null;

  const discountBadge = getProductDiscountBadgeText(activeProduct);
  const rating = Number(activeProduct.averageRating || 0);
  const reviewsTotal = Number(activeProduct.reviewCount || 0);
  const isAdded = Boolean(isAddedMap[activeProduct.id]);
  const primaryImage = productImages[imageIdx] || productImages[0] || '';
  const verification = resolveShopVerification
    ? resolveShopVerification(activeProduct)
    : { verified: Boolean(activeProduct.vendorVerified), tierId: activeProduct.vendorVerificationTier };
  const progressStyle = { '--boost-cycle-ms': `${intervalMs}ms` } as CSSProperties;

  if (variant === 'inline') {
    return (
      <aside
        className="sponsored-inline-ad"
        aria-label={`Sponsored advert for ${activeProduct.name}`}
        onMouseEnter={() => setIsHoveredOrFocused(true)}
        onMouseLeave={() => setIsHoveredOrFocused(false)}
        onFocusCapture={() => setIsHoveredOrFocused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsHoveredOrFocused(false);
          }
        }}
      >
        <div
          key={`${activeProduct.id}-${stepCount}`}
          className={'sponsored-inline-ad-card' + (stepCount > 0 ? ' is-animating' : '')}
          onClick={() => onOpenProduct(activeProduct)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onOpenProduct(activeProduct);
          }}
        >
          <div className="sponsored-inline-thumb">
            {primaryImage ? (
              <img src={primaryImage} alt={activeProduct.name} loading="lazy" referrerPolicy="no-referrer" />
            ) : (
              <div className="media-placeholder">
                <Package size={22} />
              </div>
            )}
            {discountBadge && <span className="sponsored-inline-discount">{discountBadge}</span>}
          </div>

          <div className="sponsored-inline-copy">
            <div className="sponsored-inline-kicker-row">
              <span className="product-sponsored-chip">
                <Megaphone size={11} /> Sponsored
              </span>
              <span className="sponsored-inline-cat">{activeProduct.category}</span>
              <span className="shop-inline-verified">
                <span>{activeProduct.vendorName || 'Yakaji Hub'}</span>
                <VerifiedShopBadge verified={verification.verified} tierId={verification.tierId} size="xs" />
              </span>
            </div>
            <h4>{activeProduct.name}</h4>
            <div className="sponsored-inline-price-row tabular-nums">
              <strong>{money(activeProduct.price)}</strong>
              {activeProduct.discountActive && activeProduct.standardPrice && activeProduct.standardPrice > activeProduct.price && (
                <del>{money(activeProduct.standardPrice)}</del>
              )}
              <small>≈ {usdtText(activeProduct.price)}</small>
            </div>
          </div>

          <div className="sponsored-inline-actions" onClick={(e) => e.stopPropagation()}>
            {totalCount > 1 && (
              <div className="sponsored-inline-pager" role="group" aria-label="Cycle sponsored advert">
                <button
                  type="button"
                  className="sponsored-nav-btn is-sm"
                  aria-label="Previous sponsored advert"
                  onClick={() => stepBy(-1)}
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="tabular-nums">{activeIndex + 1}/{totalCount}</span>
                <button
                  type="button"
                  className="sponsored-nav-btn is-sm"
                  aria-label="Next sponsored advert"
                  onClick={() => stepBy(1)}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
            <button
              type="button"
              className={isAdded ? 'product-add-btn is-added sponsored-inline-cta' : 'product-add-btn sponsored-inline-cta'}
              disabled={activeProduct.stock < 1}
              onClick={() => onAddToCart(activeProduct)}
            >
              {isAdded ? <><Check size={14} /> Added</> : <><ShoppingBag size={14} /> {activeProduct.stock < 1 ? 'Sold out' : 'Add to Cart'}</>}
            </button>
            <button
              type="button"
              className="secondary-btn sponsored-inline-view"
              onClick={() => onOpenProduct(activeProduct)}
            >
              View Ad <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <section
      className="market-section sponsored-showcase-section sponsored-spotlight-section"
      aria-label={title}
      onMouseEnter={() => setIsHoveredOrFocused(true)}
      onMouseLeave={() => setIsHoveredOrFocused(false)}
      onFocusCapture={() => setIsHoveredOrFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsHoveredOrFocused(false);
        }
      }}
    >
      <div className="section-head sponsored-showcase-head">
        <div>
          <span className="eyebrow sponsored-eyebrow-flex">
            <Megaphone size={12} /> {eyebrow}
          </span>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="sponsored-showcase-toolbar">
          {totalCount > 1 && (
            <div className="sponsored-carousel-controls" role="group" aria-label="Sponsored advert controls">
              <span className="sponsored-carousel-counter tabular-nums">
                {activeIndex + 1} / {totalCount}
              </span>
              <button
                type="button"
                className="sponsored-nav-btn"
                aria-label={isPaused ? 'Resume sponsored advert cycling' : 'Pause sponsored advert cycling'}
                onClick={() => setIsPaused((p) => !p)}
              >
                {isPaused ? <Play size={14} /> : <Pause size={14} />}
              </button>
              <button
                type="button"
                className="sponsored-nav-btn"
                aria-label="Previous sponsored advert"
                onClick={() => stepBy(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="sponsored-nav-btn"
                aria-label="Next sponsored advert"
                onClick={() => stepBy(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          {onPromoteClick && (
            <button type="button" className="sponsored-promote-link" onClick={onPromoteClick}>
              Boost your listing
            </button>
          )}
          {onExploreMarketplace && (
            <button type="button" className="view-all-link" onClick={onExploreMarketplace}>
              Explore Marketplace <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {totalCount > 1 && (
        <div className="sponsored-cycle-progress" aria-hidden="true">
          <div
            key={`${stepCount}-${autoRunning ? 'run' : 'pause'}`}
            className={autoRunning ? 'sponsored-cycle-progress-bar is-running' : 'sponsored-cycle-progress-bar'}
            style={progressStyle}
          />
        </div>
      )}

      <article
        key={`${activeProduct.id}-${stepCount}`}
        className={'sponsored-spotlight-card' + (stepCount > 0 ? ' is-animating' : '')}
        onClick={() => onOpenProduct(activeProduct)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onOpenProduct(activeProduct);
        }}
      >
        <div className="sponsored-spotlight-media">
          {primaryImage ? (
            <img src={primaryImage} alt={activeProduct.name} decoding="async" referrerPolicy="no-referrer" />
          ) : (
            <div className="media-placeholder">
              <Package size={42} />
              <span>{activeProduct.category}</span>
            </div>
          )}
          {discountBadge && <span className="product-tag is-discount">{discountBadge}</span>}
          <span className="sponsored-media-ad-tag">
            <Megaphone size={11} /> Sponsored
          </span>
        </div>

        <div className="sponsored-spotlight-body">
          <div className="sponsored-spotlight-meta">
            <span className="product-sponsored-chip">
              <Megaphone size={11} /> Sponsored Ad
            </span>
            <span className="product-meta-cat">{activeProduct.category}</span>
            {onOpenShop ? (
              <button
                type="button"
                className="product-shop-link"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenShop(activeProduct.vendorId);
                }}
              >
                <span>{activeProduct.vendorName || 'Yakaji Digital Hub'}</span>
                <VerifiedShopBadge verified={verification.verified} tierId={verification.tierId} size="xs" />
              </button>
            ) : (
              <span className="shop-inline-verified">
                <span>{activeProduct.vendorName || 'Yakaji Digital Hub'}</span>
                <VerifiedShopBadge verified={verification.verified} tierId={verification.tierId} size="xs" />
              </span>
            )}
          </div>

          <h3>{activeProduct.name}</h3>
          {activeProduct.description && (
            <p className="sponsored-spotlight-desc">{activeProduct.description}</p>
          )}

          {rating > 0 && (
            <div className="product-rating-line">
              <Star size={14} fill="currentColor" />
              <strong>{rating.toFixed(1)}</strong>
              <span>({reviewsTotal} review{reviewsTotal === 1 ? '' : 's'})</span>
            </div>
          )}

          <div className="sponsored-spotlight-foot">
            <div className="sponsored-spotlight-pricing tabular-nums">
              {activeProduct.discountActive ? (
                <div className="sale-prices">
                  <div className="sale-prices-top">
                    <strong>{money(activeProduct.price)}</strong>
                    {activeProduct.standardPrice && activeProduct.standardPrice > activeProduct.price && (
                      <del>{money(activeProduct.standardPrice)}</del>
                    )}
                  </div>
                  <small className="price-usdt-line">≈ {usdtText(activeProduct.price)}</small>
                </div>
              ) : (
                <div className="product-price-stack">
                  <b>{money(activeProduct.price)}</b>
                  <small className="price-usdt-line">≈ {usdtText(activeProduct.price)}</small>
                </div>
              )}
            </div>

            <div className="sponsored-spotlight-actions" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={isAdded ? 'product-add-btn is-added' : 'product-add-btn'}
                disabled={activeProduct.stock < 1}
                onClick={() => onAddToCart(activeProduct)}
              >
                {isAdded ? <><Check size={15} /> Added</> : <><ShoppingBag size={15} /> {activeProduct.stock < 1 ? 'Sold out' : 'Add to Cart'}</>}
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => onOpenProduct(activeProduct)}
              >
                Shop This Ad <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </article>
    </section>
  );
}
