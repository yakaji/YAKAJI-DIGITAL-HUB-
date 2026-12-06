import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileArchive,
  FileText,
  Film,
  Headphones,
  Loader2,
  Mail,
  Play,
  Send,
  X,
} from 'lucide-react';
import { api } from '../lib/appdeploy-client';
import {
  formatDigitalFileSize,
  getDigitalKindLabel,
  isValidRecipientEmail,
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
            <video src={asset.previewUrl} controls autoPlay playsInline className="digital-preview-video" />
          )}
          {asset.kind === 'audio' && (
            <div className="digital-preview-audio-wrap">
              <Headphones size={34} />
              <b>{asset.title}</b>
              <small>{asset.fileName}</small>
              <audio src={asset.previewUrl} controls autoPlay className="digital-preview-audio" />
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
  onToast,
  compact = false,
}: {
  orderId: string;
  orderNumber: string;
  defaultEmail?: string;
  digitalDownloads: OrderDigitalProductBundle[];
  digitalAccessToken?: string;
  onToast?: (message: string) => void;
  compact?: boolean;
}) {
  const [recipientEmail, setRecipientEmail] = useState(defaultEmail || '');
  const [sending, setSending] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{ asset: OrderDigitalAssetLink; productName: string } | null>(null);

  useEffect(() => {
    if (!recipientEmail && defaultEmail) {
      setRecipientEmail(defaultEmail);
    }
  }, [defaultEmail, recipientEmail]);

  if (!Array.isArray(digitalDownloads) || digitalDownloads.length === 0) return null;

  async function handleSendExtraCopy(e: FormEvent) {
    e.preventDefault();
    const targetEmail = recipientEmail.trim().toLowerCase();
    if (!isValidRecipientEmail(targetEmail)) {
      setCopyFeedback({ type: 'err', text: 'Enter a valid email address to send your digital copy.' });
      return;
    }
    setSending(true);
    setCopyFeedback(null);
    try {
      const res = await api.post(`/api/customer/orders/${encodeURIComponent(orderId)}/send-digital-copy`, {
        recipientEmail: targetEmail,
        ...(digitalAccessToken ? { token: digitalAccessToken } : {}),
      });
      if (res.data?.sent) {
        const msg = res.data?.message || `Download links sent to ${targetEmail}.`;
        setCopyFeedback({ type: 'ok', text: msg });
        onToast?.(msg);
      } else {
        setCopyFeedback({
          type: 'warn',
          text: res.data?.message || 'Email delivery unavailable right now — use the direct download buttons above.',
        });
      }
    } catch (err: unknown) {
      const axiosMsg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { message?: string; error?: string } } }).response?.data?.message ||
            (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      setCopyFeedback({
        type: 'err',
        text: axiosMsg || 'Could not email digital copy. Please verify the address and try again.',
      });
    } finally {
      setSending(false);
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

      <form className="digital-send-copy-form" onSubmit={handleSendExtraCopy}>
        <div className="digital-send-copy-head">
          <Mail size={15} />
          <div>
            <b>Send an extra copy to your email</b>
            <small>Email instant download links to your inbox, secondary address, or team recipient.</small>
          </div>
        </div>
        <div className="digital-send-copy-controls">
          <input
            type="email"
            required
            aria-label={`Email address to receive extra digital copy for ${orderNumber}`}
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="customer@example.com"
          />
          <button type="submit" className="secondary-btn" disabled={sending}>
            {sending ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
            <span>{sending ? 'Sending...' : 'Send copy to email'}</span>
          </button>
        </div>
        {copyFeedback && (
          <div className={`digital-inline-notice ${copyFeedback.type === 'err' ? 'error' : 'success'}`} role="status">
            {copyFeedback.text}
          </div>
        )}
      </form>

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
  onToast,
}: {
  payload: {
    orderId: string;
    orderNumber: string;
    email?: string;
    digitalDownloads: OrderDigitalProductBundle[];
    digitalAccessToken?: string;
  } | null;
  onClose: () => void;
  onOpenLibrary?: () => void;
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
          Order <b>{payload.orderNumber}</b> is paid. Download your files directly below, stream course lessons, or send an extra backup copy to your email.
        </p>

        <CustomerDigitalDownloadsBlock
          orderId={payload.orderId}
          orderNumber={payload.orderNumber}
          defaultEmail={payload.email}
          digitalDownloads={payload.digitalDownloads}
          digitalAccessToken={payload.digitalAccessToken}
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
