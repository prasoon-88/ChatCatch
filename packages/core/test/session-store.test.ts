import { describe, expect, it, vi } from 'vitest';
import { createMemoryBodyStore, MASK, type BodyStore, type StoredBody } from '../src/index.ts';
import { captured, makeStore } from './helpers.ts';

const SECRET = 'sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcd';

describe('session store', () => {
  it('masks secrets before anything is stored', async () => {
    const puts: StoredBody[] = [];
    const memory = createMemoryBodyStore();
    const spy: BodyStore = { ...memory, put: async (key, body) => { puts.push(body); await memory.put(key, body); } };
    const { store } = makeStore({ bodyStore: spy });
    const record = await store.add(
      captured({
        url: `https://api.example.com/v1/run?api_key=${SECRET}`,
        requestHeaders: [{ name: 'authorization', value: `Bearer ${SECRET}` }],
        requestBody: { mimeType: 'application/json', encoding: 'text', content: `{"apiKey":"${SECRET}"}` },
      }),
    );
    const everything = JSON.stringify({ record, puts });
    expect(everything).not.toContain(SECRET);
    expect(record.requestHeaders[0]?.value).toBe(`Bearer ${MASK}abcd`);
    expect(record.maskedCount).toBe(3);
  });

  it('classifies, splits the URL and stores bodies by reference', async () => {
    const { store } = makeStore();
    const record = await store.add(captured({ url: 'https://shop.example.com:8443/api/search?q=lamp' }));
    expect(record).toMatchObject({ id: 'r1', seq: 1, host: 'shop.example.com:8443', path: '/api/search?q=lamp', kind: 'json' });
    expect(record.responseBody).toEqual({ key: 'r1:response', mimeType: 'application/json', encoding: 'text', size: 12 });
    expect(await store.getBody(record.responseBody!)).toEqual({ mimeType: 'application/json', encoding: 'text', content: '{"items":[]}' });
  });

  it('keeps capture order even when bodies finish storing out of order', async () => {
    const memory = createMemoryBodyStore();
    let release: () => void = () => {};
    const slow: BodyStore = {
      ...memory,
      put: async (key, body) => {
        if (key === 'r1:response') await new Promise<void>((resolve) => (release = resolve));
        await memory.put(key, body);
      },
    };
    const { store } = makeStore({ bodyStore: slow });
    const first = store.add(captured());
    await store.add(captured({ url: 'https://shop.example.com/second' }));
    release();
    await first;
    expect(store.list().map((r) => r.id)).toEqual(['r1', 'r2']);
  });

  it('evicts the oldest requests and their bodies beyond the cap', async () => {
    const { store, bodyStore } = makeStore({ maxRequests: 2 });
    const events: string[] = [];
    store.subscribe((event) => events.push(event.type === 'evicted' ? `evicted:${event.ids.join(',')}` : event.type));
    const first = await store.add(captured());
    await store.add(captured());
    await store.add(captured());
    expect(store.list().map((r) => r.id)).toEqual(['r2', 'r3']);
    expect(store.get('r1')).toBeUndefined();
    expect(await bodyStore.get(first.responseBody!.key)).toBeUndefined();
    expect(events).toEqual(['added', 'added', 'added', 'evicted:r1']);
  });

  it('clears everything, including requests still being stored', async () => {
    const memory = createMemoryBodyStore();
    let release: () => void = () => {};
    const slow: BodyStore = { ...memory, put: async (key, body) => { await new Promise<void>((r) => (release = r)); await memory.put(key, body); } };
    const { store } = makeStore({ bodyStore: slow });
    const listener = vi.fn();
    store.subscribe(listener);
    const pending = store.add(captured({ requestBody: null }));
    await store.clear();
    release();
    await pending;
    expect(store.list()).toEqual([]);
    expect(await memory.get('r1:response')).toBeUndefined();
    expect(listener).toHaveBeenCalledWith({ type: 'cleared', site: null });
    expect(listener).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'added' }));
  });

  it('rejects an invalid cap', () => {
    expect(() => makeStore({ maxRequests: 0 })).toThrow(/positive integer/);
  });
});
