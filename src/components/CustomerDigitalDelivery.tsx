import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileArchive,
  FileText,
  Film,
  Headphones,
  Mail,
  Play,
  Send,
  X,
} from 'lucide-react';
import { api } from '../lib/appdeploy-client';
import {
  formatDigitalFileSize,
  getDigitalKindLabel,
  type DigitalAssetKind,
  type OrderDigitalAssetLink,
  type OrderDigitalProductBundle,
} from '../utils/digitalDelivery';

function renderAssetIcon(kind: DigitalAssetKind) {
  switch (kind) {
    case 'video':
      return <Film size={16} aria-hidden="true" />;
    case 'audio':
      return <Headphones size={16} aria-hidden="true" />;
    case 'ebook':
      return <BookOpen size={16} aria-hidden="true" />;
    case 'archive':
      return <FileArchive size={16} aria-hidden="true" />;
    default:
      return <FileText size={16} aria-hidden="true" />;
  }
}

export function DigitalAssetPreviewModal({
  asset,
  productName,
  onClose,
}: {
  asset: OrderDigitalAssetLink | null;
  productName?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!asset || !asset.previewUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [asset, onClose]);

  if (!asset || !asset.previewUrl) return null;

  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="checkout digital-preview-modal"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Preview ${asset.title}`}
      >
        <div className="checkout-head">
          <div>
            <span className="eyebrow">{productName || 'DIGITAL DELIVERY PREVIEW'}</span>
            <h2>{asset.title}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Close file preview" onClick={onClose}>
            <X />
          </button>
        </div>

        <div className="digital-preview-meta">
          <span>{getDigitalKindLabel(asset.kind)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatDigitalFileSize(asset.sizeBytes)}</span>
          {asset.durationOrPages && (
            <>
              <span aria-hidden="true">·</span>
              <span>{asset.durationOrPages}</span>
            </>
          )}
        </div>

        <div className="digital-preview-stage">
          {asset.kind === 'video' && (
            <video src={asset.previewUrl} controls autoPlay playsInline preload="metadata" className="digital-preview-video" />
          )}
          {asset.kind === 'audio' && (
            <div className="digital-preview-audio-wrap">
              <Headphones size={34} />
              <b>{asset.title}</b>
              <small>{asset.fileName}</small>
              <audio src={asset.previewUrl} controls autoPlay preload="metadata" className="digital-preview-audio" />
            </div>
          )}
          {(asset.kind === 'ebook' || asset.kind === 'document') && (
            <iframe
              src={asset.previewUrl}
              title={asset.title}
              className="digital-preview-pdf"
            />
          )}
        </div>

        <div className="digital-preview-footer">
          <a
            href={asset.downloadUrl}
            download={asset.fileName}
            className="primary-btn"
          >
            <Download size={16} /> Download file ({asset.fileName})
          </a>
          <a
            href={asset.previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="secondary-btn"
          >
            <ExternalLink size={15} /> Open in new tab
          </a>
        </div>
      </section>
    </div>
  );
}

export function CustomerDigitalDownloadsBlock({
  orderId,
  orderNumber,
  defaultEmail,
  digitalDownloads,
  digitalAccessToken,
  autoEmailSent,
  autoEmailedTo,
  autoAttachedCount,
  autoEmailError,
  emailServiceConfigured,
  onEmailSent,
  onToast,
  compact = false,
}: {
  orderId?: string;
  orderNumber: string;
  defaultEmail?: string;
  digitalDownloads: OrderDigitalProductBundle[];
  digitalAccessToken?: string;
  autoEmailSent?: boolean;
  autoEmailedTo?: string;
  autoAttachedCount?: number;
  autoEmailError?: string;
  emailServiceConfigured?: boolean;
  onEmailSent?: (info: { recipient: string; attachedCount: number; sentAt: string }) => void;
  onToast?: (message: string) => void;
  compact?: boolean;
}) {
  const [previewTarget, setPreviewTarget] = useState<{ asset: OrderDigitalAssetLink; productName: string } | null>(null);
  const [sendingCopy, setSendingCopy] = useState(false);
  const [sendError, setSendError] = useState('');
  const [manualSentInfo, setManualSentInfo] = useState<{ recipient: string; attachedCount: number } | null>(null);

  if (!Array.isArray(digitalDownloads) || digitalDownloads.length === 0) return null;

  const lockedOrderEmail = String(autoEmailedTo || defaultEmail || '').trim();
  const isEmailConfirmedSent = Boolean(autoEmailSent || manualSentInfo);
  const confirmedRecipient = manualSentInfo?.recipient || lockedOrderEmail;
  const confirmedAttachedCount =
    manualSentInfo !== null ? manualSentInfo.attachedCount : autoAttachedCount;
  const notConfigured =
    emailServiceConfigured === false ||
    String(autoEmailError || '').toLowerCase().includes('not configured');

  async function handleManualSendCopy() {
    if (!orderId || !lockedOrderEmail || sendingCopy) return;
    setSendingCopy(true);
    setSendError('');
    try {
      const r = await api.post(
        `/api/customer/orders/${encodeURIComponent(orderId)}/send-digital-copy`,
        digitalAccessToken ? { token: digitalAccessToken } : {}
      );
      if (r.data?.sent) {
        const recipient = String(r.data.recipient || lockedOrderEmail);
        const attachedCount = Number(r.data.attachedCount || 0);
        const sentAt = String(r.data.sentAt || new Date().toISOString());
        setManualSentInfo({ recipient, attachedCount });
        onEmailSent?.({ recipient, attachedCount, sentAt });
        onToast?.(
          String(
            r.data.message ||
              `Exact digital product sent to your order email ${recipient}.`
          )
        );
      } else {
        const fallbackMsg = String(
          r.data?.message ||
            'Could not send your email copy right now. Your direct downloads above remain active.'
        );
        setSendError(fallbackMsg);
        onToast?.(fallbackMsg);
      }
    } catch (err: unknown) {
      const maybeResp = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
      const msg =
        maybeResp?.error ||
        maybeResp?.message ||
        (err instanceof Error ? err.message : '') ||
        'Could not send your email copy right now. Your direct downloads above remain active.';
      setSendError(msg);
    } finally {
      setSendingCopy(false);
    }
  }

  return (
    <div className={`digital-downloads-block${compact ? ' is-compact' : ''}`}>
      <div className="digital-downloads-head">
        <div>
          <span className="digital-eyebrow">INSTANT DIGITAL ACCESS · {orderNumber}</span>
          <h3>Your eBooks, Course Lessons &amp; Files</h3>
        </div>
        <span className="digital-unlocked-note">
          <CheckCircle2 size={15} /> Unlocked
        </span>
      </div>

      {lockedOrderEmail && (
        isEmailConfirmedSent ? (
          <div className="digital-inline-notice success" role="status">
            <CheckCircle2 size={15} aria-hidden="true" />{' '}
            <span>
              Exact digital product sent to your order email <b>{confirmedRecipient}</b>
              {typeof confirmedAttachedCount === 'number' && confirmedAttachedCount > 0
                ? ` (${confirmedAttachedCount} file${confirmedAttachedCount === 1 ? '' : 's'} attached + backup download links).`
                : ' (with instant download links).'}
            </span>
          </div>
        ) : (
          <div className="digital-manual-fallback" role="status">
            <div className="digital-manual-fallback-copy">
              <Mail size={16} aria-hidden="true" />
              <div>
                <b>
                  {notConfigured
                    ? 'Automatic email is unavailable — direct access ready'
                    : 'Automatic email not confirmed yet — send copy manually'}
                </b>
                <small>
                  {notConfigured
                    ? 'Marketplace email sending is not configured yet. Once enabled, click below to email your attached file(s) to your order email.'
                    : autoEmailError
                      ? `${autoEmailError} Click below to resend your attached copy to your locked order email.`
                      : 'We try to send your exact attached file(s) automatically after payment. If it did not arrive, use the manual button below.'}
                </small>
              </div>
            </div>

            {orderId && (
              <div className="digital-manual-fallback-row">
                <span className="digital-manual-fallback-email" title="Locked to your order email">
                  {lockedOrderEmail}
                </span>
                <button
                  type="button"
                  className="secondary-btn digital-action-btn"
                  onClick={handleManualSendCopy}
                  disabled={sendingCopy}
                >
                  <Send size={14} aria-hidden="true" />{' '}
                  {sendingCopy ? 'Sending...' : 'Send copy to email'}
                </button>
              </div>
            )}

            {sendError && (
              <div className="digital-inline-notice error" role="alert">
                <span>{sendError}</span>
              </div>
            )}
          </div>
        )
      )}

      <div className="digital-bundle-list">
        {digitalDownloads.map((bundle) => (
          <div className="digital-bundle-card" key={bundle.productId}>
            <div className="digital-bundle-title-row">
              <b>{bundle.productName}</b>
              <span className="tabular-nums">
                {bundle.digitalProductType === 'course'
                  ? 'Course'
                  : bundle.digitalProductType === 'ebook'
                    ? 'eBook'
                    : 'Digital Kit'}{' '}
                · {bundle.assets.length} file{bundle.assets.length === 1 ? '' : 's'}
              </span>
            </div>

            {bundle.digitalDeliveryNote && (
              <p className="digital-creator-note">{bundle.digitalDeliveryNote}</p>
            )}

            <div className="digital-download-rows">
              {bundle.assets.map((asset, index) => (
                <div className="digital-download-row" key={asset.id}>
                  <div className="digital-download-info">
                    <span className="digital-download-num tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                    <div className="digital-download-copy">
                      <b>{asset.title}</b>
                      <small>
                        {renderAssetIcon(asset.kind)}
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
                  </div>
                  <div className="digital-download-buttons">
                    {asset.canPreviewInline && asset.previewUrl && (
                      <button
                        type="button"
                        className="secondary-btn digital-action-btn"
                        onClick={() => setPreviewTarget({ asset, productName: bundle.productName })}
                      >
                        <Play size={14} />{' '}
                        {asset.kind === 'video' ? 'Watch' : asset.kind === 'audio' ? 'Listen' : 'Read'}
                      </button>
                    )}
                    <a
                      href={asset.downloadUrl}
                      download={asset.fileName}
                      className="primary-btn digital-action-btn"
                    >
                      <Download size={14} /> Download
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>


      <DigitalAssetPreviewModal
        asset={previewTarget?.asset || null}
        productName={previewTarget?.productName}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}

export function DigitalPurchaseSuccessModal({
  payload,
  onClose,
  onOpenLibrary,
  onEmailSent,
  onToast,
}: {
  payload: {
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
  } | null;
  onClose: () => void;
  onOpenLibrary?: () => void;
  onEmailSent?: (info: { recipient: string; attachedCount: number; sentAt: string }) => void;
  onToast?: (message: string) => void;
}) {
  if (!payload || !payload.digitalDownloads?.length) return null;

  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="checkout digital-success-modal"
        onClick={(e) => e.stopPropagation()}
        aria-label="Purchase confirmed instant digital downloads"
      >
        <div className="checkout-head">
          <div>
            <span className="eyebrow">PAYMENT CONFIRMED · READY TO DOWNLOAD</span>
            <h2>Your Digital Files Are Unlocked</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Close download modal" onClick={onClose}>
            <X />
          </button>
        </div>

        <p className="digital-modal-lead">
          Order <b>{payload.orderNumber}</b> is paid. Download your files directly below, stream course lessons, and check your order email for your digital copy.
        </p>

        <CustomerDigitalDownloadsBlock
          orderId={payload.orderId}
          orderNumber={payload.orderNumber}
          defaultEmail={payload.autoEmailedTo || payload.email}
          digitalDownloads={payload.digitalDownloads}
          digitalAccessToken={payload.digitalAccessToken}
          autoEmailSent={payload.autoEmailSent}
          autoEmailedTo={payload.autoEmailedTo}
          autoAttachedCount={payload.autoAttachedCount}
          autoEmailError={payload.autoEmailError}
          emailServiceConfigured={payload.emailServiceConfigured}
          onEmailSent={onEmailSent}
          onToast={onToast}
          compact
        />

        <div className="digital-modal-actions">
          {onOpenLibrary && (
            <button type="button" className="secondary-btn" onClick={onOpenLibrary}>
              Open My Orders &amp; Library
            </button>
          )}
          <button type="button" className="primary-btn" onClick={onClose}>
            Done shopping
          </button>
        </div>
      </section>
    </div>
  );
}
