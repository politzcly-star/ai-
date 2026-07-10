export type ProxyMessageRole = 'system' | 'user' | 'assistant' | 'tool';

export interface ProxyMessage {
  role: ProxyMessageRole;
  content: string;
}

export type SharedAiProvider = 'openai' | 'anthropic' | 'azure' | 'google' | 'ollama';

export type ProxyConfigResponse =
  | {
      enabled: false;
      provider?: never;
      model?: never;
    }
  | {
      enabled: true;
      provider: SharedAiProvider;
      model: string;
    };

export interface ProxyStreamRequest {
  systemPrompt?: string;
  messages: ProxyMessage[];
  // Caps the upstream completion length. Defaults to 8192 when unset so
  // pre-existing clients keep their old behavior.
  maxTokens?: number;
  // Azure OpenAI only. Defaults at the daemon when omitted.
  apiVersion?: string;
  // Transitional web compatibility/display field. Current daemon proxy routes
  // use the admin DB model instead of trusting request body model/baseUrl/apiKey.
  model?: string;
}

export interface LegacyByokProxyStreamRequest extends ProxyStreamRequest {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface ProxyStreamStartPayload {
  model?: string;
}

export interface ProxyStreamDeltaPayload {
  delta: string;
}

export interface ProxyStreamEndPayload {
  code?: number;
}
