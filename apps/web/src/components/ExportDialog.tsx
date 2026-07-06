'use client';

import { useState, useCallback } from 'react';
import { useT } from '../i18n';

export type ExportFormat = 'png' | 'jpg';
export type ExportSize = '1x' | '2x' | '3x';

export interface ExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: (format: ExportFormat, size: ExportSize) => void;
  title?: string;
}

const SIZES: { value: ExportSize; multiplier: number }[] = [
  { value: '1x', multiplier: 1 },
  { value: '2x', multiplier: 2 },
  { value: '3x', multiplier: 3 },
];

export function ExportDialog({ isOpen, onClose, onExport, title = 'Export' }: ExportDialogProps) {
  const t = useT();
  const [format, setFormat] = useState<ExportFormat>('png');
  const [size, setSize] = useState<ExportSize>('1x');

  const handleExport = useCallback(() => {
    onExport(format, size);
    onClose();
  }, [format, size, onExport, onClose]);

  if (!isOpen) return null;

  return (
    <div className="export-dialog-backdrop" onClick={onClose}>
      <div
        className="export-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t('export.title')}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="export-dialog-header">
          <h2 className="export-dialog-title">{t('export.title')}</h2>
          <button
            type="button"
            className="export-dialog-close"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </header>

        <div className="export-dialog-body">
          {/* Format selection */}
          <div className="export-dialog-section">
            <label className="export-dialog-label">{t('export.format')}</label>
            <div className="export-format-options">
              <button
                type="button"
                className={`export-format-btn ${format === 'png' ? 'active' : ''}`}
                onClick={() => setFormat('png')}
                aria-pressed={format === 'png'}
              >
                <span className="export-format-icon">PNG</span>
                <span className="export-format-desc">{t('export.pngDesc')}</span>
              </button>
              <button
                type="button"
                className={`export-format-btn ${format === 'jpg' ? 'active' : ''}`}
                onClick={() => setFormat('jpg')}
                aria-pressed={format === 'jpg'}
              >
                <span className="export-format-icon">JPG</span>
                <span className="export-format-desc">{t('export.jpgDesc')}</span>
              </button>
            </div>
          </div>

          {/* Size selection */}
          <div className="export-dialog-section">
            <label className="export-dialog-label">{t('export.size')}</label>
            <div className="export-size-options">
              {SIZES.map(({ value, multiplier }) => (
                <button
                  key={value}
                  type="button"
                  className={`export-size-btn ${size === value ? 'active' : ''}`}
                  onClick={() => setSize(value)}
                  aria-pressed={size === value}
                >
                  <span className="export-size-value">{value}</span>
                  <span className="export-size-multiplier">×{multiplier}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="export-dialog-footer">
          <button type="button" className="ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="primary" onClick={handleExport}>
            {t('export.download')}
          </button>
        </footer>
      </div>
    </div>
  );
}
