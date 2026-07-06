import { useState } from 'react';
import { useT } from '../i18n';
import { Icon } from './Icon';
import { ShareDialog } from './ShareDialog';

interface ShareButtonProps {
  projectId: string;
}

export function ShareButton({ projectId }: ShareButtonProps) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="toolbar-btn"
        onClick={() => setOpen(true)}
        aria-label={t('share.title')}
        title={t('common.share')}
      >
        <Icon name="share" size={16} />
        <span>{t('common.share')}</span>
      </button>
      <ShareDialog
        open={open}
        projectId={projectId}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
