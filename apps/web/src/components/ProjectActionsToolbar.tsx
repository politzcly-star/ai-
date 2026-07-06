// Project-level action bar mounted between the AppChromeHeader and
// the chat-and-workspace split (#451). Hosts the new project-scoped
// actions ("Finalize design package"); per-file
// actions (Export PDF/PPTX/ZIP, Deploy) stay in the FileViewer share
// menu where they already live.
//
// The bar is intentionally thin: presentation, layout, and a couple
// of conditional flags. Behavior lives in ProjectView (handlers,
// hooks) and the per-button components.

import { useT } from '../i18n';
import { ExportButton } from './ExportButton';
import { FinalizeDesignButton } from './FinalizeDesignButton';
import { ShareButton } from './ShareButton';
import type { DesignMdState } from '../hooks/useDesignMdState';
import type { FinalizeStatus } from '../hooks/useFinalizeProject';

export interface ProjectActionsToolbarProps {
  designMdState: Pick<DesignMdState, 'exists' | 'isStale' | 'staleReason'>;
  finalizeStatus: FinalizeStatus;
  onFinalize: () => void;
  onCancelFinalize: () => void;
  onContinueInCli: () => void | Promise<void>;
  projectId: string;
  hidden?: boolean;
}

export function ProjectActionsToolbar({
  designMdState,
  finalizeStatus,
  onFinalize,
  onCancelFinalize,
  projectId,
  hidden,
}: ProjectActionsToolbarProps) {
  const t = useT();
  if (hidden) return null;
  return (
    <div
      className="project-actions-toolbar"
      role="toolbar"
      aria-label={t('project.actionsAria')}
    >
      <FinalizeDesignButton
        designMdState={designMdState}
        status={finalizeStatus}
        onFinalize={onFinalize}
        onCancel={onCancelFinalize}
      />
      <ShareButton projectId={projectId} />
      <ExportButton projectId={projectId} />
    </div>
  );
}
