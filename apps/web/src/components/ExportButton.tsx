'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useT } from '../i18n';
import { ExportDialog, type ExportFormat, type ExportSize } from './ExportDialog';
import { exportProjectAsImage } from '../runtime/exports';
import { notifyLowPoints } from '../state/lowPointsBus';

interface ExportButtonProps {
  projectId: string;
  variant?: 'button' | 'menu';
}

type ExportAvailability = 'checking' | 'available' | 'unavailable';

const EXPORT_UNAVAILABLE_MESSAGE = '请先生成设计文件后再导出';

export function ExportButton({ projectId, variant = 'button' }: ExportButtonProps) {
  const t = useT();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [availability, setAvailability] = useState<ExportAvailability>('checking');

  useEffect(() => {
    let canceled = false;
    setAvailability('checking');

    fetch(`/api/projects/${encodeURIComponent(projectId)}/files`)
      .then(async (resp) => {
        if (!resp.ok) throw new Error(`project files unavailable (${resp.status})`);
        const body = await resp.json().catch(() => ({}));
        const files = Array.isArray(body?.files) ? body.files : [];
        const hasHtml = files.some((file: unknown) => {
          if (!file || typeof file !== 'object') return false;
          const isDir = (file as { type?: unknown }).type === 'dir';
          const kind = (file as { kind?: unknown }).kind;
          const path =
            typeof (file as { path?: unknown }).path === 'string'
              ? (file as { path: string }).path
              : typeof (file as { name?: unknown }).name === 'string'
                ? (file as { name: string }).name
                : '';
          return !isDir && (kind === 'html' || /\.html?$/i.test(path));
        });
        if (!canceled) setAvailability(hasHtml ? 'available' : 'unavailable');
      })
      .catch((err) => {
        console.warn('[ExportButton] could not inspect project files:', err);
        if (!canceled) setAvailability('available');
      });

    return () => {
      canceled = true;
    };
  }, [projectId]);

  const handleExport = useCallback(async (format: ExportFormat, size: ExportSize) => {
    if (availability === 'unavailable') return;

    const scaleMap: Record<ExportSize, 1 | 2 | 3> = {
      '1x': 1,
      '2x': 2,
      '3x': 3,
    };

    setExporting(true);
    try {
      const result = await exportProjectAsImage({
        format,
        projectId,
        scale: scaleMap[size],
      });

      if (result === 'insufficient_points') {
        notifyLowPoints();
      } else if (result === 'error') {
        console.error('[ExportButton] export failed');
      }
    } finally {
      setExporting(false);
    }
  }, [availability, projectId]);

  const disabled = exporting || availability === 'checking' || availability === 'unavailable';
  const label =
    availability === 'unavailable'
      ? EXPORT_UNAVAILABLE_MESSAGE
      : exporting
        ? t('common.loading')
        : t('export.title');
  const title = availability === 'unavailable' ? EXPORT_UNAVAILABLE_MESSAGE : t('export.title');

  if (variant === 'menu') {
    return (
      <>
        <button
          type="button"
          className="ghost"
          onClick={() => setDialogOpen(true)}
          disabled={disabled}
          title={title}
        >
          {label}
        </button>
        <ExportDialog
          isOpen={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onExport={handleExport}
        />
      </>
    );
  }

  return (
    <button
      type="button"
      className="ghost"
      onClick={() => {
        void handleExport('png', '1x');
      }}
      disabled={disabled}
      title={title}
    >
      {label}
    </button>
  );
}
