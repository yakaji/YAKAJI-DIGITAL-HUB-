import { type CSSProperties, type PointerEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { buildCirculatingPromotedWindow, type BoostedProductLike } from '../utils/productBoost';

export interface PromotedShowcaseCarouselProps<T extends BoostedProductLike> {
  products: ReadonlyArray<T>;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
  renderCard: (product: T, index: number) => ReactNode;
  onVisibleProductsChange?: (visible: T[]) => void;
  intervalMs?: number;
  compact?: boolean;
  ariaLabel?: string;
}

function resolveGridSlotCount(viewportWidth: number): number {
  if (viewportWidth <= 350) return 1;
  if (viewportWidth <= 767) return 2;
  if (viewportWidth <= 1023) return 3;
  if (viewportWidth <= 1240) return 4;
  return 5;
}

export function PromotedShowcaseCarousel<T extends BoostedProductLike>({
  products,
  eyebrow = 'SPONSORED MARKETPLACE PICKS',
  title,
  subtitle,
  ctaLabel,
  onCtaClick,
  renderCard,
  onVisibleProductsChange,
  intervalMs = 4500,
  compact = false,
  ariaLabel,
}: PromotedShowcaseCarouselProps<T>) {
  const [slotCount, setSlotCount] = useState<number>(() =>
    typeof window !== 'undefined' ? resolveGridSlotCount(window.innerWidth) : 5
  );
  const [offset, setOffset] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [cycleNonce, setCycleNonce] = useState(0);
  const [isHoveredOrFocused, setIsHoveredOrFocused] = useState(false);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const swipeStartXRef = useRef<number | null>(null);
  const lastReportedIdsRef = useRef<string>('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const next = resolveGridSlotCount(window.innerWidth);
      setSlotCount((prev) => (prev === next ? prev : next));
    };
    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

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

  const totalCount = products.length;
  const canCirculate = totalCount > 1;
  const safeOffset = totalCount > 0 ? ((offset % totalCount) + totalCount) % totalCount : 0;

  useEffect(() => {
    if (offset >= totalCount && totalCount > 0) {
      setOffset(0);
    }
  }, [offset, totalCount]);

  const stepBy = useCallback(
    (delta: number) => {
      if (totalCount <= 1) return;
      setDirection(delta >= 0 ? 'next' : 'prev');
      setOffset((prev) => ((prev + delta) % totalCount + totalCount) % totalCount);
      setCycleNonce((n) => n + 1);
    },
    [totalCount]
  );

  const jumpTo = useCallback(
    (targetIndex: number) => {
      if (totalCount <= 1) return;
      setDirection(targetIndex >= safeOffset ? 'next' : 'prev');
      setOffset(((targetIndex % totalCount) + totalCount) % totalCount);
      setCycleNonce((n) => n + 1);
    },
    [safeOffset, totalCount]
  );

  const autoRunning =
    canCirculate && !isHoveredOrFocused && !isManuallyPaused && !isDocumentHidden && !reducedMotion;

  useEffect(() => {
    if (!autoRunning) return;
    const timer = window.setInterval(() => {
      stepBy(1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoRunning, intervalMs, stepBy]);

  const visibleProducts = useMemo(
    () => buildCirculatingPromotedWindow(products, safeOffset, slotCount),
    [products, safeOffset, slotCount]
  );

  useEffect(() => {
    if (!onVisibleProductsChange || !visibleProducts.length) return;
    const signature = visibleProducts.map((p) => p.id).join('|');
    if (signature === lastReportedIdsRef.current) return;
    lastReportedIdsRef.current = signature;
    onVisibleProductsChange(visibleProducts);
  }, [onVisibleProductsChange, visibleProducts]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipeStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const startX = swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (startX === null || !canCirculate) return;
    const deltaX = e.clientX - startX;
    if (Math.abs(deltaX) < 36) return;
    stepBy(deltaX < 0 ? 1 : -1);
  };

  if (!totalCount) return null;

  const progressStyle = { '--boost-cycle-ms': `${intervalMs}ms` } as CSSProperties;

  return (
    <section
      className={'market-section sponsored-showcase-section' + (compact ? ' is-compact' : '')}
      aria-label={ariaLabel || title}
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
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="sponsored-showcase-toolbar">
          {canCirculate && (
            <div className="sponsored-carousel-controls" role="group" aria-label="Promoted products circulation controls">
              <span className="sponsored-carousel-counter tabular-nums" aria-live="off">
                {safeOffset + 1} / {totalCount}
              </span>
              <button
                type="button"
                className="sponsored-nav-btn"
                aria-label={isManuallyPaused ? 'Resume automatic product circulation' : 'Pause automatic product circulation'}
                onClick={() => setIsManuallyPaused((p) => !p)}
              >
                {isManuallyPaused ? <Play size={14} /> : <Pause size={14} />}
              </button>
              <button
                type="button"
                className="sponsored-nav-btn"
                aria-label="Previous promoted products"
                onClick={() => stepBy(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="sponsored-nav-btn"
                aria-label="Next promoted products"
                onClick={() => stepBy(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
          {ctaLabel && onCtaClick && (
            <button type="button" className="view-all-link" onClick={onCtaClick}>
              {ctaLabel} <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {canCirculate && (
        <div className="sponsored-cycle-progress" aria-hidden="true">
          <div
            key={`${cycleNonce}-${autoRunning ? 'run' : 'pause'}`}
            className={autoRunning ? 'sponsored-cycle-progress-bar is-running' : 'sponsored-cycle-progress-bar'}
            style={progressStyle}
          />
        </div>
      )}

      <div
        key={cycleNonce > 0 ? `cycle-${cycleNonce}` : 'initial'}
        className={
          'product-grid promoted-carousel-grid' +
          (cycleNonce > 0 ? (direction === 'prev' ? ' is-cycling-prev' : ' is-cycling-next') : '')
        }
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          swipeStartXRef.current = null;
        }}
      >
        {visibleProducts.map((product, index) => renderCard(product, index))}
      </div>

      {canCirculate && totalCount <= 12 && (
        <div className="sponsored-carousel-bars" role="tablist" aria-label="Jump to promoted product slot">
          {products.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={safeOffset === idx}
              aria-label={`Show promoted showcase starting at ${idx + 1} of ${totalCount}`}
              className={safeOffset === idx ? 'sponsored-carousel-bar is-active' : 'sponsored-carousel-bar'}
              onClick={() => jumpTo(idx)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
