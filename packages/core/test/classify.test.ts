import { describe, expect, it } from 'vitest';
import { classify, DEFAULT_CLASSIFIERS, FALLBACK_KIND } from '../src/index.ts';
import { captured } from './helpers.ts';

const kindOf = (overrides: Parameters<typeof captured>[0]) => classify(captured(overrides), DEFAULT_CLASSIFIERS);
const response = (mimeType: string) => ({ responseBody: { mimeType, encoding: 'text' as const, content: 'x' } });

describe('classify', () => {
  it('detects GraphQL by path and by request body', () => {
    expect(kindOf({ url: 'https://api.example.com/graphql' })).toBe('graphql');
    expect(
      kindOf({
        url: 'https://api.example.com/api',
        requestBody: { mimeType: 'application/json', encoding: 'text', content: '{"query":"mutation AddToCart { x }"}' },
      }),
    ).toBe('graphql');
  });

  it('detects event streams, WebSockets and common content types', () => {
    expect(kindOf(response('text/event-stream'))).toBe('stream');
    expect(kindOf({ status: 101, url: 'wss://ws.example.com/socket', responseBody: null })).toBe('websocket');
    expect(kindOf(response('application/json; charset=utf-8'))).toBe('json');
    expect(kindOf(response('application/problem+json'))).toBe('json');
    expect(kindOf(response('image/webp'))).toBe('image');
    expect(kindOf(response('text/html'))).toBe('html');
  });

  it('falls back to the content-type header, then to "other"', () => {
    expect(kindOf({ responseBody: null, responseHeaders: [{ name: 'Content-Type', value: 'text/css' }] })).toBe('stylesheet');
    expect(kindOf({ responseBody: null, responseHeaders: [] })).toBe(FALLBACK_KIND);
  });
});
