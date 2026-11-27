import type { CapturedRequest, Header, RequestState, SessionStore } from '@netsift/core';

/**
 * Joins the two views of one request. The page recorder has bodies but only the headers
 * the page can see; Chrome's request API has every header (cookies, Set-Cookie, HTTP
 * version) but no bodies. Requests the page recorder never sees (images, scripts, page
 * loads) come from Chrome alone.
 */

export interface RecorderCapture {
  /** Unique per page load and request: tab, frame and the recorder's own id. */
  key: string;
  state: RequestState;
  request: CapturedRequest;
}

export interface ChromeCapture {
  request: CapturedRequest;
  /** Chrome's resource type ("xmlhttprequest", "image", "main_frame", ...). */
  chromeType: string;
}

export interface MergerOptions {
  store: SessionStore;
  /** How long a fetch/XHR seen by Chrome waits for the recorder's copy before it is stored alone. */
  waitMs: number;
  /** Two sightings further apart than this are different requests. */
  windowMs: number;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
  onError: (error: unknown) => void;
}

/** Chrome resource types the page recorder may also see. */
const RECORDABLE = new Set(['xmlhttprequest', 'websocket', 'other', 'ping']);

interface Extra {
  requestHeaders: Header[];
  responseHeaders: Header[];
  httpVersion: string | null;
  transferSize: number | null;
}

interface Recorded {
  recordId: Promise<string | undefined>;
  method: string;
  url: string;
  tabId: number | null;
  startedAt: number;
  seenAt: number;
  latest: RecorderCapture;
  extra: Extra | null;
}

interface Held {
  capture: ChromeCapture;
  timer: unknown;
  seenAt: number;
}

const stripHash = (url: string) => {
  const hash = url.indexOf('#');
  return hash === -1 ? url : url.slice(0, hash);
};

export function createMerger(options: MergerOptions) {
  const { store, waitMs, windowMs, now } = options;
  const recorded = new Map<string, Recorded>();
  const held = new Set<Held>();
  const chains = new Map<string, Promise<void>>();

  const sameRequest = (a: CapturedRequest, method: string, url: string, tabId: number | null, startedAt: number) =>
    a.method === method &&
    stripHash(a.url) === url &&
    (a.context?.tabId ?? null) === tabId &&
    Math.abs(a.startedAt - startedAt) <= windowMs;

  const withExtra = (request: CapturedRequest, extra: Extra | null): CapturedRequest =>
    extra
      ? {
          ...request,
          // Chrome sees the headers the browser really sent and received; the page sees a filtered set.
          requestHeaders: extra.requestHeaders.length ? extra.requestHeaders : request.requestHeaders,
          responseHeaders: extra.responseHeaders.length ? extra.responseHeaders : request.responseHeaders,
          httpVersion: extra.httpVersion ?? request.httpVersion,
          transferSize: extra.transferSize ?? request.transferSize,
        }
      : request;

  const extraOf = (request: CapturedRequest): Extra => ({
    requestHeaders: request.requestHeaders,
    responseHeaders: request.responseHeaders,
    httpVersion: request.httpVersion,
    transferSize: request.transferSize,
  });

  const prune = () => {
    const cutoff = now() - windowMs - waitMs;
    for (const [key, entry] of recorded) if (entry.seenAt < cutoff && entry.latest.state !== 'streaming') recorded.delete(key);
  };

  /** Runs tasks for one recorder key in order, so stream snapshots never overtake the first add. */
  const serial = (key: string, task: () => Promise<void>) => {
    const next = (chains.get(key) ?? Promise.resolve()).then(task).catch(options.onError);
    chains.set(key, next);
    void next.then(() => {
      if (chains.get(key) === next) chains.delete(key);
    });
    return next;
  };

  return {
    recorder(capture: RecorderCapture): Promise<void> {
      return serial(capture.key, async () => {
        prune();
        const existing = recorded.get(capture.key);
        if (existing) {
          existing.latest = capture;
          existing.seenAt = now();
          const id = await existing.recordId;
          const merged = withExtra(capture.request, existing.extra);
          const updated = id ? await store.update(id, merged, capture.state) : undefined;
          if (!updated) {
            // The record was cleared or evicted while the stream stayed open: show it again.
            existing.recordId = store.add(merged, capture.state).then((r) => r.id);
            await existing.recordId;
          }
          return;
        }
        const method = capture.request.method;
        const url = stripHash(capture.request.url);
        const tabId = capture.request.context?.tabId ?? null;
        let extra: Extra | null = null;
        for (const entry of held) {
          if (sameRequest(entry.capture.request, method, url, tabId, capture.request.startedAt)) {
            options.clearTimeout(entry.timer);
            held.delete(entry);
            extra = extraOf(entry.capture.request);
            break;
          }
        }
        const entry: Recorded = {
          recordId: store.add(withExtra(capture.request, extra), capture.state).then((r) => r.id),
          method,
          url,
          tabId,
          startedAt: capture.request.startedAt,
          seenAt: now(),
          latest: capture,
          extra,
        };
        recorded.set(capture.key, entry);
        await entry.recordId;
      });
    },

    async chrome(capture: ChromeCapture): Promise<void> {
      prune();
      if (!RECORDABLE.has(capture.chromeType)) {
        await store.add(capture.request, capture.request.status === 0 ? 'failed' : 'complete');
        return;
      }
      const { method } = capture.request;
      const url = stripHash(capture.request.url);
      const tabId = capture.request.context?.tabId ?? null;
      for (const [key, entry] of recorded) {
        if (entry.extra === null && entry.method === method && entry.url === url && entry.tabId === tabId &&
            Math.abs(entry.startedAt - capture.request.startedAt) <= windowMs) {
          entry.extra = extraOf(capture.request);
          await serial(key, async () => {
            const id = await entry.recordId;
            if (id) await store.update(id, withExtra(entry.latest.request, entry.extra), entry.latest.state);
          });
          return;
        }
      }
      const item: Held = {
        capture,
        seenAt: now(),
        timer: options.setTimeout(() => {
          if (!held.delete(item)) return;
          store
            .add(capture.request, capture.request.status === 0 ? 'failed' : 'complete')
            .catch(options.onError);
        }, waitMs),
      };
      held.add(item);
    },

    /** Forget everything for a site or tab (after Clear). */
    reset(): void {
      for (const item of held) options.clearTimeout(item.timer);
      held.clear();
      recorded.clear();
    },
  };
}

export type Merger = ReturnType<typeof createMerger>;
