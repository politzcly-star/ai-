import type {
  AgentTestRequest,
  ConnectionTestProtocol,
  ConnectionTestResponse,
  ProviderTestRequest,
} from '@taolong/contracts/api/connectionTest';
import type {
  ProviderModelsRequest,
  ProviderModelsResponse,
} from '@taolong/contracts/api/providerModels';
import {
  getAgentDef as defaultGetAgentDef,
  isKnownModel as defaultIsKnownModel,
  sanitizeCustomModel as defaultSanitizeCustomModel,
} from '../../agents.js';
import {
  testAgentConnection as defaultTestAgentConnection,
  testProviderConnection as defaultTestProviderConnection,
} from '../../connectionTest.js';
import { listProviderModels as defaultListProviderModels } from '../../providerModels.js';

export type DiagnosticsInputError = {
  status: 400;
  code: 'BAD_REQUEST';
  message: string;
};

export type DiagnosticsOutcome<T> =
  | { status: 'ok'; result: T }
  | { status: 'error'; error: DiagnosticsInputError };

type ProviderModelsInput = ProviderModelsRequest & { signal?: AbortSignal };
type ProviderConnectionInput = ProviderTestRequest & { signal?: AbortSignal };
type AgentConnectionInput = AgentTestRequest & { signal?: AbortSignal };

type AgentDefinition = {
  id: string;
  name: string;
  reasoningOptions?: Array<{ id: string }>;
};

export interface ProviderDiagnosticsDeps {
  listProviderModels?: (
    input: ProviderModelsInput,
  ) => Promise<ProviderModelsResponse>;
  testProviderConnection?: (
    input: ProviderConnectionInput,
  ) => Promise<ConnectionTestResponse>;
  testAgentConnection?: (
    input: AgentConnectionInput,
  ) => Promise<ConnectionTestResponse>;
  getAgentDef?: (agentId: string) => AgentDefinition | null;
  isKnownModel?: (def: AgentDefinition, modelId: string) => boolean;
  sanitizeCustomModel?: (modelId: string) => string | null;
  now?: () => number;
}

const PROVIDER_PROTOCOLS: ConnectionTestProtocol[] = [
  'anthropic',
  'openai',
  'azure',
  'google',
  'ollama',
];

export const PROVIDER_PROTOCOL_ERROR =
  'protocol must be one of anthropic|openai|azure|google|ollama';

export const INVALID_CUSTOM_MODEL_DETAIL =
  'Invalid custom model id. Use a model id that starts with a letter or number and contains no spaces.';

export function isProviderProtocol(
  protocol: unknown,
): protocol is ConnectionTestProtocol {
  return (
    typeof protocol === 'string' &&
    PROVIDER_PROTOCOLS.includes(protocol as ConnectionTestProtocol)
  );
}

function badRequest(message: string): DiagnosticsInputError {
  return { status: 400, code: 'BAD_REQUEST', message };
}

function bodyRecord(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object'
    ? (body as Record<string, unknown>)
    : {};
}

function stringField(body: Record<string, unknown>, field: string): string | null {
  const value = body[field];
  return typeof value === 'string' ? value : null;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function providerModelDiscoveryInput(
  rawBody: unknown,
  signal?: AbortSignal,
): DiagnosticsOutcome<ProviderModelsInput> {
  const body = bodyRecord(rawBody);
  const protocol = body.protocol;
  if (!isProviderProtocol(protocol)) {
    return { status: 'error', error: badRequest(PROVIDER_PROTOCOL_ERROR) };
  }

  const baseUrl = stringField(body, 'baseUrl');
  const apiKey = stringField(body, 'apiKey');
  if (!baseUrl?.trim() || !apiKey?.trim()) {
    return {
      status: 'error',
      error: badRequest('baseUrl and apiKey are required'),
    };
  }

  return {
    status: 'ok',
    result: {
      protocol,
      baseUrl,
      apiKey,
      apiVersion: optionalString(body.apiVersion),
      signal,
    },
  };
}

function providerConnectionInput(
  rawBody: unknown,
  signal?: AbortSignal,
): DiagnosticsOutcome<ProviderConnectionInput> {
  const body = bodyRecord(rawBody);
  const protocol = body.protocol;
  if (!isProviderProtocol(protocol)) {
    return { status: 'error', error: badRequest(PROVIDER_PROTOCOL_ERROR) };
  }

  const baseUrl = stringField(body, 'baseUrl');
  const apiKey = stringField(body, 'apiKey');
  const model = stringField(body, 'model');
  if (!baseUrl?.trim() || !apiKey?.trim() || !model?.trim()) {
    return {
      status: 'error',
      error: badRequest('baseUrl, apiKey, and model are required'),
    };
  }

  return {
    status: 'ok',
    result: {
      protocol,
      baseUrl,
      apiKey,
      model,
      apiVersion: optionalString(body.apiVersion),
      signal,
    },
  };
}

function agentConnectionInput(
  rawBody: unknown,
  deps: Required<
    Pick<
      ProviderDiagnosticsDeps,
      'getAgentDef' | 'isKnownModel' | 'sanitizeCustomModel' | 'now'
    >
  >,
  signal?: AbortSignal,
): DiagnosticsOutcome<AgentConnectionInput | ConnectionTestResponse> {
  const body = bodyRecord(rawBody);
  const agentId = stringField(body, 'agentId');
  if (!agentId?.trim()) {
    return { status: 'error', error: badRequest('agentId is required') };
  }

  const def = deps.getAgentDef(agentId);
  const testStart = deps.now();
  const rawModel = stringField(body, 'model');
  const safeModel =
    def && rawModel != null
      ? deps.isKnownModel(def, rawModel)
        ? rawModel
        : deps.sanitizeCustomModel(rawModel)
      : undefined;

  if (def && rawModel != null && rawModel.trim() && !safeModel) {
    return {
      status: 'ok',
      result: {
        ok: false,
        kind: 'invalid_model_id',
        latencyMs: deps.now() - testStart,
        model: rawModel.trim(),
        agentName: def.name,
        detail: INVALID_CUSTOM_MODEL_DETAIL,
      },
    };
  }

  const rawReasoning = stringField(body, 'reasoning');
  const safeReasoning =
    def && rawReasoning != null && Array.isArray(def.reasoningOptions)
      ? (def.reasoningOptions.find((reasoning) => reasoning.id === rawReasoning)
          ?.id ?? undefined)
      : undefined;

  return {
    status: 'ok',
    result: {
      agentId,
      model: safeModel ?? undefined,
      reasoning: safeReasoning,
      agentCliEnv:
        body.agentCliEnv && typeof body.agentCliEnv === 'object'
          ? (body.agentCliEnv as AgentTestRequest['agentCliEnv'])
          : undefined,
      signal,
    },
  };
}

export async function runProviderModelDiscoveryDiagnostics(
  body: unknown,
  signal?: AbortSignal,
  deps: ProviderDiagnosticsDeps = {},
): Promise<DiagnosticsOutcome<ProviderModelsResponse>> {
  const input = providerModelDiscoveryInput(body, signal);
  if (input.status === 'error') return input;
  const listProviderModels = deps.listProviderModels ?? defaultListProviderModels;
  return {
    status: 'ok',
    result: await listProviderModels(input.result),
  };
}

export async function runProviderConnectionDiagnostics(
  body: unknown,
  signal?: AbortSignal,
  deps: ProviderDiagnosticsDeps = {},
): Promise<DiagnosticsOutcome<ConnectionTestResponse>> {
  const input = providerConnectionInput(body, signal);
  if (input.status === 'error') return input;
  const testProviderConnection =
    deps.testProviderConnection ?? defaultTestProviderConnection;
  return {
    status: 'ok',
    result: await testProviderConnection(input.result),
  };
}

export async function runAgentConnectionDiagnostics(
  body: unknown,
  signal?: AbortSignal,
  deps: ProviderDiagnosticsDeps = {},
): Promise<DiagnosticsOutcome<ConnectionTestResponse>> {
  const input = agentConnectionInput(
    body,
    {
      getAgentDef: deps.getAgentDef ?? defaultGetAgentDef,
      isKnownModel: deps.isKnownModel ?? defaultIsKnownModel,
      sanitizeCustomModel:
        deps.sanitizeCustomModel ?? defaultSanitizeCustomModel,
      now: deps.now ?? Date.now,
    },
    signal,
  );
  if (input.status === 'error') return input;
  if ('ok' in input.result) {
    return { status: 'ok', result: input.result };
  }

  const testAgentConnection = deps.testAgentConnection ?? defaultTestAgentConnection;
  return {
    status: 'ok',
    result: await testAgentConnection(input.result),
  };
}
