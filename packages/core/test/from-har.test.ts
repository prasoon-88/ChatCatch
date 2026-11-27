import { describe, expect, it } from 'vitest';
import { fromHarEntry, type HarEntry } from '../src/index.ts';

const entry = (overrides: Partial<HarEntry['response']> = {}): HarEntry => ({
  startedDateTime: '2026-11-28T02:41:07.120Z',
  time: 310.4,
  request: {
    method: 'post',
    url: 'https://shop.example.com/api/checkout',
    httpVersion: 'http/2.0',
    headers: [{ name: 'content-type', value: 'application/json' }],
    postData: { mimeType: 'application/json', text: '{"cartId":"c_77"}' },
  },
  response: {
    status: 500,
    statusText: 'Internal Server Error',
    headers: [{ name: 'content-type', value: 'application/json' }],
    content: { size: 40, mimeType: 'application/json', text: '{"error":"payment_provider_timeout"}' },
    _transferSize: 512,
    ...overrides,
  },
  _resourceType: 'fetch',
});

describe('fromHarEntry', () => {
  it('normalizes a HAR entry', () => {
    const result = fromHarEntry(entry());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      url: 'https://shop.example.com/api/checkout',
      method: 'POST',
      status: 500,
      httpVersion: 'http/2.0',
      startedAt: Date.parse('2026-11-28T02:41:07.120Z'),
      durationMs: 310.4,
      transferSize: 512,
      resourceType: 'fetch',
      requestBody: { mimeType: 'application/json', encoding: 'text', content: '{"cartId":"c_77"}' },
      responseBody: { mimeType: 'application/json', encoding: 'text', content: '{"error":"payment_provider_timeout"}' },
    });
  });

  it('uses the body passed by getContent and decodes base64 text as UTF-8', () => {
    const base64 = btoa(String.fromCharCode(...new TextEncoder().encode('{"city":"Kraków"}')));
    const result = fromHarEntry(entry(), { content: base64, encoding: 'base64' });
    expect(result.ok && result.value.responseBody).toEqual({ mimeType: 'application/json', encoding: 'text', content: '{"city":"Kraków"}' });
  });

  it('keeps binary bodies as base64', () => {
    const result = fromHarEntry(entry({ content: { mimeType: 'image/webp' } }), { content: 'UklGRg==', encoding: 'base64' });
    expect(result.ok && result.value.responseBody).toEqual({ mimeType: 'image/webp', encoding: 'base64', content: 'UklGRg==' });
  });

  it('treats an empty body as no body and an unknown transfer size as null', () => {
    const result = fromHarEntry(entry({ content: { mimeType: 'text/plain', text: '' }, _transferSize: -1 }));
    expect(result.ok && result.value.responseBody).toBeNull();
    expect(result.ok && result.value.transferSize).toBeNull();
  });

  it('returns an error for an entry with an invalid start time', () => {
    const result = fromHarEntry({ ...entry(), startedDateTime: 'yesterday' });
    expect(result).toEqual({ ok: false, error: { kind: 'invalid-har-entry', message: 'Invalid startedDateTime "yesterday".' } });
  });
});
