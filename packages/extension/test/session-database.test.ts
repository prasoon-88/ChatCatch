import { IDBFactory } from 'fake-indexeddb';
import { UI_TEXT } from '@netsift/constants';
import { describe, expect, it } from 'vitest';
import { createRedactor, createSessionStore, DEFAULT_CLASSIFIERS, DEFAULT_REDACTION_RULES } from '@netsift/core';
import { openSessionDatabase } from '../src/storage/session-database.ts';

const body = (content: string) => ({ mimeType: 'application/json', encoding: 'text' as const, content });

describe('session database', () => {
  it('saves, reads, deletes and clears bodies', async () => {
    const { bodies } = await openSessionDatabase('test', new IDBFactory());
    await bodies.put('r1:response', body('{"a":1}'));
    await bodies.put('r2:response', body('{"b":2}'));
    expect(await bodies.get('r1:response')).toEqual(body('{"a":1}'));
    await bodies.delete(['r1:response', 'missing']);
    expect(await bodies.get('r1:response')).toBeUndefined();
    await bodies.clear();
    expect(await bodies.get('r2:response')).toBeUndefined();
  });

  it('keeps the session across a restart of the background worker', async () => {
    const factory = new IDBFactory();
    const make = async () => {
      const db = await openSessionDatabase('session', factory);
      return createSessionStore({
        bodyStore: db.bodies,
        recordStore: db.records,
        redactor: createRedactor(DEFAULT_REDACTION_RULES),
        classifiers: DEFAULT_CLASSIFIERS,
        maxRequests: 10,
      });
    };
    const first = await make();
    await first.restore();
    const saved = await first.add({
      url: 'https://shop.example.com/api/cart',
      method: 'GET',
      status: 200,
      statusText: 'OK',
      httpVersion: null,
      startedAt: 1,
      durationMs: 2,
      requestHeaders: [],
      responseHeaders: [],
      requestBody: null,
      responseBody: body('{"items":[]}'),
      transferSize: null,
      resourceType: 'fetch',
      context: { site: 'https://shop.example.com', tabId: 4 },
    });
    const second = await make();
    expect(await second.restore()).toBe(1);
    expect(second.list()).toEqual([saved]);
    expect(await second.getBody(saved.responseBody!)).toEqual(body('{"items":[]}'));
  });

  it('reports a failed open with an actionable message', async () => {
    const broken = { open: () => { throw new Error('blocked by browser policy'); } } as unknown as IDBFactory;
    await expect(openSessionDatabase('x', broken)).rejects.toThrow(
      UI_TEXT.errorStorage('open the database', 'blocked by browser policy'),
    );
  });
});
