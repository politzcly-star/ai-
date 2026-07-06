'use client';

import { useState, useCallback } from 'react';
import { useT } from '../i18n';
import { getExportPreview, exportUserData } from '../api/auth';
import { Icon } from './Icon';

interface DataExportDialogProps {
  open: boolean;
  onClose: () => void;
}

interface PreviewItem {
  type: string;
  label: string;
  count: number;
}

export function DataExportDialog({ open, onClose }: DataExportDialogProps) {
  const t = useT();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewItem[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  const loadPreview = useCallback(async () => {
    if (preview.length > 0) return;
    setPreviewLoading(true);
    try {
      const data = await getExportPreview();
      setPreview(data.items);
    } catch {
      // Silently fail - preview is optional
    } finally {
      setPreviewLoading(false);
    }
  }, [preview.length]);

  const handleExport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await exportUserData();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('settings.cEnd.data.exportFailed'));
    } finally {
      setLoading(false);
    }
  }, [onClose, t]);

  if (!open) return null;

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <header className="dialog-header">
          <h2>{t('settings.cEnd.data.exportData')}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" />
          </button>
        </header>

        <div className="dialog-body">
          <p className="muted">{t('settings.cEnd.data.dataLocation')}</p>
          <p className="muted small">{t('settings.cEnd.data.privacyNote')}</p>

          <div className="export-preview-section" onMouseEnter={loadPreview}>
            <h4>{t('settings.cEnd.data.exportPreview')}</h4>
            {previewLoading ? (
              <p className="muted">{t('common.loading')}</p>
            ) : preview.length > 0 ? (
              <ul className="export-preview-list">
                {preview.map((item) => (
                  <li key={item.type}>
                    <span className="export-item-label">{item.label}</span>
                    <span className="export-item-count">{item.count}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {error && <div className="notice error">{error}</div>}
        </div>

        <footer className="dialog-footer">
          <button type="button" className="ghost" onClick={onClose} disabled={loading}>
            {t('common.cancel')}
          </button>
          <button type="button" className="primary" onClick={handleExport} disabled={loading}>
            {loading ? t('common.loading') : t('settings.cEnd.data.downloadData')}
          </button>
        </footer>
      </div>
    </div>
  );
}
