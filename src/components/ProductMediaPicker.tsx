import { useEffect, useMemo, useState } from 'react';
import { Film, ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import {
  PRODUCT_MEDIA_ALL_ACCEPT,
  PRODUCT_MEDIA_IMAGE_ONLY_ACCEPT,
  PRODUCT_MEDIA_VIDEO_ONLY_ACCEPT,
  formatMediaBytesLabel,
  mergeSelectedMediaFiles,
} from '../utils/mediaUpload';

type ProductMediaPickerProps = {
  selectedFiles: File[];
  onChangeFiles: (next: File[]) => void;
  allowVideos: boolean;
  disabled?: boolean;
  savedImagesCount?: number;
  savedVideosCount?: number;
  maxImagesLabel?: string;
  helperText: string;
  headingText?: string;
};

function getFileExtensionLabel(fileName: string, isVideo: boolean): string {
  const match = /\.([a-z0-9]{2,6})$/i.exec(String(fileName || '').trim());
  if (match && match[1]) {
    return match[1].toUpperCase();
  }
  return isVideo ? 'VIDEO' : 'PHOTO';
}

export function ProductMediaPicker({
  selectedFiles,
  onChangeFiles,
  allowVideos,
  disabled = false,
  savedImagesCount = 0,
  savedVideosCount = 0,
  helperText,
  headingText,
}: ProductMediaPickerProps) {
  const [failedPreviewKeys, setFailedPreviewKeys] = useState<Record<string, boolean>>({});

  const previews = useMemo(
    () =>
      selectedFiles.map((file, idx) => {
        const isVideo =
          file.type.startsWith('video/') ||
          /\.(mp4|mov|qt|webm|m4v|mkv|avi|3gp|3g2|wmv|flv|mpeg|mpg|ogv|ts)$/i.test(file.name);
        const key = `${file.name}-${file.size}-${file.lastModified}-${idx}`;
        return {
          key,
          file,
          isVideo,
          extLabel: getFileExtensionLabel(file.name, isVideo),
          url: URL.createObjectURL(file),
        };
      }),
    [selectedFiles]
  );

  useEffect(() => {
    return () => {
      previews.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [previews]);

  useEffect(() => {
    setFailedPreviewKeys((prev) => {
      const validKeys = new Set(previews.map((p) => p.key));
      const next: Record<string, boolean> = {};
      let changed = false;
      for (const [key, val] of Object.entries(prev)) {
        if (validKeys.has(key) && val) {
          next[key] = true;
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [previews]);

  function handlePicked(fileList: FileList | null) {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    onChangeFiles(mergeSelectedMediaFiles(selectedFiles, incoming));
  }

  function removeFileAt(index: number) {
    onChangeFiles(selectedFiles.filter((_, idx) => idx !== index));
  }

  function markPreviewFailed(key: string) {
    setFailedPreviewKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }

  return (
    <div className="full-field upload-field product-gallery-uploader">
      <div className="product-gallery-head">
        <span className="product-gallery-title">
          <ImagePlus size={17} />
          <span>
            {headingText ||
              (allowVideos
                ? 'Product photos and videos (optional when editing)'
                : 'Product photos (optional when editing)')}
          </span>
        </span>
        {selectedFiles.length > 0 && (
          <button
            type="button"
            className="product-gallery-clear-btn"
            disabled={disabled}
            onClick={() => onChangeFiles([])}
          >
            Clear selected ({selectedFiles.length})
          </button>
        )}
      </div>

      <div className="product-gallery-actions">
        <label className={`digital-upload-trigger${disabled ? ' is-disabled' : ''}`}>
          <ImagePlus size={16} />
          <span>{selectedFiles.length > 0 ? 'Add Photos from Gallery' : 'Select Photos from Gallery'}</span>
          <input
            key={`img-${selectedFiles.length}`}
            type="file"
            multiple
            disabled={disabled}
            accept={PRODUCT_MEDIA_IMAGE_ONLY_ACCEPT}
            onChange={(e) => handlePicked(e.target.files)}
          />
        </label>

        {allowVideos && (
          <>
            <label className={`secondary-btn product-gallery-secondary-btn${disabled ? ' is-disabled' : ''}`}>
              <Film size={16} />
              <span>Add Video</span>
              <input
                key={`vid-${selectedFiles.length}`}
                type="file"
                multiple
                disabled={disabled}
                accept={PRODUCT_MEDIA_VIDEO_ONLY_ACCEPT}
                onChange={(e) => handlePicked(e.target.files)}
              />
            </label>

            <label className={`secondary-btn product-gallery-secondary-btn${disabled ? ' is-disabled' : ''}`}>
              <UploadCloud size={16} />
              <span>Photos &amp; Videos</span>
              <input
                key={`all-${selectedFiles.length}`}
                type="file"
                multiple
                disabled={disabled}
                accept={PRODUCT_MEDIA_ALL_ACCEPT}
                onChange={(e) => handlePicked(e.target.files)}
              />
            </label>
          </>
        )}
      </div>

      <small className="product-gallery-hint">{helperText}</small>

      {previews.length > 0 && (
        <div className="product-selected-preview-grid" aria-label="Selected files ready to upload">
          {previews.map((item, idx) => {
            const previewFailed = Boolean(failedPreviewKeys[item.key]);
            return (
              <div className="product-selected-preview-card" key={item.key}>
                <div className="product-selected-preview-media">
                  {previewFailed ? (
                    <div className="product-selected-preview-fallback">
                      {item.isVideo ? <Film size={22} /> : <ImagePlus size={22} />}
                      <span>
                        {item.isVideo ? 'Video' : 'Photo'} · {item.extLabel}
                      </span>
                    </div>
                  ) : item.isVideo ? (
                    <video
                      src={item.url}
                      muted
                      playsInline
                      preload="metadata"
                      onError={() => markPreviewFailed(item.key)}
                    />
                  ) : (
                    <img
                      src={item.url}
                      alt={item.file.name || `Selected photo ${idx + 1}`}
                      onError={() => markPreviewFailed(item.key)}
                    />
                  )}
                </div>
                <div className="product-selected-preview-meta">
                  <b title={item.file.name}>
                    {item.file.name || (item.isVideo ? `Video ${idx + 1}` : `Photo ${idx + 1}`)}
                  </b>
                  <small>{formatMediaBytesLabel(item.file.size)}</small>
                </div>
                <button
                  type="button"
                  className="product-selected-preview-remove"
                  aria-label={`Remove ${item.file.name || `file ${idx + 1}`}`}
                  disabled={disabled}
                  onClick={() => removeFileAt(idx)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {savedImagesCount + savedVideosCount > 0 && (
        <small className="product-gallery-hint">
          {savedImagesCount} saved image(s), {savedVideosCount} saved video(s)
        </small>
      )}
    </div>
  );
}
