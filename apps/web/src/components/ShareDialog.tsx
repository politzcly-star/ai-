import { useCallback, useEffect, useState, useRef } from 'react';
import { useT } from '../i18n';
import {
  createShareLink,
  getShareLink,
  revokeShareLink,
  type ShareLinkInfo,
} from '../api/auth';
import { Icon } from './Icon';
import { copyToClipboard } from '../lib/copy-to-clipboard';
import { useFocusTrap, useEscapeKey } from './AccessibilityHelpers';

type ExpiryOption = 'permanent' | '1hour' | '1day' | '7day' | 'custom';
type ShareTab = 'link' | 'embed';
type EmbedTheme = 'light' | 'dark' | 'auto';

interface Props {
  open: boolean;
  projectId: string;
  onClose: () => void;
}

interface ShareLinkStateIdleNoExisting {
  kind: 'idle';
  hasExisting: false;
  shareUrl: null;
  token: null;
}

interface ShareLinkStateIdleWithExisting {
  kind: 'idle';
  hasExisting: true;
  shareUrl: string;
  token: string;
  expiresAt: number | null;
  maxViews: number | null;
  viewCount: number;
  hasPassword: boolean;
}

interface ShareLinkStateCreating {
  kind: 'creating';
}

interface ShareLinkStateCreated {
  kind: 'created';
  shareUrl: string;
  token: string;
  expiresAt: number | null;
  maxViews: number | null;
}

interface ShareLinkStateError {
  kind: 'error';
  message: string;
}

type ShareLinkState =
  | ShareLinkStateIdleNoExisting
  | ShareLinkStateIdleWithExisting
  | ShareLinkStateCreating
  | ShareLinkStateCreated
  | ShareLinkStateError;

export function ShareDialog({ open, projectId, onClose }: Props) {
  const t = useT();
  const [state, setState] = useState<ShareLinkState>({ kind: 'idle', hasExisting: false, shareUrl: null, token: null });
  const [linkType, setLinkType] = useState<ExpiryOption>('permanent');
  const [customHours, setCustomHours] = useState(24);
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [maxViews, setMaxViews] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);
  const [copyEmbedSuccess, setCopyEmbedSuccess] = useState(false);
  const [embedTab, setEmbedTab] = useState<ShareTab>('link');
  const [embedTheme, setEmbedTheme] = useState<EmbedTheme>('auto');
  const [revoking, setRevoking] = useState(false);
  const focusTrapRef = useFocusTrap(open);
  useEscapeKey(onClose, open);

  // Load existing share link info when dialog opens
  useEffect(() => {
    if (!open) return;
    getShareLink(projectId)
      .then((info: ShareLinkInfo) => {
        setState({
          kind: 'idle',
          hasExisting: true,
          shareUrl: info.shareUrl,
          token: info.token,
          expiresAt: info.expiresAt,
          maxViews: info.maxViews,
          viewCount: info.viewCount,
          hasPassword: info.hasPassword,
        });
      })
      .catch(() => {
        setState({ kind: 'idle', hasExisting: false, shareUrl: null, token: null });
      });
  }, [open, projectId]);

  const handleCreate = useCallback(async () => {
    setState({ kind: 'creating' });
    try {
      let expiresInHours: number | undefined;
      if (linkType === '1hour') expiresInHours = 1;
      else if (linkType === '1day') expiresInHours = 24;
      else if (linkType === '7day') expiresInHours = 24 * 7;
      else if (linkType === 'custom') expiresInHours = customHours;

      const result = await createShareLink(projectId, {
        password: usePassword ? password : undefined,
        expiresInHours,
        maxViews: maxViews ? parseInt(maxViews, 10) : undefined,
      });

      setState({
        kind: 'created',
        shareUrl: result.shareUrl,
        token: result.token,
        expiresAt: result.expiresAt,
        maxViews: result.maxViews,
      });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : t('share.createFailed') });
    }
  }, [linkType, customHours, usePassword, password, maxViews, projectId, t]);

  const handleCopy = useCallback(async () => {
    const url = state.kind === 'created' ? state.shareUrl
      : state.kind === 'idle' && state.hasExisting ? state.shareUrl
      : null;
    if (!url) return;
    await copyToClipboard(url);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  }, [state]);

  const handleRevoke = useCallback(async () => {
    if (!confirm(t('share.confirmRevoke'))) return;
    setRevoking(true);
    try {
      await revokeShareLink(projectId);
      setState({ kind: 'idle', hasExisting: false, shareUrl: null, token: null });
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : t('share.revokeFailed') });
    } finally {
      setRevoking(false);
    }
  }, [projectId, t]);

  const handleClose = useCallback(() => {
    // Reset form state on close
    setLinkType('permanent');
    setCustomHours(24);
    setUsePassword(false);
    setPassword('');
    setMaxViews('');
    setEmbedTab('link');
    onClose();
  }, [onClose]);

  const getEmbedThemeParam = () => {
    if (embedTheme === 'auto') return '';
    return embedTheme;
  };

  const shareUrl = state.kind === 'created' ? state.shareUrl
    : state.kind === 'idle' && state.hasExisting ? state.shareUrl
    : null;

  const getEmbedUrl = () => {
    if (!shareUrl) return null;
    const themeParam = getEmbedThemeParam();
    const url = new URL(shareUrl, window.location.origin);
    url.searchParams.set('theme', themeParam || 'auto');
    return url.toString();
  };

  const embedUrl = getEmbedUrl();
  const embedThemeParam = getEmbedThemeParam();
  const embedCode = embedUrl
    ? `<iframe src="${embedUrl}" width="100%" height="600" style="border:none;border-radius:8px;" allow="fullscreen"></iframe>`
    : null;

  const handleCopyEmbed = useCallback(async () => {
    if (!embedCode) return;
    await copyToClipboard(embedCode);
    setCopyEmbedSuccess(true);
    setTimeout(() => setCopyEmbedSuccess(false), 2000);
  }, [embedCode]);

  if (!open) return null;

  const showForm = state.kind !== 'created' && !(state.kind === 'idle' && state.hasExisting);
  const showCreated = state.kind === 'created' || (state.kind === 'idle' && state.hasExisting);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="share-dialog-title">
      <div className="share-dialog" ref={focusTrapRef}>
        <header className="share-dialog-header">
          <h2 id="share-dialog-title">{t('share.title')}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={handleClose}
            aria-label={t('common.close')}
          >
            <Icon name="close" size={16} />
          </button>
        </header>

        <div className="share-dialog-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={embedTab === 'link'}
            className={`share-dialog-tab${embedTab === 'link' ? ' active' : ''}`}
            onClick={() => setEmbedTab('link')}
          >
            {t('share.tabLink')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={embedTab === 'embed'}
            className={`share-dialog-tab${embedTab === 'embed' ? ' active' : ''}`}
            onClick={() => setEmbedTab('embed')}
          >
            {t('share.tabEmbed')}
          </button>
        </div>

        {state.kind === 'error' && (
          <div className="share-dialog-error" role="alert">
            {state.message}
          </div>
        )}

        {embedTab === 'link' && showCreated && shareUrl && (
          <div className="share-dialog-result">
            <label className="share-dialog-label">{t('share.yourLink')}</label>
            <div className="share-dialog-link-row">
              <input
                type="text"
                className="share-dialog-link-input"
                value={shareUrl}
                readOnly
                aria-label={t('share.linkLabel')}
              />
              <button
                type="button"
                className="share-dialog-copy-btn"
                onClick={handleCopy}
                aria-label={t('share.copy')}
                aria-live="polite"
              >
                <Icon name={copySuccess ? 'check' : 'copy'} size={16} />
                {copySuccess ? t('share.copied') : t('share.copy')}
              </button>
            </div>
            {state.kind === 'idle' && state.hasExisting && (
              <div className="share-dialog-stats">
                {state.viewCount > 0 && (
                  <span>{t('share.views', { count: state.viewCount })}</span>
                )}
                {state.expiresAt && (
                  <span>{t('share.expiresAt', { time: new Date(state.expiresAt).toLocaleString() })}</span>
                )}
                {state.hasPassword && (
                  <span>{t('share.passwordProtected')}</span>
                )}
              </div>
            )}
          </div>
        )}

        {embedTab === 'embed' && embedCode && (
          <div className="share-dialog-embed">
            <p className="share-dialog-embed-desc">{t('share.embedDesc')}</p>

            <div className="share-dialog-embed-options">
              <div className="share-dialog-embed-option">
                <label className="share-dialog-label">{t('share.embedTheme')}</label>
                <div className="share-dialog-embed-theme-selector">
                  <button
                    type="button"
                    className={`share-dialog-embed-theme-btn${embedTheme === 'light' ? ' active' : ''}`}
                    onClick={() => setEmbedTheme('light')}
                  >
                    {t('share.embedLight')}
                  </button>
                  <button
                    type="button"
                    className={`share-dialog-embed-theme-btn${embedTheme === 'dark' ? ' active' : ''}`}
                    onClick={() => setEmbedTheme('dark')}
                  >
                    {t('share.embedDark')}
                  </button>
                  <button
                    type="button"
                    className={`share-dialog-embed-theme-btn${embedTheme === 'auto' ? ' active' : ''}`}
                    onClick={() => setEmbedTheme('auto')}
                  >
                    {t('share.embedAuto')}
                  </button>
                </div>
              </div>
            </div>

            <div className="share-dialog-embed-preview">
              <label className="share-dialog-label">{t('share.embedPreview')}</label>
              <iframe
                src={embedUrl || ''}
                title={t('share.embedPreview')}
                width="100%"
                height="200"
                style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}
                sandbox="allow-scripts allow-same-origin"
              />
            </div>
            <label className="share-dialog-label">{t('share.embedCode')}</label>
            <div className="share-dialog-embed-code-wrapper">
              <textarea
                className="share-dialog-embed-code"
                value={embedCode}
                readOnly
                rows={4}
                aria-label={t('share.embedCode')}
              />
              <button
                type="button"
                className="share-dialog-copy-btn share-dialog-embed-copy-btn"
                onClick={handleCopyEmbed}
                aria-label={t('share.copyEmbedCode')}
              >
                <Icon name={copyEmbedSuccess ? 'check' : 'copy'} size={16} />
                {copyEmbedSuccess ? t('share.copiedEmbedCode') : t('share.copyEmbedCode')}
              </button>
            </div>
          </div>
        )}

        {embedTab === 'embed' && !embedCode && showCreated && (
          <div className="share-dialog-embed-empty">
            <p>{t('share.embedCreateFirst')}</p>
          </div>
        )}

        {showForm && (
          <div className="share-dialog-form">
            <fieldset className="share-dialog-fieldset">
              <legend className="share-dialog-label">{t('share.linkType')}</legend>
              <div className="share-dialog-radio-group">
                <label className="share-dialog-radio">
                  <input
                    type="radio"
                    name="linkType"
                    value="permanent"
                    checked={linkType === 'permanent'}
                    onChange={() => setLinkType('permanent')}
                  />
                  {t('share.permanent')}
                </label>
                <label className="share-dialog-radio">
                  <input
                    type="radio"
                    name="linkType"
                    value="1hour"
                    checked={linkType === '1hour'}
                    onChange={() => setLinkType('1hour')}
                  />
                  {t('share.1hour')}
                </label>
                <label className="share-dialog-radio">
                  <input
                    type="radio"
                    name="linkType"
                    value="1day"
                    checked={linkType === '1day'}
                    onChange={() => setLinkType('1day')}
                  />
                  {t('share.1day')}
                </label>
                <label className="share-dialog-radio">
                  <input
                    type="radio"
                    name="linkType"
                    value="7day"
                    checked={linkType === '7day'}
                    onChange={() => setLinkType('7day')}
                  />
                  {t('share.7days')}
                </label>
                <label className="share-dialog-radio">
                  <input
                    type="radio"
                    name="linkType"
                    value="custom"
                    checked={linkType === 'custom'}
                    onChange={() => setLinkType('custom')}
                  />
                  {t('share.custom')}
                </label>
              </div>
              {linkType === 'custom' && (
                <div className="share-dialog-custom-expiry">
                  <label htmlFor="custom-hours">{t('share.hours')}</label>
                  <input
                    id="custom-hours"
                    type="number"
                    min="1"
                    max="8760"
                    value={customHours}
                    onChange={(e) => setCustomHours(parseInt(e.target.value, 10) || 24)}
                  />
                </div>
              )}
            </fieldset>

            <div className="share-dialog-field">
              <label className="share-dialog-checkbox">
                <input
                  type="checkbox"
                  checked={usePassword}
                  onChange={(e) => setUsePassword(e.target.checked)}
                />
                {t('share.passwordProtection')}
              </label>
              {usePassword && (
                <div className="share-dialog-password-input">
                  <input
                    id="share-password"
                    type="password"
                    placeholder={t('share.passwordPlaceholder')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={4}
                    aria-describedby="share-password-hint"
                  />
                  <span id="share-password-hint" className="sr-only">{t('share.passwordHint')}</span>
                </div>
              )}
            </div>

            <div className="share-dialog-field">
              <label htmlFor="max-views">{t('share.maxViews')}</label>
              <input
                id="max-views"
                type="number"
                min="1"
                placeholder={t('share.unlimited')}
                value={maxViews}
                onChange={(e) => setMaxViews(e.target.value)}
              />
              <span className="share-dialog-hint">{t('share.maxViewsHint')}</span>
            </div>
          </div>
        )}

        <footer className="share-dialog-footer">
          {showForm && (
            <>
              {state.kind === 'idle' && state.hasExisting && (
                <button
                  type="button"
                  className="share-dialog-revoke-btn"
                  onClick={handleRevoke}
                  disabled={revoking}
                >
                  {revoking ? t('share.revoking') : t('share.revoke')}
                </button>
              )}
              <button
                type="button"
                className="share-dialog-create-btn"
                onClick={handleCreate}
                disabled={state.kind === 'creating'}
              >
                {state.kind === 'creating' ? t('share.creating') : t('share.createLink')}
              </button>
            </>
          )}
          {showCreated && (
            <>
              <button
                type="button"
                className="share-dialog-secondary-btn"
                onClick={() => setState({ kind: 'idle', hasExisting: false, shareUrl: null, token: null })}
              >
                {t('share.newLink')}
              </button>
              <button
                type="button"
                className="share-dialog-create-btn"
                onClick={handleClose}
              >
                {t('common.close')}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
