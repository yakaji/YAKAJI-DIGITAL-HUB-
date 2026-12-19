import { useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Download,
  FileArchive,
  FileText,
  Film,
  Headphones,
  Loader2,
  Package,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { api } from '../lib/appdeploy-client';
import { readFileToBase64 } from '../utils/fileBase64';
import {
  DIGITAL_UPLOAD_ACCEPT,
  MAX_DIGITAL_ASSETS_PER_PRODUCT,
  classifyDigitalAsset,
  formatDigitalFileSize,
  getDigitalKindLabel,
  type DigitalAssetKind,
  type DigitalAssetRecord,
  type DigitalProductType,
} from '../utils/digitalDelivery';

interface DigitalAssetsEditorProps {
  productId?: string;
  category: string;
  digitalProductType: DigitalProductType;
  digitalAssets: DigitalAssetRecord[];
  digitalDeliveryNote: string;
  disabled?: boolean;
  onChangeType: (nextType: DigitalProductType) => void;
  onChangeAssets: (nextAssets: DigitalAssetRecord[]) => void;
  onChangeNote: (nextNote: string) => void;
}

const FORMAT_OPTIONS: Array<{
  id: DigitalProductType;
  label: string;
  hint: string;
}> = [
  { id: 'physical', label: 'Physical Product', hint: 'Standard shipped item' },
  { id: 'ebook', label: 'eBook / PDF Guide', hint: 'Attach downloadable book or guide' },
  { id: 'course', label: 'Video / Audio Course', hint: 'Attach video, audio & PDF lessons' },
  { id: 'digital_file', label: 'Digital File / Kit', hint: 'Attach templates, ZIP kits, docs' },
];

function renderKindIcon(kind: DigitalAssetKind) {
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

export function DigitalAssetsEditor({
  productId,
  digitalProductType,
  digitalAssets,
  digitalDeliveryNote,
  disabled,
  onChangeType,
  onChangeAssets,
  onChangeNote,
}: DigitalAssetsEditorProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [downloadingAssetId, setDownloadingAssetId] = useState('');

  const showAssetSection = digitalProductType !== 'physical' || digitalAssets.length > 0;

  async function handleFilesSelected(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const files = Array.from(input.files || []);
    if (!files.length) {
      input.value = '';
      return;
    }

    setUploadError('');
    setUploadStatus('');

    const remainingSlots = MAX_DIGITAL_ASSETS_PER_PRODUCT - digitalAssets.length;
    if (remainingSlots <= 0) {
      input.value = '';
      setUploadError(`You can attach up to ${MAX_DIGITAL_ASSETS_PER_PRODUCT} digital files per product.`);
      return;
    }
    const batch = files.slice(0, remainingSlots);
    setUploading(true);

    const added: DigitalAssetRecord[] = [];
    try {
      for (let i = 0; i < batch.length; i++) {
        const file = batch[i];
        const check = classifyDigitalAsset(file.name, file.type, file.size);
        if (!check.allowed) {
          throw new Error(`${file.name}: ${check.reason || 'Unsupported file.'}`);
        }
        setUploadStatus(`Uploading ${i + 1} of ${batch.length}: ${file.name}...`);
        const base64 = await readFileToBase64(file);
        const res = await api.post('/api/digital-assets/upload', {
          fileName: file.name,
          contentType: file.type || check.normalizedMime,
          base64,
          sizeBytes: file.size,
        });
        if (res.data?.asset) {
          added.push(res.data.asset as DigitalAssetRecord);
        }
      }
      if (added.length) {
        onChangeAssets([...digitalAssets, ...added]);
        if (digitalProductType === 'physical') {
          const hasMedia = added.some((a) => a.kind === 'video' || a.kind === 'audio');
          onChangeType(hasMedia ? 'course' : added.some((a) => a.kind === 'ebook') ? 'ebook' : 'digital_file');
        }
        setUploadStatus(`${added.length} digital file${added.length === 1 ? '' : 's'} attached and secured for paying buyers.`);
      }
    } catch (err: unknown) {
      if (added.length) {
        onChangeAssets([...digitalAssets, ...added]);
        if (digitalProductType === 'physical') {
          const hasMedia = added.some((a) => a.kind === 'video' || a.kind === 'audio');
          onChangeType(hasMedia ? 'course' : added.some((a) => a.kind === 'ebook') ? 'ebook' : 'digital_file');
        }
      }
      const axiosMsg =
        err && typeof err === 'object' && 'response' in err
          ? (err as { response?: { data?: { message?: string; error?: string } } }).response?.data?.message ||
            (err as { response?: { data?: { error?: string } } }).response?.data?.error
          : undefined;
      const baseErr = axiosMsg || (err instanceof Error ? err.message : 'Digital upload failed.');
      setUploadError(
        added.length
          ? `${added.length} earlier file${added.length === 1 ? '' : 's'} kept. Error: ${baseErr}`
          : baseErr
      );
      setUploadStatus('');
    } finally {
      setUploading(false);
      input.value = '';
    }
  }

  function updateAsset(id: string, patch: Partial<DigitalAssetRecord>) {
    onChangeAssets(digitalAssets.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }

  function removeAsset(id: string) {
    onChangeAssets(digitalAssets.filter((a) => a.id !== id));
  }

  function moveAsset(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= digitalAssets.length) return;
    const copy = [...digitalAssets];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChangeAssets(copy);
  }

  async function handleSellerDownload(asset: DigitalAssetRecord) {
    if (!productId) return;
    setDownloadingAssetId(asset.id);
    setUploadError('');
    try {
      const blob = await api.getBlob(
        `/api/vendor/digital-assets/${encodeURIComponent(productId)}/${encodeURIComponent(asset.id)}`
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = asset.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setUploadError(`Could not preview "${asset.fileName}". Save the product first if this file was just attached.`);
    } finally {
      setDownloadingAssetId('');
    }
  }

  return (
    <div className="full-field digital-editor-section">
      <div className="digital-editor-head">
        <div>
          <b>Product format &amp; digital delivery</b>
          <small>
            Choose whether this listing is a shipped item, downloadable eBook, or multi-lesson video/audio course.
          </small>
        </div>
      </div>

      <div className="digital-format-selector" role="radiogroup" aria-label="Product delivery format">
        {FORMAT_OPTIONS.map((opt) => {
          const active = digitalProductType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              className={`digital-format-btn${active ? ' is-active' : ''}`}
              onClick={() => onChangeType(opt.id)}
            >
              <span className="digital-format-title">
                {opt.id === 'physical' ? <Package size={15} /> : opt.id === 'ebook' ? <BookOpen size={15} /> : opt.id === 'course' ? <Film size={15} /> : <FileArchive size={15} />}
                <span>{opt.label}</span>
              </span>
              <small>{opt.hint}</small>
            </button>
          );
        })}
      </div>

      {showAssetSection && (
        <div className="digital-uploader-box">
          <div className="digital-uploader-top">
            <div>
              <b>
                {digitalProductType === 'course'
                  ? 'Attach course videos, audio lessons & study files'
                  : digitalProductType === 'ebook'
                    ? 'Attach eBook or guide files'
                    : 'Attach downloadable digital files'}
              </b>
              <p>
                {digitalProductType === 'course'
                  ? 'Upload course lessons directly after your cover images: MP4 / WebM / MOV videos, MP3 / WAV / M4A audio, PDF workbooks, slides, or ZIP resource packs.'
                  : digitalProductType === 'ebook'
                    ? 'Upload your PDF, EPUB, MOBI, or DOCX eBook file. Paying customers unlock instant downloads and receive links by email.'
                    : 'Upload PDFs, documents, templates, audio/video files, or ZIP bundles. Files remain private until payment is confirmed.'}
              </p>
            </div>
            <label className={`digital-upload-trigger${disabled || uploading ? ' is-disabled' : ''}`}>
              {uploading ? <Loader2 size={16} className="spin" /> : <UploadCloud size={16} />}
              <span>{uploading ? 'Uploading...' : 'Attach digital files'}</span>
              <input
                type="file"
                multiple
                accept={DIGITAL_UPLOAD_ACCEPT}
                disabled={disabled || uploading}
                onChange={handleFilesSelected}
              />
            </label>
          </div>

          <small className="digital-upload-limits">
            Supported: PDF, EPUB, MOBI, DOCX, PPTX, XLSX, TXT, MP4, WebM, MOV, MP3, WAV, M4A, AAC, OGG, ZIP · Up to 35MB per file (30MB audio) · Max {MAX_DIGITAL_ASSETS_PER_PRODUCT} files.
          </small>

          {uploadStatus && <div className="digital-inline-notice success" role="status">{uploadStatus}</div>}
          {uploadError && <div className="digital-inline-notice error" role="alert">{uploadError}</div>}

          {digitalAssets.length > 0 ? (
            <div className="digital-asset-list">
              {digitalAssets.map((asset, index) => (
                <div className="digital-asset-row" key={asset.id}>
                  <div className="digital-asset-index tabular-nums">{String(index + 1).padStart(2, '0')}</div>
                  <div className="digital-asset-main">
                    <div className="digital-asset-meta">
                      {renderKindIcon(asset.kind)}
                      <span>{getDigitalKindLabel(asset.kind)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDigitalFileSize(asset.sizeBytes)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="digital-asset-filename">{asset.fileName}</span>
                    </div>
                    <div className="digital-asset-inputs">
                      <input
                        type="text"
                        aria-label={`Title for ${asset.fileName}`}
                        disabled={disabled}
                        value={asset.title}
                        maxLength={140}
                        placeholder="Lesson or file title"
                        onChange={(e) => updateAsset(asset.id, { title: e.target.value })}
                      />
                      <input
                        type="text"
                        aria-label={`Duration or pages for ${asset.fileName}`}
                        disabled={disabled}
                        value={asset.durationOrPages || ''}
                        maxLength={60}
                        placeholder={asset.kind === 'video' || asset.kind === 'audio' ? 'Duration (e.g. 12:30)' : 'Pages / detail (e.g. 64 pages)'}
                        onChange={(e) => updateAsset(asset.id, { durationOrPages: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="digital-asset-actions">
                    <button
                      type="button"
                      className="digital-icon-action"
                      aria-label={`Move ${asset.title} up`}
                      disabled={disabled || index === 0}
                      onClick={() => moveAsset(index, -1)}
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="digital-icon-action"
                      aria-label={`Move ${asset.title} down`}
                      disabled={disabled || index === digitalAssets.length - 1}
                      onClick={() => moveAsset(index, 1)}
                    >
                      <ArrowDown size={14} />
                    </button>
                    {productId && (
                      <button
                        type="button"
                        className="digital-icon-action"
                        aria-label={`Test download ${asset.fileName}`}
                        disabled={downloadingAssetId === asset.id}
                        onClick={() => void handleSellerDownload(asset)}
                      >
                        {downloadingAssetId === asset.id ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
                      </button>
                    )}
                    <button
                      type="button"
                      className="digital-icon-action danger"
                      aria-label={`Remove ${asset.title}`}
                      disabled={disabled}
                      onClick={() => removeAsset(asset.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="digital-empty-note">
              No downloadable files attached yet. Add at least one eBook, video, audio lesson, or resource file above so buyers receive instant access after checkout.
            </div>
          )}

          <label className="digital-delivery-note-field">
            Buyer delivery instructions (optional)
            <textarea
              rows={2}
              maxLength={600}
              disabled={disabled}
              value={digitalDeliveryNote}
              onChange={(e) => onChangeNote(e.target.value)}
              placeholder="e.g. Start with Lesson 1 video, then download the PDF workbook. Password-free instant access."
            />
          </label>
        </div>
      )}
    </div>
  );
}
