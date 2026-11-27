import { CAPTURE } from '@netsift/constants';
import type { CapturedBody, Header, RequestState } from '@netsift/core';
import { bodyFromBytes, bytesToBase64, parseHeaderBlock, textBody } from './encode.ts';
import type { RecordedRequest, RecorderMessage, RecorderSource } from './protocol.ts';

/**
 * The in-page recorder. It runs in the page's own JavaScript world before the page's
 * scripts, and observes fetch, XMLHttpRequest, EventSource and WebSocket.
 *
 * Rule one: never change what the page sees. Every wrapper calls the original with the
 * original arguments and returns the original result. Bodies are read from clones. Any
 * failure inside the recorder is reported to the extension and never thrown into the page.
 */

type Emit = (message: RecorderMessage) => void;

export interface RecorderGlobals {
  fetch?: typeof fetch;
  XMLHttpRequest?: typeof XMLHttpRequest;
  WebSocket?: typeof WebSocket;
  EventSource?: typeof EventSource;
  location: { href: string };
}

export interface RecorderOptions {
  now?: () => number;
  setTimeout?: (fn: () => void, ms: number) => unknown;
  maxBodyBytes?: number;
  flushMs?: number;
  maxSocketMessages?: number;
}

const INSTALLED = Symbol.for('netsift.recorder');
const STREAM_MIME = /text\/event-stream|application\/x-ndjson/i;

export function installRecorder(g: RecorderGlobals, emit: Emit, options: RecorderOptions = {}): boolean {
  const flags = g as unknown as Record<symbol, boolean>;
  if (flags[INSTALLED]) return false;
  Object.defineProperty(g, INSTALLED, { value: true, enumerable: false });

  const now = options.now ?? (() => Date.now());
  const later = options.setTimeout ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const limit = options.maxBodyBytes ?? CAPTURE.maxBodyBytes;
  const flushMs = options.flushMs ?? CAPTURE.streamFlushMs;
  const maxMessages = options.maxSocketMessages ?? CAPTURE.maxSocketMessages;
  let counter = 0;
  const nextId = () => `p${now().toString(36)}-${(counter++).toString(36)}`;

  const fail = (error: unknown, url?: string) => {
    try {
      const message = error instanceof Error ? error.message : String(error);
      emit(url === undefined ? { v: 1, kind: 'recorder-error', message } : { v: 1, kind: 'recorder-error', message, url });
    } catch {
      // Reporting itself failed; there is nowhere left to report to, and the page must not notice.
    }
  };
  const safe = (fn: () => void, url?: string) => {
    try {
      fn();
    } catch (error) {
      fail(error, url);
    }
  };
  const send = (
    id: string,
    source: RecorderSource,
    state: RequestState,
    request: RecordedRequest,
    truncated: boolean,
  ) => safe(() => emit({ v: 1, kind: 'request', id, source, state, request, truncated }), request.url);

  const absolute = (url: string | URL) => {
    try {
      return new URL(String(url), g.location.href).href;
    } catch {
      return String(url);
    }
  };

  if (g.fetch) g.fetch = wrapFetch(g.fetch);
  if (g.XMLHttpRequest) patchXhr(g.XMLHttpRequest);
  if (g.EventSource) g.EventSource = wrapEventSource(g.EventSource);
  if (g.WebSocket) g.WebSocket = wrapWebSocket(g.WebSocket);
  return true;

  // ---------------------------------------------------------------- fetch

  function wrapFetch(original: typeof fetch): typeof fetch {
    return new Proxy(original, {
      apply(target, thisArg, args: Parameters<typeof fetch>) {
        const startedAt = now();
        let described: ReturnType<typeof describeFetch> | null = null;
        try {
          described = describeFetch(args);
        } catch (error) {
          fail(error);
        }
        const result = Reflect.apply(target, thisArg, args) as Promise<Response>;
        if (described) {
          const info = described;
          result.then(
            (response) => safe(() => observeFetchResponse(info, response, startedAt), info.url),
            (error: unknown) => safe(() => failedRequest(info, 'fetch', startedAt, error), info.url),
          );
        }
        return result;
      },
    });
  }

  function describeFetch([input, init]: Parameters<typeof fetch>) {
    const isRequest = typeof Request !== 'undefined' && input instanceof Request;
    const url = absolute(isRequest ? (input as Request).url : (input as string | URL));
    const method = (init?.method ?? (isRequest ? (input as Request).method : 'GET')).toUpperCase();
    const headers = headerList(new Headers(init?.headers ?? (isRequest ? (input as Request).headers : undefined)));
    const contentType = headers.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '';
    let body: Promise<CapturedBody | null>;
    if (init?.body !== undefined && init.body !== null) {
      body = bodyFromInit(init.body, contentType);
    } else if (isRequest && method !== 'GET' && method !== 'HEAD' && !(input as Request).bodyUsed) {
      // Cloned before the original fetch consumes it; the clone never affects the page's request.
      body = (input as Request)
        .clone()
        .arrayBuffer()
        .then((buffer) => (buffer.byteLength ? bodyFromBytes(new Uint8Array(buffer), contentType, limit).body : null));
    } else {
      body = Promise.resolve(null);
    }
    body = body.catch((error: unknown) => {
      fail(error, url);
      return null;
    });
    return { url, method, headers, body };
  }

  async function bodyFromInit(body: BodyInit, contentType: string): Promise<CapturedBody | null> {
    if (typeof body === 'string') return textBody(body, contentType || 'text/plain', limit).body;
    if (body instanceof URLSearchParams) {
      return textBody(body.toString(), 'application/x-www-form-urlencoded', limit).body;
    }
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      const lines: string[] = [];
      body.forEach((value, name) => {
        lines.push(typeof value === 'string' ? `${name}=${value}` : `${name}=[file ${value.name}, ${value.size} bytes]`);
      });
      return textBody(lines.join('\n'), 'multipart/form-data', limit).body;
    }
    if (typeof Blob !== 'undefined' && body instanceof Blob) {
      return bodyFromBytes(new Uint8Array(await body.arrayBuffer()), body.type || contentType, limit).body;
    }
    if (body instanceof ArrayBuffer) return bodyFromBytes(new Uint8Array(body), contentType, limit).body;
    if (ArrayBuffer.isView(body)) {
      return bodyFromBytes(new Uint8Array(body.buffer, body.byteOffset, body.byteLength), contentType, limit).body;
    }
    // A ReadableStream body can only be read once, and it belongs to the page.
    return { mimeType: 'text/plain', encoding: 'text', content: '[stream body not captured]' };
  }

  function observeFetchResponse(info: ReturnType<typeof describeFetch>, response: Response, startedAt: number) {
    const base = (requestBody: CapturedBody | null): RecordedRequest => ({
      url: info.url,
      method: info.method,
      status: response.status,
      statusText: response.type === 'opaque' ? 'opaque (no-cors)' : response.statusText,
      httpVersion: null,
      startedAt,
      durationMs: now() - startedAt,
      requestHeaders: info.headers,
      responseHeaders: headerList(response.headers),
      requestBody,
      responseBody: null,
      transferSize: null,
      resourceType: 'fetch',
    });
    const contentType = response.headers.get('content-type') ?? '';
    const id = nextId();
    if (response.type === 'opaque' || !response.body) {
      void info.body.then((requestBody) => send(id, 'fetch', 'complete', base(requestBody), false));
      return;
    }
    const clone = response.clone();
    if (STREAM_MIME.test(contentType)) {
      void info.body.then((requestBody) => readStream(id, clone, contentType, base(requestBody)));
      return;
    }
    void Promise.all([info.body, clone.arrayBuffer()]).then(
      ([requestBody, buffer]) => {
        const { body, truncated } = bodyFromBytes(new Uint8Array(buffer), contentType, limit);
        send(id, 'fetch', 'complete', { ...base(requestBody), responseBody: body, durationMs: now() - startedAt }, truncated);
      },
      (error: unknown) => fail(error, info.url),
    );
  }

  async function readStream(id: string, clone: Response, contentType: string, request: RecordedRequest) {
    const reader = clone.body!.getReader();
    const decoder = new TextDecoder();
    let text = '';
    let truncated = false;
    let scheduled = false;
    let done = false;
    const snapshot = (state: RequestState) =>
      send(
        id,
        'fetch',
        state,
        {
          ...request,
          durationMs: now() - request.startedAt,
          responseBody: { mimeType: contentType, encoding: 'text', content: text },
        },
        truncated,
      );
    const schedule = () => {
      if (scheduled || done) return;
      scheduled = true;
      later(() => {
        scheduled = false;
        if (!done) snapshot('streaming');
      }, flushMs);
    };
    snapshot('streaming');
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (!truncated) {
          text += decoder.decode(chunk.value, { stream: true });
          if (text.length > limit) {
            text = text.slice(0, limit);
            truncated = true;
          }
        }
        schedule();
      }
      text += truncated ? '' : decoder.decode();
      done = true;
      snapshot('complete');
    } catch (error) {
      // The page aborted the stream or the network dropped: keep what arrived.
      done = true;
      snapshot('failed');
      fail(error, request.url);
    }
  }

  function failedRequest(
    info: { url: string; method: string; headers: Header[]; body: Promise<CapturedBody | null> },
    source: RecorderSource,
    startedAt: number,
    error: unknown,
  ) {
    const id = nextId();
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    void info.body.then((requestBody) =>
      send(
        id,
        source,
        'failed',
        {
          url: info.url,
          method: info.method,
          status: 0,
          statusText: reason,
          httpVersion: null,
          startedAt,
          durationMs: now() - startedAt,
          requestHeaders: info.headers,
          responseHeaders: [],
          requestBody,
          responseBody: null,
          transferSize: null,
          resourceType: source,
        },
        false,
      ),
    );
  }

  // ---------------------------------------------------------------- XMLHttpRequest

  function patchXhr(Xhr: typeof XMLHttpRequest) {
    interface XhrState {
      method: string;
      url: string;
      headers: Header[];
      startedAt: number;
      body: Promise<CapturedBody | null>;
    }
    const states = new WeakMap<XMLHttpRequest, XhrState>();
    const proto = Xhr.prototype;

    proto.open = new Proxy(proto.open, {
      apply(target, xhr: XMLHttpRequest, args: [string, string | URL]) {
        safe(() =>
          states.set(xhr, {
            method: String(args[0]).toUpperCase(),
            url: absolute(args[1]),
            headers: [],
            startedAt: 0,
            body: Promise.resolve(null),
          }),
        );
        return Reflect.apply(target, xhr, args);
      },
    });

    proto.setRequestHeader = new Proxy(proto.setRequestHeader, {
      apply(target, xhr: XMLHttpRequest, args: [string, string]) {
        safe(() => states.get(xhr)?.headers.push({ name: String(args[0]), value: String(args[1]) }));
        return Reflect.apply(target, xhr, args);
      },
    });

    proto.send = new Proxy(proto.send, {
      apply(target, xhr: XMLHttpRequest, args: [Document | XMLHttpRequestBodyInit | null | undefined]) {
        safe(() => {
          const state = states.get(xhr);
          if (!state) return;
          state.startedAt = now();
          const body = args[0];
          const contentType = state.headers.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '';
          state.body =
            body === undefined || body === null || (typeof Document !== 'undefined' && body instanceof Document)
              ? Promise.resolve(null)
              : bodyFromInit(body as BodyInit, contentType).catch((error: unknown) => {
                  fail(error, state.url);
                  return null;
                });
          xhr.addEventListener('loadend', () => safe(() => finishXhr(xhr, state), state.url));
        });
        return Reflect.apply(target, xhr, args);
      },
    });

    function finishXhr(xhr: XMLHttpRequest, state: XhrState) {
      const id = nextId();
      const responseHeaders = parseHeaderBlock(xhr.getAllResponseHeaders());
      const contentType = responseHeaders.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '';
      const failed = xhr.status === 0;
      const finish = (responseBody: CapturedBody | null, truncated: boolean) =>
        void state.body.then((requestBody) =>
          send(
            id,
            'xhr',
            failed ? 'failed' : 'complete',
            {
              url: state.url,
              method: state.method,
              status: xhr.status,
              statusText: failed ? 'Network error or aborted' : xhr.statusText,
              httpVersion: null,
              startedAt: state.startedAt,
              durationMs: now() - state.startedAt,
              requestHeaders: state.headers,
              responseHeaders,
              requestBody,
              responseBody,
              transferSize: null,
              resourceType: 'xhr',
            },
            truncated,
          ),
        );
      if (failed) return finish(null, false);
      switch (xhr.responseType) {
        case '':
        case 'text': {
          const { body, truncated } = textBody(xhr.responseText, contentType, limit);
          return finish(body, truncated);
        }
        case 'json': {
          const { body, truncated } = textBody(JSON.stringify(xhr.response), contentType || 'application/json', limit);
          return finish(body, truncated);
        }
        case 'arraybuffer': {
          const { body, truncated } = bodyFromBytes(new Uint8Array(xhr.response as ArrayBuffer), contentType, limit);
          return finish(body, truncated);
        }
        case 'blob':
          return void (xhr.response as Blob).arrayBuffer().then(
            (buffer) => {
              const { body, truncated } = bodyFromBytes(new Uint8Array(buffer), contentType, limit);
              finish(body, truncated);
            },
            (error: unknown) => fail(error, state.url),
          );
        default:
          return finish({ mimeType: 'text/plain', encoding: 'text', content: '[document response not captured]' }, false);
      }
    }
  }

  // ---------------------------------------------------------------- EventSource

  function wrapEventSource(Original: typeof EventSource): typeof EventSource {
    const tracked = new WeakMap<EventSource, { observe(type: string): void; close(): void }>();
    const proto = Original.prototype;
    proto.addEventListener = new Proxy(proto.addEventListener, {
      apply(target, source: EventSource, args: [string, ...unknown[]]) {
        safe(() => tracked.get(source)?.observe(String(args[0])));
        return Reflect.apply(target, source, args);
      },
    });
    proto.close = new Proxy(proto.close, {
      apply(target, source: EventSource, args: []) {
        const result = Reflect.apply(target, source, args);
        safe(() => tracked.get(source)?.close());
        return result;
      },
    });
    return new Proxy(Original, {
      construct(target, args: [string | URL, EventSourceInit?], newTarget) {
        const source = Reflect.construct(target, args, newTarget) as EventSource;
        safe(() => tracked.set(source, observeEventSource(source, absolute(args[0]))));
        return source;
      },
    });
  }

  function observeEventSource(source: EventSource, url: string) {
    const id = nextId();
    const startedAt = now();
    const observed = new Set<string>();
    let text = '';
    let status = 0;
    let truncated = false;
    let closed = false;
    const flush = throttle(() => emitSource('streaming'));
    const emitSource = (state: RequestState) =>
      send(
        id,
        'eventsource',
        state,
        {
          url,
          method: 'GET',
          status,
          statusText: status ? 'OK' : '',
          httpVersion: null,
          startedAt,
          durationMs: now() - startedAt,
          requestHeaders: [{ name: 'Accept', value: 'text/event-stream' }],
          responseHeaders: [{ name: 'Content-Type', value: 'text/event-stream' }],
          requestBody: null,
          responseBody: { mimeType: 'text/event-stream', encoding: 'text', content: text },
          transferSize: null,
          resourceType: 'eventsource',
        },
        truncated,
      );
    const onEvent = (event: Event) =>
      safe(() => {
        const message = event as MessageEvent;
        const lines = [`event: ${event.type}`];
        if (message.lastEventId) lines.push(`id: ${message.lastEventId}`);
        for (const line of String(message.data ?? '').split('\n')) lines.push(`data: ${line}`);
        const chunk = `${lines.join('\n')}\n\n`;
        if (text.length + chunk.length > limit) truncated = true;
        else text += chunk;
        flush();
      }, url);
    const observe = (type: string) => {
      if (observed.has(type) || type === 'open' || type === 'error') return;
      observed.add(type);
      source.addEventListener(type, onEvent);
    };
    const close = () => {
      if (closed) return;
      closed = true;
      emitSource('complete');
    };
    source.addEventListener('open', () => {
      status = 200;
      emitSource('streaming');
    });
    source.addEventListener('error', () => {
      if (source.readyState === 2) close();
    });
    observe('message');
    return { observe, close };
  }

  // ---------------------------------------------------------------- WebSocket

  function wrapWebSocket(Original: typeof WebSocket): typeof WebSocket {
    const tracked = new WeakMap<WebSocket, (data: unknown) => void>();
    Original.prototype.send = new Proxy(Original.prototype.send, {
      apply(target, socket: WebSocket, args: [unknown]) {
        safe(() => tracked.get(socket)?.(args[0]));
        return Reflect.apply(target, socket, args);
      },
    });
    return new Proxy(Original, {
      construct(target, args: [string | URL, (string | string[])?], newTarget) {
        const socket = Reflect.construct(target, args, newTarget) as WebSocket;
        safe(() => tracked.set(socket, observeSocket(socket, absolute(args[0]), args[1])));
        return socket;
      },
    });
  }

  function observeSocket(socket: WebSocket, url: string, protocols: string | string[] | undefined) {
    const id = nextId();
    const startedAt = now();
    const lines: string[] = [];
    let dropped = 0;
    let status = 0;
    let statusText = 'Connecting';
    let state: RequestState = 'streaming';
    const push = (direction: 'out' | 'in', data: unknown) =>
      safe(() => {
        const entry: Record<string, unknown> = { d: direction, t: now() - startedAt };
        if (typeof data === 'string') entry.text = data;
        else if (data instanceof ArrayBuffer) entry.base64 = bytesToBase64(new Uint8Array(data));
        else if (ArrayBuffer.isView(data)) {
          entry.base64 = bytesToBase64(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        } else if (typeof Blob !== 'undefined' && data instanceof Blob) entry.binary = data.size;
        else entry.text = String(data);
        lines.push(JSON.stringify(entry));
        if (lines.length > maxMessages) {
          lines.shift();
          dropped++;
        }
        flush();
      }, url);
    const emitSocket = () =>
      send(
        id,
        'websocket',
        state,
        {
          url,
          method: 'GET',
          status,
          statusText,
          httpVersion: null,
          startedAt,
          durationMs: now() - startedAt,
          requestHeaders: protocols
            ? [{ name: 'Sec-WebSocket-Protocol', value: Array.isArray(protocols) ? protocols.join(', ') : protocols }]
            : [],
          responseHeaders: socket.protocol ? [{ name: 'Sec-WebSocket-Protocol', value: socket.protocol }] : [],
          requestBody: null,
          responseBody: {
            mimeType: CAPTURE.socketLogMime,
            encoding: 'text',
            content: (dropped ? `${JSON.stringify({ dropped })}\n` : '') + lines.join('\n'),
          },
          transferSize: null,
          resourceType: 'websocket',
        },
        false,
      );
    const flush = throttle(emitSocket);
    socket.addEventListener('open', () => {
      status = 101;
      statusText = 'Switching Protocols';
      emitSocket();
    });
    socket.addEventListener('message', (event) => push('in', (event as MessageEvent).data));
    socket.addEventListener('close', (event) =>
      safe(() => {
        const close = event as CloseEvent;
        state = status === 101 ? 'complete' : 'failed';
        statusText = `Closed (${close.code}${close.reason ? `: ${close.reason}` : ''})`;
        emitSocket();
      }, url),
    );
    emitSocket();
    return (data: unknown) => push('out', data);
  }

  // ---------------------------------------------------------------- helpers

  function throttle(fn: () => void): () => void {
    let scheduled = false;
    return () => {
      if (scheduled) return;
      scheduled = true;
      later(() => {
        scheduled = false;
        safe(fn);
      }, flushMs);
    };
  }
}

function headerList(headers: Headers): Header[] {
  const list: Header[] = [];
  headers.forEach((value, name) => list.push({ name, value }));
  return list;
}
