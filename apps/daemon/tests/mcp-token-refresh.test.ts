import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { OAuthTokenResponse } from '../src/mcp-oauth.js';
import type { StoredMcpToken } from '../src/mcp-tokens.js';

const mocks = vi.hoisted(() => ({
  refreshAccessToken: vi.fn(),
  setToken: vi.fn(),
}));

vi.mock('../src/mcp-oauth.js', () => ({
  refreshAccessToken: mocks.refreshAccessToken,
}));

vi.mock('../src/mcp-tokens.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/mcp-tokens.js')>();
  return {
    ...actual,
    setToken: mocks.setToken,
  };
});

import { refreshAndPersistToken } from '../src/mcp-token-refresh.js';

const currentToken = (overrides: Partial<StoredMcpToken> = {}): StoredMcpToken => ({
  accessToken: 'old-access',
  refreshToken: 'old-refresh',
  tokenType: 'Bearer',
  scope: 'read write',
  savedAt: 1,
  tokenEndpoint: 'https://auth.example.test/token',
  clientId: 'client-1',
  clientSecret: 'client-secret-1',
  authServerIssuer: 'https://auth.example.test',
  redirectUri: 'https://app.example.test/api/mcp/oauth/callback',
  resourceUrl: 'https://mcp.example.test/mcp',
  ...overrides,
});

describe('refreshAndPersistToken', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-07T00:00:00.000Z'));
    mocks.refreshAccessToken.mockReset();
    mocks.setToken.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns null and does not refresh when refresh context is missing', async () => {
    await expect(
      refreshAndPersistToken('data-dir', 'github', currentToken({ refreshToken: undefined })),
    ).resolves.toBeNull();
    await expect(
      refreshAndPersistToken('data-dir', 'github', currentToken({ tokenEndpoint: undefined })),
    ).resolves.toBeNull();
    await expect(
      refreshAndPersistToken('data-dir', 'github', currentToken({ clientId: undefined })),
    ).resolves.toBeNull();

    expect(mocks.refreshAccessToken).not.toHaveBeenCalled();
    expect(mocks.setToken).not.toHaveBeenCalled();
  });

  it('refreshes, preserves OAuth context, and persists the stored token shape', async () => {
    const tokenResp: OAuthTokenResponse = {
      access_token: 'new-access',
      token_type: 'Bearer',
      refresh_token: 'new-refresh',
      scope: 'read',
      expires_in: 3600,
    };
    mocks.refreshAccessToken.mockResolvedValue(tokenResp);

    const out = await refreshAndPersistToken('data-dir', 'github', currentToken());

    const expected: StoredMcpToken = {
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      tokenType: 'Bearer',
      scope: 'read',
      expiresAt: Date.parse('2026-07-07T01:00:00.000Z'),
      savedAt: Date.parse('2026-07-07T00:00:00.000Z'),
      tokenEndpoint: 'https://auth.example.test/token',
      clientId: 'client-1',
      clientSecret: 'client-secret-1',
      authServerIssuer: 'https://auth.example.test',
      redirectUri: 'https://app.example.test/api/mcp/oauth/callback',
      resourceUrl: 'https://mcp.example.test/mcp',
    };

    expect(mocks.refreshAccessToken).toHaveBeenCalledWith({
      tokenEndpoint: 'https://auth.example.test/token',
      clientId: 'client-1',
      clientSecret: 'client-secret-1',
      refreshToken: 'old-refresh',
      scope: 'read write',
      resource: 'https://mcp.example.test/mcp',
    });
    expect(mocks.setToken).toHaveBeenCalledWith('data-dir', 'github', expected);
    expect(out).toEqual(expected);
  });

  it('keeps the current refresh token when the server does not rotate it', async () => {
    mocks.refreshAccessToken.mockResolvedValue({
      access_token: 'new-access',
    } satisfies OAuthTokenResponse);

    const out = await refreshAndPersistToken('data-dir', 'github', currentToken());

    expect(out?.refreshToken).toBe('old-refresh');
    expect(out?.tokenType).toBe('Bearer');
    expect(out?.scope).toBe('read write');
    expect(out?.expiresAt).toBeUndefined();
    expect(mocks.setToken).toHaveBeenCalledWith(
      'data-dir',
      'github',
      expect.objectContaining({
        accessToken: 'new-access',
        refreshToken: 'old-refresh',
      }),
    );
  });
});
