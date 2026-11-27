import { describe, expect, it, vi } from 'vitest';
import {
  createMemoryBodyStore,
  createMemoryRecordStore,
  createRedactor,
  createSessionStore,
  DEFAULT_CLASSIFIERS,
  DEFAULT_REDACTION_RULES,
} from '../src/index.ts';
import { captured } from './helpers.ts';

function storeWith(recordStore = createMemoryRecordStore(), bodyStore = createMemoryBodyStore()) {
  return {
    recordStore,
    bodyStore,
    store: createSessionStore({
      bodyStore,
      recordStore,
      redactor: createRedactor(DEFAULT_REDACTION_RULES),
      classifiers: DEFAULT_CLASSIFIERS,
      maxRequests: 100,
    }),
  };
}

const sse = (content: string) => ({ mimeType: 'text/event-stream', encoding: 'text' as const, content });
const SITE = { site: 'https://shop.example.com', tabId: 7 };

describe('session store: live updates, sites and persistence', () => {
  it('records site, tab and state', async () => {
    const { store } = storeWith();
    const record = await store.add(captured({ context: SITE }), 'streaming');
    expect(record).toMatchObject({ site: SITE.site, tabId: 7, state: 'streaming' });
    const plain = await store.add(captured());
    expect(plain).toMatchObject({ site: null, tabId: null, state: 'complete' });
  });

  it('updates a streaming record in place, re-masking the new body', async () => {
    const { store } = storeWith();
    const listener = vi.fn();
    store.subscribe(listener);
    const first = await store.add(captured({ responseBody: sse('data: 1\n\n'), context: SITE }), 'streaming');
    await store.add(captured({ url: 'https://shop.example.com/other' }));
    const token = 'sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz012345';
    const updated = await store.update(
      first.id,
      captured({ responseBody: sse(`data: 1\n\ndata: {"key":"${token}"}\n\n`), context: SITE }),
      'complete',
    );
    expect(updated).toMatchObject({ id: first.id, seq: first.seq, state: 'complete' });
    expect(store.list().map((r) => r.id)).toEqual([first.id, 'r2']);
    const body = await store.getBody(updated!.responseBody!);
    expect(body?.content).not.toContain(token);
    expect(updated!.maskedCount).toBeGreaterThan(0);
    expect(listener).toHaveBeenLastCalledWith({ type: 'updated', request: updated });
  });

  it('drops a body that the newer capture no longer has', async () => {
    const { store, bodyStore } = storeWith();
    const first = await store.add(captured({ requestBody: sse('x') }));
    await store.update(first.id, captured({ requestBody: null }), 'complete');
    expect(await bodyStore.get(`${first.id}:request`)).toBeUndefined();
  });

  it('ignores updates for records that are gone', async () => {
    const { store } = storeWith();
    const first = await store.add(captured());
    await store.clear();
    expect(await store.update(first.id, captured(), 'complete')).toBeUndefined();
    expect(store.list()).toEqual([]);
  });

  it('clears one site and keeps the others', async () => {
    const { store, bodyStore } = storeWith();
    const a = await store.add(captured({ context: SITE }));
    const b = await store.add(captured({ context: { site: 'http://localhost:5173', tabId: 2 } }));
    const listener = vi.fn();
    store.subscribe(listener);
    await store.clear(SITE.site);
    expect(store.list().map((r) => r.id)).toEqual([b.id]);
    expect(await bodyStore.get(a.responseBody!.key)).toBeUndefined();
    expect(listener).toHaveBeenCalledWith({ type: 'cleared', site: SITE.site });
  });

  it('restores records after a restart and continues the sequence', async () => {
    const recordStore = createMemoryRecordStore();
    const bodyStore = createMemoryBodyStore();
    const before = storeWith(recordStore, bodyStore).store;
    await before.restore();
    const kept = await before.add(captured({ context: SITE }));
    const after = storeWith(recordStore, bodyStore).store;
    expect(await after.restore()).toBe(1);
    expect(after.get(kept.id)).toEqual(kept);
    expect(await after.getBody(kept.responseBody!)).toBeDefined();
    const next = await after.add(captured());
    expect(next.id).toBe('r2');
  });

  it('removes evicted and cleared records from persistence', async () => {
    const recordStore = createMemoryRecordStore();
    const store = createSessionStore({
      bodyStore: createMemoryBodyStore(),
      recordStore,
      redactor: createRedactor(DEFAULT_REDACTION_RULES),
      classifiers: DEFAULT_CLASSIFIERS,
      maxRequests: 2,
    });
    await store.add(captured());
    await store.add(captured());
    await store.add(captured());
    expect((await recordStore.load()).map((r) => r.id)).toEqual(['r2', 'r3']);
    await store.clear();
    expect(await recordStore.load()).toEqual([]);
  });
});
