import { classify, type Classifier } from '../request/classify.ts';
import type { BodyRef, CapturedBody, CapturedRequest, NetworkRequest } from '../request/network-request.ts';
import type { Redactor } from '../masking/redactor.ts';
import type { BodyStore, StoredBody } from './body-store.ts';

export type StoreEvent =
  | { type: 'added'; request: NetworkRequest }
  | { type: 'evicted'; ids: readonly string[] }
  | { type: 'cleared' };

export interface SessionStore {
  /** Masks, classifies and stores a captured request. Bodies go to the BodyStore. */
  add(captured: CapturedRequest): Promise<NetworkRequest>;
  /** All records in capture order. The array is replaced, never mutated, on change. */
  list(): readonly NetworkRequest[];
  get(id: string): NetworkRequest | undefined;
  getBody(ref: BodyRef): Promise<StoredBody | undefined>;
  clear(): Promise<void>;
  subscribe(listener: (event: StoreEvent) => void): () => void;
}

export interface SessionStoreOptions {
  bodyStore: BodyStore;
  redactor: Redactor;
  classifiers: readonly Classifier[];
  /** Oldest records (and their bodies) are evicted beyond this count. */
  maxRequests: number;
}

const utf8 = new TextEncoder();

export function createSessionStore(options: SessionStoreOptions): SessionStore {
  const { bodyStore, redactor, classifiers, maxRequests } = options;
  if (!Number.isInteger(maxRequests) || maxRequests < 1) {
    throw new Error(`maxRequests must be a positive integer, got ${maxRequests}.`);
  }
  let records: readonly NetworkRequest[] = [];
  const byId = new Map<string, NetworkRequest>();
  const listeners = new Set<(event: StoreEvent) => void>();
  let nextSeq = 1;
  let generation = 0;

  const emit = (event: StoreEvent) => {
    for (const listener of listeners) listener(event);
  };

  const storeBody = async (key: string, body: CapturedBody | null): Promise<BodyRef | null> => {
    if (!body) return null;
    await bodyStore.put(key, body);
    const size = body.encoding === 'text' ? utf8.encode(body.content).length : Math.floor((body.content.length * 3) / 4);
    return { key, mimeType: body.mimeType, encoding: body.encoding, size };
  };

  const insertInOrder = (record: NetworkRequest) => {
    const next = records.slice();
    let index = next.length;
    while (index > 0 && (next[index - 1]?.seq ?? 0) > record.seq) index--;
    next.splice(index, 0, record);
    records = next;
    byId.set(record.id, record);
  };

  const evictOverflow = async () => {
    if (records.length <= maxRequests) return;
    const evicted = records.slice(0, records.length - maxRequests);
    records = records.slice(records.length - maxRequests);
    for (const record of evicted) byId.delete(record.id);
    const keys = evicted.flatMap((r) => [r.requestBody?.key, r.responseBody?.key]).filter((k): k is string => !!k);
    await bodyStore.delete(keys);
    emit({ type: 'evicted', ids: evicted.map((r) => r.id) });
  };

  return {
    async add(captured) {
      const seq = nextSeq++;
      const startGeneration = generation;
      const id = `r${seq}`;
      // Classify before masking: classifiers may read raw shapes (never values) of the body.
      const kind = classify(captured, classifiers);
      const url = redactor.url(captured.url);
      const requestHeaders = redactor.headers(captured.requestHeaders);
      const responseHeaders = redactor.headers(captured.responseHeaders);
      const requestBody = redactor.body(captured.requestBody);
      const responseBody = redactor.body(captured.responseBody);
      const [requestRef, responseRef] = await Promise.all([
        storeBody(`${id}:request`, requestBody.value),
        storeBody(`${id}:response`, responseBody.value),
      ]);
      const parsed = parseUrl(url.value);
      const record: NetworkRequest = {
        id,
        seq,
        url: url.value,
        host: parsed.host,
        path: parsed.path,
        method: captured.method,
        status: captured.status,
        statusText: captured.statusText,
        httpVersion: captured.httpVersion,
        startedAt: captured.startedAt,
        durationMs: captured.durationMs,
        requestHeaders: requestHeaders.value,
        responseHeaders: responseHeaders.value,
        requestBody: requestRef,
        responseBody: responseRef,
        transferSize: captured.transferSize,
        resourceType: captured.resourceType,
        kind,
        maskedCount: url.count + requestHeaders.count + responseHeaders.count + requestBody.count + responseBody.count,
      };
      if (startGeneration !== generation) {
        // The session was cleared while bodies were being written: drop them, keep the store consistent.
        await bodyStore.delete([requestRef?.key, responseRef?.key].filter((k): k is string => !!k));
        return record;
      }
      insertInOrder(record);
      emit({ type: 'added', request: record });
      await evictOverflow();
      return record;
    },
    list: () => records,
    get: (id) => byId.get(id),
    getBody: (ref) => bodyStore.get(ref.key),
    async clear() {
      generation++;
      records = [];
      byId.clear();
      await bodyStore.clear();
      emit({ type: 'cleared' });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function parseUrl(url: string): { host: string; path: string } {
  try {
    const parsed = new URL(url);
    return { host: parsed.host, path: `${parsed.pathname}${parsed.search}` };
  } catch {
    // Not a parseable absolute URL (for example a data: URL fragment): keep it whole.
    return { host: '', path: url };
  }
}
