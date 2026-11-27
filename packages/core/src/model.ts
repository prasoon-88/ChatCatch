import type { ProviderFormatId } from '@promptlens/constants';

/** The one normalized shape every adapter produces and every view reads. */
export type Role = 'system' | 'user' | 'assistant' | 'tool';

export interface ToolCall {
  id: string;
  name: string;
  /** Raw arguments as sent, usually a JSON string. */
  arguments: string;
}

export interface Message {
  role: Role;
  content: string;
  toolCalls?: ToolCall[];
  /** Set on `tool` messages: the call this result answers. */
  toolCallId?: string;
}

export interface Conversation {
  id: string;
  format: ProviderFormatId;
  url: string;
  model?: string;
  status: number;
  streamed: boolean;
  startedAt: string;
  durationMs: number;
  messages: Message[];
  /** Problems found while parsing (for example a cut-off stream). Always shown to the user. */
  warnings: string[];
}

/** A finished network request as Capture hands it to the core. */
export interface CapturedRequest {
  url: string;
  method: string;
  requestHeaders: Record<string, string>;
  requestBody: string | null;
  status: number;
  responseHeaders: Record<string, string>;
  responseBody: string;
  startedAt: string;
  durationMs: number;
}
