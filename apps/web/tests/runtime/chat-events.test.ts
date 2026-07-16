import { describe, expect, it } from 'vitest';
import { appendErrorStatusEvent } from '../../src/runtime/chat-events';
import type { ChatMessage } from '../../src/types';

describe('appendErrorStatusEvent', () => {
  it('fails closed when a legacy message has non-array events', () => {
    const message = {
      id: 'assistant-1',
      role: 'assistant',
      content: '',
      events: { kind: 'status', label: 'old' },
    } as unknown as ChatMessage;

    expect(appendErrorStatusEvent(message, 'generation failed').events).toEqual([
      { kind: 'status', label: 'error', detail: 'generation failed' },
    ]);
  });
});
