import { useState, type ChangeEvent } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/appdeploy-client';
import { peekFileHeaderBytes, readFileToBase64 } from '../utils/fileBase64';
import {
  MAX_PRODUCT_IMAGE_BYTES,
  PRODUCT_MEDIA_IMAGE_ONLY_ACCEPT,
  classifyProductMediaFile,
} from '../utils/mediaUpload';
import {
  MAX_SOCIAL_FEATURES,
  MAX_SOCIAL_SCREENSHOTS,
  POPULAR_SOCIAL_PLATFORMS,
  SOCIAL_HEALTH_OPTIONS,
  SOCIAL_LISTING_TYPES,
  SOCIAL_SELLING_FEATURE_PRESETS,
  createDefaultSocialMediaDetails,
  getSocialPlatformMeta,
  sanitizeSocialAccountUrl,
  type SocialAccountHealth,
  type SocialListingType,
  type SocialMediaListingDetails,
} from '../utils/socialMediaListing';
import { SocialPlatformIcon } from './SocialPlatformIcon';

interface SocialMediaListingEditorProps {
  value?: SocialMediaListingDetails | null;
  disabled?: boolean;
  onChange: (next: SocialMediaListingDetails) => void;
}

export function SocialMediaListingEditor({
  value,
  disabled,
  onChange,
}: SocialMediaListingEditorProps) {
  const details = value || createDefaultSocialMediaDetails();
  const activeMeta = getSocialPlatformMeta(details.platform, details.customPlatformName);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [customFeature, setCustomFeature] = useState('');
  const [previewUrlMap, setPreviewUrlMap] = useState<Record<string, string>>({});
  const [showOptionalDetails, setShowOptionalDetails] = useState(true);

  // Keep storage paths in `screenshotPaths` when editing an existing listing whose `screenshots` holds signed URLs
  const storedPaths =
    details.screenshotPaths && details.screenshotPaths.length === details.screenshots.length
      ? details.screenshotPaths
      : details.screenshots;

  const displayUrls = storedPaths.map((storagePath, idx) => {
    if (previewUrlMap[storagePath]) return previewUrlMap[storagePath];
    const candidate = details.screenshots[idx];
    if (candidate && (candidate.startsWith('http://') || candidate.startsWith('https://') || candidate.startsWith('/'))) {
      return candidate;
    }
    return `/_storage/${storagePath}`;
  });

  function patch(partial: Partial<SocialMediaListingDetails>) {
    onChange({
      ...details,
      ...partial,
    });
  }

  function toggleFeature(label: string) {
    const exists = details.transferFeatures.some((f) => f.toLowerCase() === label.toLowerCase());
    if (exists) {
      patch({
        transferFeatures: details.transferFeatures.filter((f) => f.toLowerCase() !== label.toLowerCase()),
      });
      return;
    }
    if (details.transferFeatures.length >= MAX_SOCIAL_FEATURES) {
      setUploadError(`You can highlight up to ${MAX_SOCIAL_FEATURES} selling features per listing.`);
      return;
    }
    setUploadError('');
    patch({
      transferFeatures: [...details.transferFeatures, label],
    });
  }

  function handleAddCustomFeature() {
    const clean = customFeature.trim().slice(0, 72);
    if (!clean) return;
    if (!details.transferFeatures.some((f) => f.toLowerCase() === clean.toLowerCase())) {
      if (details.transferFeatures.length >= MAX_SOCIAL_FEATURES) {
        setUploadError(`You can highlight up to ${MAX_SOCIAL_FEATURES} selling features per listing.`);
        return;
      }
      patch({ transferFeatures: [...details.transferFeatures, clean] });
    }
    setCustomFeature('');
    setUploadError('');
  }

  async function handleScreenshotUpload(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const files = Array.from(input.files || []);
    if (!files.length) {
      input.value = '';
      return;
    }

    setUploadError('');
    setUploadStatus('');

    const remaining = MAX_SOCIAL_SCREENSHOTS - storedPaths.length;
    if (remaining <= 0) {
      input.value = '';
      setUploadError(`You can attach up to ${MAX_SOCIAL_SCREENSHOTS} proof screenshots.`);
      return;
    }

    const batch = files.slice(0, remaining);
    setUploading(true);
    try {
      const nextPaths = [...storedPaths];
      const nextDisplay = [...displayUrls];
      const nextMap = { ...previewUrlMap };

      for (let i = 0; i < batch.length; i++) {
        const file = batch[i];
        let classified = classifyProductMediaFile({
          fileName: file.name,
          contentType: file.type,
        });
        if (!classified) {
          const firstBytes = await peekFileHeaderBytes(file);
          classified = classifyProductMediaFile({
            fileName: file.name,
            contentType: file.type,
            firstBytes,
          });
        }
        if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
          throw new Error(`${file.name}: Screenshot must be 15MB or smaller.`);
        }
        setUploadStatus(`Uploading screenshot ${i + 1} of ${batch.length}...`);
        const base64 = await readFileToBase64(file);
        if (!classified) {
          classified = classifyProductMediaFile({
            fileName: file.name,
            contentType: file.type,
            base64,
          });
        }
        if (!classified || classified.kind !== 'image') {
          throw new Error(`${file.name}: Please choose an image or photo screenshot file.`);
        }
        const res = await api.post('/api/media', {
          fileName: file.name,
          contentType: classified.resolvedMime,
          base64,
        });
        const uploadedPath = String(res.data?.path || '').trim();
        const uploadedUrl = String(res.data?.url || '').trim();
        if (uploadedPath) {
          nextPaths.push(uploadedPath);
          const resolvedUrl = uploadedUrl || `/_storage/${uploadedPath}`;
          nextDisplay.push(resolvedUrl);
          nextMap[uploadedPath] = resolvedUrl;
        }
      }

      setPreviewUrlMap(nextMap);
      patch({
        screenshots: nextDisplay,
        screenshotPaths: nextPaths,
      });
      setUploadStatus(`${batch.length} analytics/proof screenshot${batch.length === 1 ? '' : 's'} attached.`);
    } catch (err: unknown) {
      const axiosMsg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { message?: string; error?: string } } }).response?.data?.message ||
            (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      setUploadError(axiosMsg || (err instanceof Error ? err.message : 'Screenshot upload failed.'));
      setUploadStatus('');
    } finally {
      setUploading(false);
      input.value = '';
    }
  }

  function removeScreenshot(index: number) {
    const nextPaths = storedPaths.filter((_, i) => i !== index);
    const nextDisplay = displayUrls.filter((_, i) => i !== index);
    patch({
      screenshots: nextDisplay,
      screenshotPaths: nextPaths,
    });
  }

  const normalizedTestLink = sanitizeSocialAccountUrl(details.accountLink);

  return (
    <section className="full-field social-editor-section" aria-label="Social Media Account Details">
      <div className="social-editor-head">
        <div>
          <span className="digital-eyebrow">SOCIAL MEDIA MARKETPLACE LISTING · OPTIONAL DETAILS</span>
          <b>1. Select which popular social media platform you are selling (optional)</b>
          <small>
            Choose the network if you want platform details shown on your listing, or skip the optional details below and publish right away.
          </small>
        </div>
        <div className="social-head-actions">
          <div className="social-selected-pill">
            <SocialPlatformIcon platform={details.platform} size="sm" customName={details.customPlatformName} />
            <span>{activeMeta.name}</span>
          </div>
          <button
            type="button"
            className="category-specs-toggle"
            aria-expanded={showOptionalDetails}
            onClick={() => setShowOptionalDetails((prev) => !prev)}
          >
            {showOptionalDetails ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            <span>{showOptionalDetails ? 'Hide optional details' : 'Show optional details'}</span>
          </button>
        </div>
      </div>

      <div className="social-platform-grid" role="radiogroup" aria-label="Select social media platform">
        {POPULAR_SOCIAL_PLATFORMS.map((platform) => {
          const isSelected = details.platform === platform.id;
          return (
            <button
              key={platform.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              className={`social-platform-choice${isSelected ? ' is-selected' : ''}`}
              onClick={() => patch({ platform: platform.id })}
            >
              <SocialPlatformIcon platform={platform.id} size="md" />
              <span className="social-platform-choice-name">{platform.name}</span>
            </button>
          );
        })}
      </div>

      {details.platform === 'other' && (
        <label className="social-field">
          Social platform name (optional)
          <input
            type="text"
            disabled={disabled}
            maxLength={48}
            value={details.customPlatformName || ''}
            onChange={(e) => patch({ customPlatformName: e.target.value })}
            placeholder="Optional — e.g. Rumble, Kick, Substack, Reddit"
          />
        </label>
      )}

      {showOptionalDetails && (
        <>
          <div className="social-step-block">
            <div className="social-step-head">
              <b>2. What {activeMeta.name} asset are you selling &amp; live link (optional)</b>
              <span className="optional-pill">Optional</span>
            </div>
            <small className="social-step-hint">
              All fields in this second detail section are optional — fill only what applies or leave blank to publish faster.
            </small>
            <div className="social-type-grid" role="radiogroup" aria-label="Social listing type">
              {SOCIAL_LISTING_TYPES.map((item) => {
                const active = details.listingType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={disabled}
                    className={`social-type-btn${active ? ' is-active' : ''}`}
                    onClick={() =>
                      patch({
                        listingType: item.id as SocialListingType,
                        ...(item.id === 'monetized_channel' ? { monetized: true } : {}),
                      })
                    }
                  >
                    <strong>{item.label}</strong>
                    <small>{item.description}</small>
                  </button>
                );
              })}
            </div>

            <div className="social-fields-grid">
              <label className="social-field social-field-wide">
                <span>{activeMeta.name} profile, page, channel, or group link (optional)</span>
                <div className="social-link-input-wrap">
                  <Link2 size={15} aria-hidden="true" />
                  <input
                    type="text"
                    inputMode="url"
                    disabled={disabled}
                    maxLength={320}
                    value={details.accountLink}
                    onChange={(e) => patch({ accountLink: e.target.value })}
                    placeholder={`Optional — e.g. ${activeMeta.linkPlaceholder}`}
                  />
                  {normalizedTestLink && (
                    <a
                      href={normalizedTestLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-link-test"
                    >
                      Open link <ExternalLink size={13} />
                    </a>
                  )}
                </div>
                <small>Optional: paste a public {activeMeta.name} URL so buyers can inspect it before purchasing, or leave blank.</small>
              </label>

          <label className="social-field">
            <span>{activeMeta.name} handle / channel name</span>
            <input
              type="text"
              disabled={disabled}
              maxLength={90}
              value={details.handleOrUsername || ''}
              onChange={(e) => patch({ handleOrUsername: e.target.value })}
              placeholder={activeMeta.handlePlaceholder}
            />
          </label>

          <label className="social-field">
            <span>{activeMeta.audienceLabel}</span>
            <input
              type="text"
              disabled={disabled}
              maxLength={40}
              value={details.followersCount || ''}
              onChange={(e) => patch({ followersCount: e.target.value })}
              placeholder="e.g. 45,200 or 120K"
            />
          </label>

          <label className="social-field">
            <span>Monthly reach / views / engagement</span>
            <input
              type="text"
              disabled={disabled}
              maxLength={60}
              value={details.monthlyReachOrViews || ''}
              onChange={(e) => patch({ monthlyReachOrViews: e.target.value })}
              placeholder="e.g. 280K views/mo · 4.5% ER"
            />
          </label>

          <label className="social-field">
            <span>Niche / content category</span>
            <input
              type="text"
              disabled={disabled}
              maxLength={60}
              value={details.niche || ''}
              onChange={(e) => patch({ niche: e.target.value })}
              placeholder="e.g. Tech & AI, Finance, Fashion, Entertainment"
            />
          </label>

          <label className="social-field">
            <span>Account age / created year</span>
            <input
              type="text"
              disabled={disabled}
              maxLength={48}
              value={details.accountAge || ''}
              onChange={(e) => patch({ accountAge: e.target.value })}
              placeholder="e.g. Created 2021 (3+ years)"
            />
          </label>

          <label className="social-field">
            <span>Top audience countries</span>
            <input
              type="text"
              disabled={disabled}
              maxLength={80}
              value={details.audienceCountry || ''}
              onChange={(e) => patch({ audienceCountry: e.target.value })}
              placeholder="e.g. Nigeria 55%, UK 20%, USA 15%"
            />
          </label>

          <label className="social-field">
            <span>Account standing</span>
            <select
              disabled={disabled}
              value={details.accountHealth || 'clean'}
              onChange={(e) => patch({ accountHealth: e.target.value as SocialAccountHealth })}
            >
              {SOCIAL_HEALTH_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="social-step-block">
        <div className="digital-uploader-top">
          <div>
            <b>3. Upload {activeMeta.name} proof &amp; analytics screenshots (optional)</b>
            <p>
              Optional: attach screenshots of follower count, 30-day reach/insights, audience countries, and monetization tab so buyers trust the metrics.
            </p>
          </div>
          <label className={`digital-upload-trigger${disabled || uploading ? ' is-disabled' : ''}`}>
            {uploading ? <Loader2 size={16} className="spin" /> : <ImagePlus size={16} />}
            <span>{uploading ? 'Uploading...' : 'Upload screenshots'}</span>
            <input
              type="file"
              multiple
              accept={PRODUCT_MEDIA_IMAGE_ONLY_ACCEPT}
              disabled={disabled || uploading}
              onChange={handleScreenshotUpload}
            />
          </label>
        </div>

        {uploadStatus && (
          <div className="digital-inline-notice success" role="status">
            {uploadStatus}
          </div>
        )}
        {uploadError && (
          <div className="digital-inline-notice error" role="alert">
            {uploadError}
          </div>
        )}

        {displayUrls.length > 0 ? (
          <div className="social-screenshot-grid">
            {displayUrls.map((url, index) => (
              <div className="social-screenshot-card" key={`${storedPaths[index] || url}-${index}`}>
                <img src={url} alt={`${activeMeta.name} analytics screenshot ${index + 1}`} />
                <button
                  type="button"
                  className="social-screenshot-remove"
                  aria-label={`Remove screenshot ${index + 1}`}
                  disabled={disabled}
                  onClick={() => removeScreenshot(index)}
                >
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="digital-empty-note">
            No analytics screenshots attached yet (recommended: up to {MAX_SOCIAL_SCREENSHOTS} proof images).
          </div>
        )}
      </div>

      <div className="social-step-block">
        <div className="social-step-head">
          <b>4. Selling features &amp; safe transfer guarantees (optional)</b>
          <span className="optional-pill">Optional</span>
        </div>
        <div className="social-bool-toggles">
          <label className="social-check-card">
            <input
              type="checkbox"
              disabled={disabled}
              checked={Boolean(details.monetized)}
              onChange={(e) => patch({ monetized: e.target.checked })}
            />
            <span>
              <strong>Monetization enabled</strong>
              <small>Eligible for creator payouts, ad revenue, or brand deals</small>
            </span>
          </label>
          <label className="social-check-card">
            <input
              type="checkbox"
              disabled={disabled}
              checked={Boolean(details.ogEmailIncluded)}
              onChange={(e) => patch({ ogEmailIncluded: e.target.checked })}
            />
            <span>
              <strong>Original Email (OG) included</strong>
              <small>Original registration email transfers with the account</small>
            </span>
          </label>
        </div>

        <div className="social-features-picker" role="group" aria-label="Included selling features">
          {SOCIAL_SELLING_FEATURE_PRESETS.map((feature) => {
            const active = details.transferFeatures.some((f) => f.toLowerCase() === feature.toLowerCase());
            return (
              <button
                key={feature}
                type="button"
                aria-pressed={active}
                disabled={disabled}
                className={`social-feature-chip${active ? ' is-selected' : ''}`}
                onClick={() => toggleFeature(feature)}
              >
                {active && <Check size={13} />}
                <span>{feature}</span>
              </button>
            );
          })}
          {details.transferFeatures
            .filter((f) => !SOCIAL_SELLING_FEATURE_PRESETS.some((preset) => preset.toLowerCase() === f.toLowerCase()))
            .map((custom) => (
              <button
                key={custom}
                type="button"
                aria-pressed="true"
                disabled={disabled}
                className="social-feature-chip is-selected"
                onClick={() => toggleFeature(custom)}
              >
                <Check size={13} />
                <span>{custom} ×</span>
              </button>
            ))}
        </div>

        <div className="social-custom-feature-row">
          <input
            type="text"
            disabled={disabled}
            maxLength={72}
            value={customFeature}
            onChange={(e) => setCustomFeature(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomFeature();
              }
            }}
            placeholder="Add extra selling feature (e.g. Custom Brand Logo Included)"
          />
          <button
            type="button"
            className="secondary-btn"
            disabled={disabled || !customFeature.trim()}
            onClick={handleAddCustomFeature}
          >
            <Plus size={14} /> Add feature
          </button>
        </div>

        <label className="digital-delivery-note-field">
          Safe handover instructions for the buyer (optional)
          <textarea
            rows={2}
            maxLength={600}
            disabled={disabled}
            value={details.handoverInstructions || ''}
            onChange={(e) => patch({ handoverInstructions: e.target.value })}
            placeholder="e.g. After payment confirmation, we coordinate live email + 2FA transfer via Yakaji Order Chat within 15 minutes."
          />
        </label>

        <div className="social-security-note">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>
            Safe Transfer Rule: Never enter account passwords or backup codes in this form. Share private handover credentials only with the verified buyer inside Order Chat after payment is confirmed.
          </span>
        </div>
      </div>
        </>
      )}
    </section>
  );
}
