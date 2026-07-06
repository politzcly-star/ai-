import { useCallback, useEffect, useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import { Toast } from './Toast';
import { listProjectMedia, insertArtifactImage, type MediaItem } from '../api/artifacts';

interface MediaGalleryProps {
  projectId: string;
  artifactId?: string;
  onClose?: () => void;
  onImageInserted?: () => void;
}

export function MediaGallery({ projectId, artifactId, onClose, onImageInserted }: MediaGalleryProps) {
  const t = useT();
  const [images, setImages] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<MediaItem | null>(null);
  const [inserting, setInserting] = useState(false);
  const [toast, setToast] = useState<{ message: string; details?: string | null } | null>(null);

  useEffect(() => {
    async function loadImages() {
      try {
        setLoading(true);
        setError(null);
        const result = await listProjectMedia(projectId);
        setImages(result.images);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to load images';
        setError(message);
      } finally {
        setLoading(false);
      }
    }
    void loadImages();
  }, [projectId]);

  const handleInsert = useCallback(async (image: MediaItem) => {
    if (!artifactId) {
      setToast({ message: t('media.insertFailed'), details: t('media.noArtifact') });
      return;
    }

    try {
      setInserting(true);
      await insertArtifactImage(artifactId, image.url, projectId, {
        imageName: image.name,
      });
      setToast({ message: t('media.imageInserted') });
      onImageInserted?.();
      setTimeout(() => {
        onClose?.();
      }, 1500);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to insert image';
      setToast({ message: t('media.insertFailed'), details: message });
    } finally {
      setInserting(false);
    }
  }, [artifactId, projectId, t, onClose, onImageInserted]);

  return (
    <div className="media-gallery-overlay" onClick={onClose}>
      <div className="media-gallery-modal" onClick={(e) => e.stopPropagation()}>
        <div className="media-gallery-header">
          <h2 className="media-gallery-title">{t('media.gallery')}</h2>
          <button
            type="button"
            className="media-gallery-close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="media-gallery-content">
          {loading ? (
            <div className="media-gallery-loading">
              <div className="spinner" />
              <span>{t('common.loading')}</span>
            </div>
          ) : error ? (
            <div className="media-gallery-error">
              <Icon name="alert-circle" size={24} />
              <span>{error}</span>
            </div>
          ) : images.length === 0 ? (
            <div className="media-gallery-empty">
              <Icon name="image" size={48} />
              <span>{t('media.noImages')}</span>
            </div>
          ) : (
            <div className="media-gallery-grid">
              {images.map((image) => (
                <div
                  key={image.id}
                  className="media-gallery-item"
                  onClick={() => setSelectedImage(image)}
                >
                  <div className="media-gallery-thumbnail">
                    <img src={image.thumbnailUrl} alt={image.name} loading="lazy" />
                  </div>
                  <div className="media-gallery-item-info">
                    <span className="media-gallery-item-name" title={image.name}>
                      {image.name}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedImage && (
          <div className="media-gallery-preview">
            <div className="media-gallery-preview-header">
              <h3 className="media-gallery-preview-title">{selectedImage.name}</h3>
            </div>
            <div className="media-gallery-preview-image">
              <img src={selectedImage.url} alt={selectedImage.name} />
            </div>
            {artifactId && (
              <div className="media-gallery-preview-actions">
                <button
                  type="button"
                  className="media-gallery-insert-btn"
                  onClick={() => void handleInsert(selectedImage)}
                  disabled={inserting}
                >
                  {inserting ? (
                    <>
                      <div className="spinner-small" />
                      <span>{t('common.loading')}</span>
                    </>
                  ) : (
                    <>
                      <Icon name="plus" size={14} />
                      <span>{t('media.insertIntoDesign')}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {toast && (
          <Toast
            message={toast.message}
            details={toast.details}
            onDismiss={() => setToast(null)}
          />
        )}
      </div>
    </div>
  );
}
