export interface ChatAgentOptions {
  model: string | null;
  reasoning: string | null;
}

export interface ChatAgentDefinitionForOptions {
  reasoningOptions?: unknown;
}

export interface ResolveChatAgentOptionsInput<
  TDef extends ChatAgentDefinitionForOptions,
> {
  def: TDef;
  model: unknown;
  reasoning: unknown;
  isKnownModel(def: TDef, modelId: string): boolean;
  sanitizeCustomModel(modelId: string): string | null;
}

export function resolveChatAgentOptions<
  TDef extends ChatAgentDefinitionForOptions,
>({
  def,
  model,
  reasoning,
  isKnownModel,
  sanitizeCustomModel,
}: ResolveChatAgentOptionsInput<TDef>): ChatAgentOptions {
  const safeModel =
    typeof model === 'string'
      ? isKnownModel(def, model)
        ? model
        : sanitizeCustomModel(model)
      : null;
  const safeReasoning =
    typeof reasoning === 'string' && Array.isArray(def.reasoningOptions)
      ? (def.reasoningOptions.find((r) => r.id === reasoning)?.id ?? null)
      : null;
  return { model: safeModel, reasoning: safeReasoning };
}
