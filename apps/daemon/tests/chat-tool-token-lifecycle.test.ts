import { describe, expect, it, vi } from 'vitest';

import { createChatToolTokenLifecycle } from '../src/ai/chat/tool-token-lifecycle.js';
import { CHAT_TOOL_ENDPOINTS, CHAT_TOOL_OPERATIONS } from '../src/tool-tokens.js';

function createRegistry() {
  return {
    mint: vi.fn(() => ({
      token: 'tok_1',
      runId: 'run_1',
      projectId: 'proj_1',
      allowedEndpoints: [...CHAT_TOOL_ENDPOINTS],
      allowedOperations: [...CHAT_TOOL_OPERATIONS],
      issuedAt: '2026-07-07T00:00:00.000Z',
      expiresAt: '2026-07-07T00:15:00.000Z',
    })),
    revokeToken: vi.fn(() => true),
  };
}

describe('createChatToolTokenLifecycle', () => {
  it('mints a run-scoped tool token when cwd and projectId are present', () => {
    const registry = createRegistry();

    const lifecycle = createChatToolTokenLifecycle({
      cwd: '/project/proj_1',
      projectId: 'proj_1',
      runId: 'run_1',
      toolTokenRegistry: registry,
      allowedEndpoints: CHAT_TOOL_ENDPOINTS,
      allowedOperations: CHAT_TOOL_OPERATIONS,
    });

    expect(registry.mint).toHaveBeenCalledWith({
      runId: 'run_1',
      projectId: 'proj_1',
      allowedEndpoints: CHAT_TOOL_ENDPOINTS,
      allowedOperations: CHAT_TOOL_OPERATIONS,
    });
    expect(lifecycle.grant?.token).toBe('tok_1');
  });

  it('does not mint when cwd is absent', () => {
    const registry = createRegistry();

    const lifecycle = createChatToolTokenLifecycle({
      cwd: null,
      projectId: 'proj_1',
      runId: 'run_1',
      toolTokenRegistry: registry,
      allowedEndpoints: CHAT_TOOL_ENDPOINTS,
      allowedOperations: CHAT_TOOL_OPERATIONS,
    });

    expect(registry.mint).not.toHaveBeenCalled();
    expect(lifecycle.grant).toBeNull();
  });

  it('does not mint when projectId is missing or not a string', () => {
    const missingRegistry = createRegistry();
    const numericRegistry = createRegistry();

    expect(
      createChatToolTokenLifecycle({
        cwd: '/project/proj_1',
        projectId: '',
        runId: 'run_1',
        toolTokenRegistry: missingRegistry,
        allowedEndpoints: CHAT_TOOL_ENDPOINTS,
        allowedOperations: CHAT_TOOL_OPERATIONS,
      }).grant,
    ).toBeNull();
    expect(
      createChatToolTokenLifecycle({
        cwd: '/project/proj_1',
        projectId: 123,
        runId: 'run_1',
        toolTokenRegistry: numericRegistry,
        allowedEndpoints: CHAT_TOOL_ENDPOINTS,
        allowedOperations: CHAT_TOOL_OPERATIONS,
      }).grant,
    ).toBeNull();
    expect(missingRegistry.mint).not.toHaveBeenCalled();
    expect(numericRegistry.mint).not.toHaveBeenCalled();
  });

  it('revokes the minted token once with the first reason', () => {
    const registry = createRegistry();
    const lifecycle = createChatToolTokenLifecycle({
      cwd: '/project/proj_1',
      projectId: 'proj_1',
      runId: 'run_1',
      toolTokenRegistry: registry,
      allowedEndpoints: CHAT_TOOL_ENDPOINTS,
      allowedOperations: CHAT_TOOL_OPERATIONS,
    });

    lifecycle.revoke('child_exit');
    lifecycle.revoke('manual');

    expect(registry.revokeToken).toHaveBeenCalledTimes(1);
    expect(registry.revokeToken).toHaveBeenCalledWith('tok_1', 'child_exit');
  });

  it('does not revoke when no token was minted', () => {
    const registry = createRegistry();
    const lifecycle = createChatToolTokenLifecycle({
      cwd: null,
      projectId: 'proj_1',
      runId: 'run_1',
      toolTokenRegistry: registry,
      allowedEndpoints: CHAT_TOOL_ENDPOINTS,
      allowedOperations: CHAT_TOOL_OPERATIONS,
    });

    lifecycle.revoke('child_exit');

    expect(registry.revokeToken).not.toHaveBeenCalled();
  });
});
