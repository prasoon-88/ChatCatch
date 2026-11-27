import { classify, type Classifier } from '../request/classify.ts';
import type {
  BodyRef,
  CapturedBody,
  CapturedRequest,
  NetworkRequest,
  RequestState,
} from '../request/network-request.ts';
import type { Redactor } from '../masking/redactor.ts';
import type { BodyStore, StoredBody } from './body-store.ts';
import type { RecordStore } from './record-store.ts';

export type StoreEvent =
  | { type: 'added'; request: NetworkRequest }
  | { type: 'updated'; request: NetworkRequest }
  | { type: 'evicted'; ids: readonly string[] }
  | { type: 'cleared'; site: string | null };

export interface SessionStore {
  /** Loads persisted records. Call once before anything else; returns how many were restored. */
  restore(): Promise<number>;
  /** Masks, classifies and stores a captured request. Bodies go to the BodyStore. */
  add(captured: CapturedRequest, state?: RequestState): Promise<NetworkRequest>;
  /**
   * Replaces a record with a newer capture of the same request (a stream that grew, or
   * headers merged from another source). Keeps id and capture order. Returns undefined if
   * the record is gone (evicted or cleared).
   */
  update(id: string, captured: CapturedRequest, state: RequestState): Promise<NetworkRequest | undefined>;
  /** All records in capture order. The array is replaced, never mutated, on change. */
  list(): readonly NetworkRequest[];
  get(id: string): NetworkRequest | undefined;
  getBody(ref: BodyRef): Promise<StoredBody | undefined>;
  /** Clears one site's records, or everything when site is null. */
  clear(site?: string | null): Promise<void>;
  subscribe(listener: (event: StoreEvent) => void): () => void;
}

export interface SessionStoreOptions {
  bodyStore: BodyStore;
  /** Persists records across restarts. Omit to keep records in memory only. */
  recordStore?: RecordStore;
  redactor: Redactor;
  classifiers: readonly Classifier[];
  /** Oldest records (and their bodies) are evicted beyond this count. */
  maxRequests: number;
}

const utf8 = new TextEncoder();

export function createSessionStore(options: SessionStoreOptions): SessionStore {
  const { bodyStore, recordStore, redactor, classifiers, maxRequests } = options;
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

  const bodyKeys = (list: readonly NetworkRequest[]) =>
    list.flatMap((r) => [r.requestBody?.key, r.responseBody?.key]).filter((k): k is string => !!k);

  const remove = async (gone: readonly NetworkRequest[]) => {
    if (gone.length === 0) return;
    const ids = new Set(gone.map((r) => r.id));
    records = records.filter((r) => !ids.has(r.id));
    for (const id of ids) byId.delete(id);
    await Promise.all([bodyStore.delete(bodyKeys(gone)), recordStore?.delete([...ids])]);
  };

  const evictOverflow = async () => {
    if (records.length <= maxRequests) return;
    const evicted = records.slice(0, records.length - maxRequests);
    await remove(evicted);
    emit({ type: 'evicted', ids: evicted.map((r) => r.id) });
  };

  /** Masks and stores bodies; returns the record without inserting it. */
  const build = async (id: string, seq: number, captured: CapturedRequest, state: RequestState) => {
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
      site: captured.context?.site ?? null,
      tabId: captured.context?.tabId ?? null,
      state,
    };
    return record;
  };

  return {
    async restore() {
      if (!recordStore) return 0;
      const loaded = await recordStore.load();
      loaded.sort((a, b) => a.seq - b.seq);
      records = loaded;
      byId.clear();
      for (const record of loaded) byId.set(record.id, record);
      nextSeq = (loaded.at(-1)?.seq ?? 0) + 1;
      return loaded.length;
    },
    async add(captured, state = 'complete') {
      const seq = nextSeq++;
      const startGeneration = generation;
      const id = `r${seq}`;
      const record = await build(id, seq, captured, state);
      if (startGeneration !== generation) {
        // The session was cleared while bodies were being written: drop them, keep the store consistent.
        await bodyStore.delete(bodyKeys([record]));
        return record;
      }
      insertInOrder(record);
      await recordStore?.put(record);
      emit({ type: 'added', request: record });
      await evictOverflow();
      return record;
    },
    async update(id, captured, state) {
      const existing = byId.get(id);
      if (!existing) return undefined;
      const startGeneration = generation;
      const record = await build(id, existing.seq, captured, state);
      if (startGeneration !== generation || !byId.has(id)) {
        await bodyStore.delete(bodyKeys([record]));
        return undefined;
      }
      // A body that disappeared in the newer capture must not linger in storage.
      const stale = [existing.requestBody?.key, existing.responseBody?.key].filter(
        (key): key is string => !!key && key !== record.requestBody?.key && key !== record.responseBody?.key,
      );
      if (stale.length > 0) await bodyStore.delete(stale);
      records = records.map((r) => (r.id === id ? record : r));
      byId.set(id, record);
      await recordStore?.put(record);
      emit({ type: 'updated', request: record });
      return record;
    },
    list: () => records,
    get: (id) => byId.get(id),
    getBody: (ref) => bodyStore.get(ref.key),
    async clear(site = null) {
      if (site === null) {
        generation++;
        records = [];
        byId.clear();
        await Promise.all([bodyStore.clear(), recordStore?.clear()]);
      } else {
        await remove(records.filter((r) => r.site === site));
      }
      emit({ type: 'cleared', site });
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
