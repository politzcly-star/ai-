type ChatRunChild = {
  stdout: {
    on(event: 'data', listener: (chunk: unknown) => void): unknown;
  };
  on(event: 'close', listener: () => void): unknown;
};

type StreamHandler = {
  feed(chunk: unknown): void;
  flush(): void;
};

type ChatRunAcpSession = {
  abort?: () => unknown;
  hasFatalError?: () => boolean;
} | null;

type ChatAgentDefinition = {
  id: string;
  eventParser?: string;
  streamFormat?: string;
  supportsImagePaths?: boolean;
};

type AttachChatRunStreamHandlersOptions = {
  UPLOAD_DIR: string;
  attachAcpSession(options: Record<string, unknown>): ChatRunAcpSession;
  attachPiRpcSession(options: Record<string, unknown>): ChatRunAcpSession;
  child: ChatRunChild;
  composed: string;
  createClaudeStreamHandler(onEvent: (event: unknown) => void): StreamHandler;
  createCopilotStreamHandler(onEvent: (event: unknown) => void): StreamHandler;
  createJsonEventStreamHandler(kind: string, onEvent: (event: unknown) => void): StreamHandler;
  createQoderStreamHandler(onEvent: (event: unknown) => void): StreamHandler;
  def: ChatAgentDefinition;
  effectiveCwd: string;
  mcpServers: unknown;
  noteAgentActivity(): void;
  safeImages: string[];
  safeModel: string | null | undefined;
  send(event: string, data: unknown): void;
  sendAgentEvent(event: unknown): void;
};

function readPayloadMessage(payload: unknown): unknown {
  return payload && typeof payload === 'object' && 'message' in payload
    ? (payload as { message?: unknown }).message
    : undefined;
}

export function attachChatRunStreamHandlers(
  options: AttachChatRunStreamHandlersOptions,
): {
  acpSession: ChatRunAcpSession;
  trackingSubstantiveOutput: boolean;
} {
  const {
    UPLOAD_DIR,
    attachAcpSession,
    attachPiRpcSession,
    child,
    composed,
    createClaudeStreamHandler,
    createCopilotStreamHandler,
    createJsonEventStreamHandler,
    createQoderStreamHandler,
    def,
    effectiveCwd,
    mcpServers,
    noteAgentActivity,
    safeImages,
    safeModel,
    send,
    sendAgentEvent,
  } = options;

  let acpSession: ChatRunAcpSession = null;
  let trackingSubstantiveOutput = false;

  if (def.streamFormat === 'claude-stream-json') {
    const claude = createClaudeStreamHandler((ev) => {
      noteAgentActivity();
      send('agent', ev);
    });
    child.stdout.on('data', (chunk) => claude.feed(chunk));
    child.on('close', () => claude.flush());
  } else if (def.streamFormat === 'qoder-stream-json') {
    trackingSubstantiveOutput = true;
    const qoder = createQoderStreamHandler(sendAgentEvent);
    child.stdout.on('data', (chunk) => qoder.feed(chunk));
    child.on('close', () => qoder.flush());
  } else if (def.streamFormat === 'copilot-stream-json') {
    const copilot = createCopilotStreamHandler((ev) => {
      noteAgentActivity();
      send('agent', ev);
    });
    child.stdout.on('data', (chunk) => copilot.feed(chunk));
    child.on('close', () => copilot.flush());
  } else if (def.streamFormat === 'pi-rpc') {
    trackingSubstantiveOutput = true;
    acpSession = attachPiRpcSession({
      child,
      prompt: composed,
      cwd: effectiveCwd,
      model: safeModel,
      send: (channel: string, payload: Record<string, unknown>) => {
        if (channel === 'agent') {
          sendAgentEvent(payload);
        } else if (channel === 'error') {
          sendAgentEvent({
            type: 'error',
            message: readPayloadMessage(payload) || 'Pi session error',
          });
        } else {
          noteAgentActivity();
          send(channel, payload);
        }
      },
      imagePaths: def.supportsImagePaths ? safeImages : [],
      uploadRoot: UPLOAD_DIR,
    });
  } else if (def.streamFormat === 'acp-json-rpc') {
    acpSession = attachAcpSession({
      child,
      prompt: composed,
      cwd: effectiveCwd,
      model: safeModel,
      mcpServers,
      send: (event: string, data: unknown) => {
        noteAgentActivity();
        send(event, data);
      },
    });
  } else if (def.streamFormat === 'json-event-stream') {
    trackingSubstantiveOutput = true;
    const handler = createJsonEventStreamHandler(
      def.eventParser || def.id,
      sendAgentEvent,
    );
    child.stdout.on('data', (chunk) => handler.feed(chunk));
    child.on('close', () => handler.flush());
  } else {
    child.stdout.on('data', (chunk) => {
      noteAgentActivity();
      send('stdout', { chunk });
    });
  }

  return { acpSession, trackingSubstantiveOutput };
}
