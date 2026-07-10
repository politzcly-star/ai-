export type ChatRunClientType = 'desktop' | 'web';

export interface ResolveChatRunClientTypeInput {
  declaredClient?: unknown;
  userAgent?: unknown;
}

export function resolveChatRunClientType(input: ResolveChatRunClientTypeInput): ChatRunClientType {
  const declared = String(input.declaredClient ?? '').toLowerCase();
  if (declared === 'desktop' || declared === 'web') return declared;

  const ua = String(input.userAgent ?? '');
  return ua.includes('Electron/') ? 'desktop' : 'web';
}
