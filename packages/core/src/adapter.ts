import type { ProviderFormatId } from '@promptlens/constants';
import type { CapturedRequest, Message } from './model.ts';

export interface ParseResult {
  model?: string;
  messages: Message[];
  warnings: string[];
}

/** One API format. Adding a provider means implementing this and registering it. */
export interface ProviderAdapter {
  format: ProviderFormatId;
  matches(request: CapturedRequest): boolean;
  parse(request: CapturedRequest): ParseResult;
}
