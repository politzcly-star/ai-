import type {
  MintToolTokenOptions,
  ToolEndpoint,
  ToolOperation,
  ToolTokenGrant,
  ToolTokenRevocationReason,
} from '../../tool-tokens.js';

export interface ChatToolTokenRegistry {
  mint(options: MintToolTokenOptions): ToolTokenGrant;
  revokeToken(token: string | null | undefined, reason?: ToolTokenRevocationReason): boolean;
}

export interface ChatToolTokenLifecycleInput {
  cwd: string | null | undefined;
  projectId: unknown;
  runId: string;
  toolTokenRegistry: ChatToolTokenRegistry;
  allowedEndpoints: readonly ToolEndpoint[];
  allowedOperations: readonly ToolOperation[];
}

export interface ChatToolTokenLifecycle {
  grant: ToolTokenGrant | null;
  revoke(reason: ToolTokenRevocationReason): void;
}

export function createChatToolTokenLifecycle({
  cwd,
  projectId,
  runId,
  toolTokenRegistry,
  allowedEndpoints,
  allowedOperations,
}: ChatToolTokenLifecycleInput): ChatToolTokenLifecycle {
  const grant =
    cwd && typeof projectId === 'string' && projectId
      ? toolTokenRegistry.mint({
          runId,
          projectId,
          allowedEndpoints,
          allowedOperations,
        })
      : null;
  let revoked = false;
  return {
    grant,
    revoke(reason: ToolTokenRevocationReason): void {
      if (revoked || !grant) return;
      revoked = true;
      toolTokenRegistry.revokeToken(grant.token, reason);
    },
  };
}
