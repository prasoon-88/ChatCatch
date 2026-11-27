import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openIndexedDbBodyStore } from '../src/storage/indexeddb-body-store.ts';

const body = (content: string) => ({ mimeType: 'application/json', encoding: 'text' as const, content });

describe('IndexedDB body store', () => {
  it('saves, reads, deletes and clears bodies', async () => {
    const store = await openIndexedDbBodyStore('test', new IDBFactory());
    await store.put('r1:response', body('{"a":1}'));
    await store.put('r2:response', body('{"b":2}'));
    await store.put('r3:request', body('{"c":3}'));
    expect(await store.get('r1:response')).toEqual(body('{"a":1}'));

    await store.delete(['r1:response', 'missing']);
    expect(await store.get('r1:response')).toBeUndefined();
    expect(await store.get('r2:response')).toEqual(body('{"b":2}'));

    await store.clear();
    expect(await store.get('r2:response')).toBeUndefined();
    expect(await store.get('r3:request')).toBeUndefined();
  });

  it('keeps bodies across reopen, which is how the log survives a reload', async () => {
    const factory = new IDBFactory();
    const first = await openIndexedDbBodyStore('session', factory);
    await first.put('r1:response', body('kept'));
    const second = await openIndexedDbBodyStore('session', factory);
    expect(await second.get('r1:response')).toEqual(body('kept'));
  });

  it('reports a failed open with an actionable message', async () => {
    const broken = { open: () => { throw new Error('blocked by browser policy'); } } as unknown as IDBFactory;
    await expect(openIndexedDbBodyStore('x', broken)).rejects.toThrow(
      'Could not open the database for a request body in local storage (IndexedDB): blocked by browser policy',
    );
  });
});
