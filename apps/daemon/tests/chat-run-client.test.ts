import { describe, expect, it } from 'vitest';

import { resolveChatRunClientType } from '../src/ai/chat/chat-run-client.js';

describe('resolveChatRunClientType', () => {
  it.each([
    ['desktop', 'desktop'],
    ['DESKTOP', 'desktop'],
    ['web', 'web'],
    ['WEB', 'web'],
  ] as const)('uses declared client %s after lowercasing', (declaredClient, expected) => {
    expect(resolveChatRunClientType({
      declaredClient,
      userAgent: 'Mozilla/5.0',
    })).toBe(expected);
  });

  it.each([
    [' desktop ', 'Mozilla/5.0', 'web'],
    ['mobile', 'OpenDesign Electron/1.0', 'desktop'],
    ['', 'OpenDesign Electron/1.0', 'desktop'],
    [undefined, 'Mozilla/5.0', 'web'],
    [null, '', 'web'],
  ] as const)('falls back for declared client %s', (declaredClient, userAgent, expected) => {
    expect(resolveChatRunClientType({ declaredClient, userAgent })).toBe(expected);
  });

  it('matches Electron user agents by exact substring', () => {
    expect(resolveChatRunClientType({
      declaredClient: 'unknown',
      userAgent: 'Mozilla/5.0 electron/1.0',
    })).toBe('web');
  });
});
