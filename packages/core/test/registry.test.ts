import { describe, expect, it } from 'vitest';
import { PROVIDER_FORMATS } from '@promptlens/constants';
import { createRegistry, type CapturedRequest, type ProviderAdapter } from '../src/index.ts';

const request = (url: string): CapturedRequest => ({
  url,
  method: 'POST',
  requestHeaders: {},
  requestBody: '{}',
  status: 200,
  responseHeaders: {},
  responseBody: '{}',
  startedAt: '2026-11-27T00:00:00.000Z',
  durationMs: 10,
});

const adapter = (format: ProviderAdapter['format'], path: string): ProviderAdapter => ({
  format,
  matches: (req) => req.url.endsWith(path),
  parse: () => ({ messages: [], warnings: [] }),
});

describe('createRegistry', () => {
  const chat = adapter(PROVIDER_FORMATS.openaiChat.id, '/chat/completions');
  const messages = adapter(PROVIDER_FORMATS.anthropicMessages.id, '/v1/messages');
  const registry = createRegistry([chat, messages]);

  it('returns the adapter that matches the request', () => {
    expect(registry.find(request('https://api.anthropic.com/v1/messages'))).toBe(messages);
    expect(registry.find(request('https://api.openai.com/v1/chat/completions'))).toBe(chat);
  });

  it('returns null for traffic no adapter recognizes', () => {
    expect(registry.find(request('https://example.com/api/users'))).toBeNull();
  });

  it('refuses two adapters for the same format', () => {
    expect(() => createRegistry([chat, chat])).toThrow(/openai-chat/);
  });
});
