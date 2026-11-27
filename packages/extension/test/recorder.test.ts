import { describe, expect, it } from 'vitest';
import { installRecorder, type RecorderGlobals } from '../src/capture/recorder.ts';
import type { RecorderMessage } from '../src/capture/protocol.ts';

const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const PAGE = 'https://shop.example.com/checkout';

type RequestMessage = Extract<RecorderMessage, { kind: 'request' }>;

function setup(globals: Partial<RecorderGlobals>) {
  const messages: RecorderMessage[] = [];
  const g: RecorderGlobals = { location: { href: PAGE }, ...globals };
  installRecorder(g, (message) => messages.push(message), { flushMs: 1 });
  const requests = () => messages.filter((m): m is RequestMessage => m.kind === 'request');
  const last = () => requests().at(-1)!;
  return { g, messages, requests, last };
}

describe('recorder: fetch', () => {
  it('returns the exact response the page asked for and records a clone of it', async () => {
    const response = new Response('{"items":[1,2]}', { status: 200, headers: { 'content-type': 'application/json' } });
    const { g, last } = setup({ fetch: async () => response });
    const got = await g.fetch!('/api/cart', { method: 'post', body: '{"sku":"A1"}', headers: { 'content-type': 'application/json' } });
    expect(got).toBe(response);
    expect(await got.json()).toEqual({ items: [1, 2] }); // the page can still read its body
    await wait();
    expect(last()).toMatchObject({
      source: 'fetch',
      state: 'complete',
      truncated: false,
      request: {
        url: 'https://shop.example.com/api/cart',
        method: 'POST',
        status: 200,
        requestBody: { mimeType: 'application/json', encoding: 'text', content: '{"sku":"A1"}' },
        responseBody: { mimeType: 'application/json', encoding: 'text', content: '{"items":[1,2]}' },
        resourceType: 'fetch',
      },
    });
  });

  it('passes the original arguments and this through untouched', async () => {
    const calls: unknown[][] = [];
    const original = function (this: unknown, ...args: unknown[]) {
      calls.push([this, ...args]);
      return Promise.resolve(new Response('ok'));
    } as unknown as typeof fetch;
    const { g } = setup({ fetch: original });
    const init = { method: 'GET' };
    const self = { marker: true };
    await g.fetch!.call(self, 'https://a.example/x', init);
    expect(calls).toEqual([[self, 'https://a.example/x', init]]);
  });

  it('rethrows the same network error and records a failed request', async () => {
    const error = new TypeError('Failed to fetch');
    const { g, last } = setup({ fetch: async () => Promise.reject(error) });
    await expect(g.fetch!('https://api.example.com/down')).rejects.toBe(error);
    await wait();
    expect(last()).toMatchObject({ state: 'failed', request: { status: 0, statusText: 'TypeError: Failed to fetch' } });
  });

  it('reads a Request object body from a clone, leaving the original usable by fetch', async () => {
    let seenBody = '';
    const { g, last } = setup({
      fetch: async (input) => {
        seenBody = await (input as Request).text();
        return new Response('done');
      },
    });
    await g.fetch!(new Request('https://api.example.com/items', { method: 'PUT', body: 'name=lamp', headers: { 'content-type': 'text/plain' } }));
    await wait();
    expect(seenBody).toBe('name=lamp');
    expect(last().request.requestBody?.content).toBe('name=lamp');
  });

  it('streams event-stream responses: snapshots while open, then complete', async () => {
    let push!: (text: string) => void;
    let end!: () => void;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const enc = new TextEncoder();
        push = (text) => controller.enqueue(enc.encode(text));
        end = () => controller.close();
      },
    });
    const response = new Response(stream, { headers: { 'content-type': 'text/event-stream' } });
    const { g, requests, last } = setup({ fetch: async () => response });
    const got = await g.fetch!('https://api.example.com/v1/chat', { method: 'POST' });
    const pageReader = got.body!.getReader(); // the page reads its own copy at the same time
    push('data: {"delta":"Hel"}\n\n');
    await wait();
    expect(last().state).toBe('streaming');
    expect(last().request.responseBody?.content).toContain('Hel');
    push('data: {"delta":"lo"}\n\n');
    end();
    await wait();
    expect(last()).toMatchObject({ state: 'complete' });
    expect(last().request.responseBody?.content).toBe('data: {"delta":"Hel"}\n\ndata: {"delta":"lo"}\n\n');
    expect(new Set(requests().map((m) => m.id)).size).toBe(1);
    expect((await pageReader.read()).done).toBe(false);
  });

  it('records binary bodies as base64 and cuts bodies over the limit', async () => {
    const messages: RecorderMessage[] = [];
    const g: RecorderGlobals = {
      location: { href: PAGE },
      fetch: async (input) =>
        String(input).endsWith('.png')
          ? new Response(new Uint8Array([137, 80, 78, 71]), { headers: { 'content-type': 'image/png' } })
          : new Response('x'.repeat(50), { headers: { 'content-type': 'text/plain' } }),
    };
    installRecorder(g, (m) => messages.push(m), { flushMs: 1, maxBodyBytes: 10 });
    await g.fetch!('/logo.png');
    await g.fetch!('/big.txt');
    await wait();
    const [png, big] = messages as RequestMessage[];
    expect(png!.request.responseBody).toEqual({ mimeType: 'image/png', encoding: 'base64', content: 'iVBORw==' });
    expect(big!.truncated).toBe(true);
    expect(big!.request.responseBody?.content).toBe('x'.repeat(10));
  });

  it('keeps fetch looking native and installs only once', async () => {
    const original = async () => new Response('');
    const { g, messages } = setup({ fetch: original as unknown as typeof fetch });
    expect(Function.prototype.toString.call(g.fetch)).toContain('[native code]');
    expect(installRecorder(g, (m) => messages.push(m))).toBe(false);
    await g.fetch!('/once');
    await wait();
    expect(messages).toHaveLength(1);
  });

  it('reports its own failures instead of throwing into the page', async () => {
    const messages: RecorderMessage[] = [];
    const g: RecorderGlobals = { location: { href: PAGE }, fetch: async () => new Response('fine') };
    installRecorder(
      g,
      (m) => {
        messages.push(m);
        if (m.kind === 'request') throw new Error('bridge is gone');
      },
      { flushMs: 1 },
    );
    const response = await g.fetch!('/still-works');
    expect(await response.text()).toBe('fine');
    await wait();
    expect(messages.at(-1)).toMatchObject({ kind: 'recorder-error', message: 'bridge is gone' });
  });
});

class FakeXhr extends EventTarget {
  static next: { status: number; body: string; headers: string; type?: XMLHttpRequestResponseType } = {
    status: 200,
    body: '',
    headers: '',
  };
  status = 0;
  statusText = '';
  responseType: XMLHttpRequestResponseType = '';
  responseText = '';
  response: unknown = null;
  sent: unknown[] = [];
  open(method: string, url: string) {
    this.sent.push(['open', method, url]);
  }
  setRequestHeader(name: string, value: string) {
    this.sent.push(['header', name, value]);
  }
  getAllResponseHeaders() {
    return FakeXhr.next.headers;
  }
  send(body?: unknown) {
    this.sent.push(['send', body]);
    setTimeout(() => {
      const next = FakeXhr.next;
      this.status = next.status;
      this.statusText = next.status ? 'OK' : '';
      this.responseText = next.body;
      this.response = this.responseType === 'json' ? JSON.parse(next.body || 'null') : next.body;
      this.dispatchEvent(new Event('loadend'));
    }, 1);
  }
}

describe('recorder: XMLHttpRequest', () => {
  it('records method, headers, bodies and status without changing the call', async () => {
    const { g, last } = setup({ XMLHttpRequest: FakeXhr as unknown as typeof XMLHttpRequest });
    FakeXhr.next = { status: 201, body: '{"id":9}', headers: 'Content-Type: application/json\r\nX-Trace: abc\r\n' };
    const xhr = new g.XMLHttpRequest!() as unknown as FakeXhr;
    xhr.open('post', '/api/orders');
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.send('{"qty":2}');
    expect(xhr.sent).toEqual([
      ['open', 'post', '/api/orders'],
      ['header', 'Content-Type', 'application/json'],
      ['send', '{"qty":2}'],
    ]);
    await wait(10);
    expect(last()).toMatchObject({
      source: 'xhr',
      state: 'complete',
      request: {
        url: 'https://shop.example.com/api/orders',
        method: 'POST',
        status: 201,
        requestHeaders: [{ name: 'Content-Type', value: 'application/json' }],
        responseHeaders: [
          { name: 'Content-Type', value: 'application/json' },
          { name: 'X-Trace', value: 'abc' },
        ],
        requestBody: { content: '{"qty":2}' },
        responseBody: { content: '{"id":9}' },
      },
    });
  });

  it('records json responseType and network failures', async () => {
    const { g, requests } = setup({ XMLHttpRequest: FakeXhr as unknown as typeof XMLHttpRequest });
    FakeXhr.next = { status: 200, body: '{"a":1}', headers: 'content-type: application/json' };
    const ok = new g.XMLHttpRequest!() as unknown as FakeXhr;
    ok.responseType = 'json';
    ok.open('GET', 'https://api.example.com/a');
    ok.send();
    await wait(10);
    FakeXhr.next = { status: 0, body: '', headers: '' };
    const bad = new g.XMLHttpRequest!() as unknown as FakeXhr;
    bad.open('GET', 'https://api.example.com/b');
    bad.send();
    await wait(10);
    const [first, second] = requests();
    expect(first!.request.responseBody?.content).toBe('{"a":1}');
    expect(second).toMatchObject({ state: 'failed', request: { status: 0 } });
  });
});

class FakeSocket extends EventTarget {
  protocol = '';
  sent: unknown[] = [];
  constructor(public url: string) {
    super();
  }
  send(data: unknown) {
    this.sent.push(data);
  }
}

describe('recorder: WebSocket', () => {
  it('logs messages both ways and finishes on close', async () => {
    const { g, last } = setup({ WebSocket: FakeSocket as unknown as typeof WebSocket });
    const socket = new g.WebSocket!('wss://ws.example.com/socket') as unknown as FakeSocket;
    expect(socket).toBeInstanceOf(FakeSocket);
    socket.dispatchEvent(new Event('open'));
    socket.send('{"op":"subscribe"}');
    expect(socket.sent).toEqual(['{"op":"subscribe"}']);
    const message = new Event('message') as Event & { data: unknown };
    message.data = '{"price":12}';
    socket.dispatchEvent(message);
    await wait();
    expect(last()).toMatchObject({ source: 'websocket', state: 'streaming', request: { status: 101 } });
    const close = new Event('close') as Event & { code: number; reason: string };
    close.code = 1000;
    close.reason = '';
    socket.dispatchEvent(close);
    const log = last().request.responseBody!.content.split('\n').map((line) => JSON.parse(line));
    expect(log).toEqual([
      { d: 'out', t: expect.any(Number), text: '{"op":"subscribe"}' },
      { d: 'in', t: expect.any(Number), text: '{"price":12}' },
    ]);
    expect(last()).toMatchObject({ state: 'complete', request: { statusText: 'Closed (1000)' } });
  });
});

class FakeEventSource extends EventTarget {
  readyState = 0;
  constructor(public url: string) {
    super();
  }
  close() {
    this.readyState = 2;
  }
}

describe('recorder: EventSource', () => {
  it('rebuilds the event stream, including named events the page listens for', async () => {
    const { g, last } = setup({ EventSource: FakeEventSource as unknown as typeof EventSource });
    const source = new g.EventSource!('/events/orders') as unknown as FakeEventSource;
    const seen: string[] = [];
    source.addEventListener('order.updated', (e) => seen.push((e as MessageEvent).data));
    source.dispatchEvent(new Event('open'));
    const event = (type: string, data: string) => Object.assign(new Event(type), { data, lastEventId: '' });
    source.dispatchEvent(event('message', 'hello'));
    source.dispatchEvent(event('order.updated', '{"id":1}'));
    source.close();
    expect(seen).toEqual(['{"id":1}']);
    expect(last()).toMatchObject({
      source: 'eventsource',
      state: 'complete',
      request: {
        url: 'https://shop.example.com/events/orders',
        responseBody: { content: 'event: message\ndata: hello\n\nevent: order.updated\ndata: {"id":1}\n\n' },
      },
    });
  });
});
