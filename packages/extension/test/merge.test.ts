import { describe, expect, it } from 'vitest';
import {
  createMemoryBodyStore,
  createRedactor,
  createSessionStore,
  DEFAULT_CLASSIFIERS,
  DEFAULT_REDACTION_RULES,
  type CapturedRequest,
} from '@netsift/core';
import { createMerger } from '../src/background/merge.ts';

const T0 = Date.parse('2026-11-28T02:41:07Z');
const ctx = { site: 'https://shop.example.com', tabId: 7 };

function req(overrides: Partial<CapturedRequest> = {}): CapturedRequest {
  return {
    url: 'https://shop.example.com/api/cart',
    method: 'GET',
    status: 200,
    statusText: 'OK',
    httpVersion: null,
    startedAt: T0,
    durationMs: 50,
    requestHeaders: [{ name: 'accept', value: '*/*' }],
    responseHeaders: [{ name: 'content-type', value: 'application/json' }],
    requestBody: null,
    responseBody: null,
    transferSize: null,
    resourceType: 'fetch',
    context: ctx,
    ...overrides,
  };
}

function setup() {
  let clock = T0;
  const timers: { fn: () => void; at: number; id: number }[] = [];
  let nextId = 0;
  const store = createSessionStore({
    bodyStore: createMemoryBodyStore(),
    redactor: createRedactor(DEFAULT_REDACTION_RULES),
    classifiers: DEFAULT_CLASSIFIERS,
    maxRequests: 100,
  });
  const errors: unknown[] = [];
  const merger = createMerger({
    store,
    waitMs: 3000,
    windowMs: 5000,
    now: () => clock,
    setTimeout: (fn, ms) => {
      const id = nextId++;
      timers.push({ fn, at: clock + ms, id });
      return id;
    },
    clearTimeout: (id) => {
      const index = timers.findIndex((t) => t.id === id);
      if (index !== -1) timers.splice(index, 1);
    },
    onError: (error) => errors.push(error),
  });
  const advance = async (ms: number) => {
    clock += ms;
    for (const timer of timers.filter((t) => t.at <= clock)) {
      timers.splice(timers.indexOf(timer), 1);
      timer.fn();
    }
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  return { store, merger, advance, errors };
}

const fullHeaders = {
  requestHeaders: [
    { name: 'accept', value: '*/*' },
    { name: 'cookie', value: 'session=abcdefghijklmnop' },
  ],
  responseHeaders: [
    { name: 'content-type', value: 'application/json' },
    { name: 'set-cookie', value: 'cart=42; Path=/' },
  ],
  httpVersion: 'HTTP/2',
};
const body = { mimeType: 'application/json', encoding: 'text' as const, content: '{"items":[]}' };

describe('merger', () => {
  it('stores page loads, images and scripts from Chrome right away', async () => {
    const { store, merger } = setup();
    await merger.chrome({ chromeType: 'image', request: req({ url: 'https://cdn.example.com/a.png', resourceType: 'image' }) });
    expect(store.list()).toHaveLength(1);
  });

  it('joins Chrome headers into the recorder copy when Chrome arrives first', async () => {
    const { store, merger, advance } = setup();
    await merger.chrome({ chromeType: 'xmlhttprequest', request: req({ ...fullHeaders, resourceType: 'xmlhttprequest' }) });
    expect(store.list()).toHaveLength(0);
    await merger.recorder({ key: '7:0:p1', state: 'complete', request: req({ responseBody: body, startedAt: T0 + 3 }) });
    await advance(5000);
    const [record] = store.list();
    expect(store.list()).toHaveLength(1);
    expect(record!.httpVersion).toBe('HTTP/2');
    expect(record!.responseHeaders.map((h) => h.name)).toContain('set-cookie');
    expect(record!.responseBody).not.toBeNull();
  });

  it('joins Chrome headers into the recorder copy when the recorder arrives first', async () => {
    const { store, merger } = setup();
    await merger.recorder({ key: '7:0:p1', state: 'complete', request: req({ responseBody: body }) });
    await merger.chrome({ chromeType: 'xmlhttprequest', request: req({ ...fullHeaders, startedAt: T0 + 2 }) });
    expect(store.list()).toHaveLength(1);
    expect(store.list()[0]!.requestHeaders.map((h) => h.name)).toContain('cookie');
  });

  it('stores a fetch alone when the recorder never reports it', async () => {
    const { store, merger, advance } = setup();
    await merger.chrome({ chromeType: 'xmlhttprequest', request: req() });
    await advance(2999);
    expect(store.list()).toHaveLength(0);
    await advance(1);
    expect(store.list()).toHaveLength(1);
  });

  it('keeps two identical calls apart when they are minutes apart', async () => {
    const { store, merger, advance } = setup();
    await merger.recorder({ key: '7:0:p1', state: 'complete', request: req() });
    await advance(60_000);
    await merger.chrome({ chromeType: 'xmlhttprequest', request: req({ startedAt: T0 + 60_000 }) });
    await advance(3000);
    expect(store.list()).toHaveLength(2);
  });

  it('updates one record as a stream grows, keeping Chrome headers on every snapshot', async () => {
    const { store, merger } = setup();
    const stream = (content: string) => ({ mimeType: 'text/event-stream', encoding: 'text' as const, content });
    await merger.recorder({ key: '7:0:s', state: 'streaming', request: req({ responseBody: stream('data: a\n\n') }) });
    await merger.chrome({ chromeType: 'xmlhttprequest', request: req(fullHeaders) });
    void merger.recorder({ key: '7:0:s', state: 'streaming', request: req({ responseBody: stream('data: a\n\ndata: b\n\n') }) });
    await merger.recorder({ key: '7:0:s', state: 'complete', request: req({ responseBody: stream('data: a\n\ndata: b\n\ndata: c\n\n') }) });
    expect(store.list()).toHaveLength(1);
    const [record] = store.list();
    expect(record!.state).toBe('complete');
    expect(record!.httpVersion).toBe('HTTP/2');
    expect((await store.getBody(record!.responseBody!))?.content).toContain('data: c');
  });

  it('shows a still-open stream again after the log is cleared', async () => {
    const { store, merger } = setup();
    await merger.recorder({ key: '7:0:s', state: 'streaming', request: req() });
    await store.clear();
    await merger.recorder({ key: '7:0:s', state: 'streaming', request: req() });
    expect(store.list()).toHaveLength(1);
  });

  it('does not join requests from different tabs', async () => {
    const { store, merger, advance } = setup();
    await merger.recorder({ key: '7:0:p1', state: 'complete', request: req() });
    await merger.chrome({ chromeType: 'xmlhttprequest', request: req({ context: { site: ctx.site, tabId: 8 } }) });
    await advance(3000);
    expect(store.list()).toHaveLength(2);
  });
});
