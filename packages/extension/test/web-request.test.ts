import { describe, expect, it } from 'vitest';
import { createWebRequestCollector } from '../src/background/web-request.ts';

const ctx = { site: 'https://shop.example.com', tabId: 3 };

describe('web request collector', () => {
  it('builds a request from start, headers and end', () => {
    const c = createWebRequestCollector();
    c.start({ requestId: '1', url: 'https://shop.example.com/logo.png', method: 'get', type: 'image', tabId: 3, timeStamp: 1000 });
    c.headers({ requestId: '1', requestHeaders: [{ name: 'Cookie', value: 'a=b' }] });
    const done = c.end(
      { requestId: '1', timeStamp: 1042, statusCode: 200, statusLine: 'HTTP/1.1 200 OK', responseHeaders: [{ name: 'Content-Type', value: 'image/png' }] },
      ctx,
    );
    expect(done).toEqual({
      chromeType: 'image',
      request: {
        url: 'https://shop.example.com/logo.png',
        method: 'GET',
        status: 200,
        statusText: 'OK',
        httpVersion: 'HTTP/1.1',
        startedAt: 1000,
        durationMs: 42,
        requestHeaders: [{ name: 'Cookie', value: 'a=b' }],
        responseHeaders: [{ name: 'Content-Type', value: 'image/png' }],
        requestBody: null,
        responseBody: null,
        transferSize: null,
        resourceType: 'image',
        context: ctx,
      },
    });
    expect(c.size()).toBe(0);
  });

  it('records errors, cache hits and form bodies', () => {
    const c = createWebRequestCollector();
    c.start({ requestId: '2', url: 'https://x.example/a', method: 'POST', type: 'main_frame', tabId: 3, timeStamp: 0, requestBody: { formData: { q: ['desk lamp'], page: ['2'] } } });
    const failed = c.end({ requestId: '2', timeStamp: 5, error: 'net::ERR_NAME_NOT_RESOLVED' }, ctx)!;
    expect(failed.request).toMatchObject({ status: 0, statusText: 'net::ERR_NAME_NOT_RESOLVED', resourceType: 'document' });
    expect(failed.request.requestBody).toEqual({ mimeType: 'application/x-www-form-urlencoded', encoding: 'text', content: 'q=desk+lamp&page=2' });

    c.start({ requestId: '3', url: 'https://x.example/b.js', method: 'GET', type: 'script', tabId: 3, timeStamp: 0 });
    const cached = c.end({ requestId: '3', timeStamp: 1, statusCode: 200, statusLine: 'HTTP/1.1 200', fromCache: true }, ctx)!;
    expect(cached.request.statusText).toBe('200 (from cache)');
  });

  it('decodes raw JSON bodies and ignores ends without a start', () => {
    const c = createWebRequestCollector();
    const bytes = new TextEncoder().encode('{"a":1}').buffer as ArrayBuffer;
    c.start({ requestId: '4', url: 'https://x.example/api', method: 'POST', type: 'xmlhttprequest', tabId: 3, timeStamp: 0, requestBody: { raw: [{ bytes }] } });
    c.headers({ requestId: '4', requestHeaders: [{ name: 'content-type', value: 'application/json' }] });
    expect(c.end({ requestId: '4', timeStamp: 1, statusCode: 204 }, ctx)!.request.requestBody?.content).toBe('{"a":1}');
    expect(c.end({ requestId: 'nope', timeStamp: 1 }, ctx)).toBeNull();
  });

  it('forgets the oldest unfinished request beyond the cap', () => {
    const c = createWebRequestCollector(2);
    for (const id of ['a', 'b', 'c']) c.start({ requestId: id, url: 'https://x.example/', method: 'GET', type: 'other', tabId: 1, timeStamp: 0 });
    expect(c.size()).toBe(2);
    expect(c.end({ requestId: 'a', timeStamp: 1, statusCode: 200 }, ctx)).toBeNull();
  });
});
