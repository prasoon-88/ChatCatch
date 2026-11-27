/** API formats PromptLens understands. Each one has an adapter in `@promptlens/core`. */
export const PROVIDER_FORMATS = {
  openaiChat: { id: 'openai-chat', label: 'OpenAI Chat Completions' },
  openaiResponses: { id: 'openai-responses', label: 'OpenAI Responses' },
  anthropicMessages: { id: 'anthropic-messages', label: 'Anthropic Messages' },
} as const;

export type ProviderFormatId =
  (typeof PROVIDER_FORMATS)[keyof typeof PROVIDER_FORMATS]['id'];
