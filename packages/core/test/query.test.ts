import { describe, expect, it } from 'vitest';
import {
  compileFilter,
  createRegistry,
  DEFAULT_FILTER_FIELDS,
  filterRequests,
  parseComparison,
  parseDuration,
  parseFilter,
  parseInteger,
  parseSize,
  suggest,
  type NetworkRequest,
} from '../src/index.ts';
import { captured, makeStore } from './helpers.ts';

const fields = createRegistry(DEFAULT_FILTER_FIELDS);

async function sample(): Promise<NetworkRequest[]> {
  const { store } = makeStore();
  await store.add(captured({ url: 'https://api.example.com/v1/users', method: 'GET', status: 200, durationMs: 40 }));
  await store.add(
    captured({
      url: 'https://api.example.com/v1/orders',
      method: 'POST',
      status: 201,
      durationMs: 2500,
      requestHeaders: [{ name: 'Authorization', value: 'Bearer abcdefghijklmnopqrstuvwxyz' }],
    }),
  );
  await store.add(captured({ url: 'https://cdn.example.net/logo.png', status: 404, durationMs: 12, responseHeaders: [{ name: 'content-type', value: 'image/png' }], responseBody: { mimeType: 'image/png', encoding: 'base64', content: 'AAAA' } }));
  await store.add(
    captured({
      url: 'https://api.example.com/graphql',
      method: 'POST',
      status: 500,
      durationMs: 300,
      requestBody: { mimeType: 'application/json', encoding: 'text', content: '{"query":"{ me { id } }"}' },
      responseBody: { mimeType: 'application/json', encoding: 'text', content: 'x'.repeat(200 * 1024) },
    }),
  );
  return [...store.list()];
}

function run(filter: string, requests: readonly NetworkRequest[]): string[] {
  const compiled = compileFilter(filter, fields);
  if (!compiled.ok) throw new Error(compiled.error.map((e) => e.message).join('; '));
  return filterRequests(requests, compiled.value).map((r) => r.path);
}

describe('parseFilter', () => {
  it('splits field terms, text, quotes and negation with positions', () => {
    expect(parseFilter('status:>=400 -method:GET "desk lamp" users')).toEqual([
      { type: 'field', key: 'status', value: '>=400', negated: false, start: 0, end: 12 },
      { type: 'field', key: 'method', value: 'GET', negated: true, start: 13, end: 24 },
      { type: 'text', value: 'desk lamp', negated: false, start: 25, end: 36 },
      { type: 'text', value: 'users', negated: false, start: 37, end: 42 },
    ]);
  });

  it('keeps quoted field values together and lowercases keys', () => {
    expect(parseFilter('Domain:"a b"')).toEqual([{ type: 'field', key: 'domain', value: 'a b', negated: false, start: 0, end: 12 }]);
  });

  it('treats a URL as text, not as a filter key', () => {
    expect(parseFilter('https://api.example.com/v1')).toEqual([
      { type: 'text', value: 'https://api.example.com/v1', negated: false, start: 0, end: 26 },
    ]);
  });

  it('returns no terms for blank input', () => {
    expect(parseFilter('   ')).toEqual([]);
  });
});

describe('parseComparison', () => {
  const check = (input: string, parse: (s: string) => number | null, yes: number[], no: number[]) => {
    const result = parseComparison(input, parse);
    if (!result.ok) throw new Error(result.error);
    for (const n of yes) expect(result.value(n), `${input} should match ${n}`).toBe(true);
    for (const n of no) expect(result.value(n), `${input} should not match ${n}`).toBe(false);
  };

  it('supports operators, ranges, Nxx and lists', () => {
    check('>=400', parseInteger, [400, 503], [399]);
    check('<300', parseInteger, [200], [300]);
    check('4xx', parseInteger, [400, 499], [399, 500]);
    check('500-503', parseInteger, [500, 503], [499, 504]);
    check('200,201', parseInteger, [200, 201], [204]);
    check('204', parseInteger, [204], [200]);
  });

  it('parses size and duration units', () => {
    expect(parseSize('100kb')).toBe(102_400);
    expect(parseSize('1.5mb')).toBe(1.5 * 1024 ** 2);
    expect(parseSize('12')).toBe(12);
    expect(parseDuration('2s')).toBe(2000);
    expect(parseDuration('1min')).toBe(60_000);
    expect(parseSize('5parsecs')).toBeNull();
  });

  it('returns an error for bad values instead of matching nothing', () => {
    expect(parseComparison('', parseInteger)).toEqual({ ok: false, error: 'Missing a value.' });
    expect(parseComparison('>=abc', parseInteger)).toEqual({ ok: false, error: '">=abc" is not a valid value.' });
    expect(parseComparison('200,abc', parseInteger).ok).toBe(false);
  });
});

describe('compileFilter', () => {
  it('filters by every built-in field', async () => {
    const requests = await sample();
    expect(run('status:>=400', requests)).toEqual(['/logo.png', '/graphql']);
    expect(run('method:post', requests)).toEqual(['/v1/orders', '/graphql']);
    expect(run('domain:cdn.*', requests)).toEqual(['/logo.png']);
    expect(run('domain:*.example.com', requests)).toEqual(['/v1/users', '/v1/orders', '/graphql']);
    expect(run('type:image', requests)).toEqual(['/logo.png']);
    expect(run('type:graphql', requests)).toEqual(['/graphql']);
    expect(run('size:>100kb', requests)).toEqual(['/graphql']);
    expect(run('time:>2s', requests)).toEqual(['/v1/orders']);
    expect(run('has:authorization', requests)).toEqual(['/v1/orders']);
  });

  it('combines terms with AND, supports negation and free text', async () => {
    const requests = await sample();
    expect(run('method:POST -status:5xx', requests)).toEqual(['/v1/orders']);
    expect(run('users', requests)).toEqual(['/v1/users']);
    expect(run('-api.example.com', requests)).toEqual(['/logo.png']);
    expect(run('404', requests)).toEqual(['/logo.png']);
  });

  it('matches everything for an empty filter', async () => {
    const requests = await sample();
    const compiled = compileFilter('', fields);
    expect(compiled.ok && compiled.value.termCount).toBe(0);
    expect(run('', requests)).toHaveLength(4);
  });

  it('reports unknown keys and bad values with their positions', () => {
    const compiled = compileFilter('users colour:red status:abc', fields);
    expect(compiled.ok).toBe(false);
    if (compiled.ok) return;
    expect(compiled.error).toEqual([
      { start: 6, end: 16, message: 'Unknown filter "colour:". Try status:, method:, domain:, type:, size:, time:, has:' },
      { start: 17, end: 27, message: 'status: "abc" is not a valid value.' },
    ]);
  });

  it('rejects empty values', () => {
    const compiled = compileFilter('method:', fields);
    expect(compiled).toEqual({ ok: false, error: [{ start: 0, end: 7, message: 'method: Missing a method.' }] });
  });
});

describe('suggest', () => {
  it('suggests keys by prefix', async () => {
    const requests = await sample();
    expect(suggest('s', fields, requests).map((s) => (s.type === 'key' ? s.field.id : ''))).toEqual(['status', 'size']);
    expect(suggest('', fields, requests)).toHaveLength(DEFAULT_FILTER_FIELDS.length);
  });

  it('suggests values seen in the session, most frequent first, with counts', async () => {
    const requests = await sample();
    expect(suggest('method:', fields, requests)).toEqual([
      { type: 'value', key: 'method', value: 'GET', count: 2 },
      { type: 'value', key: 'method', value: 'POST', count: 2 },
    ]);
    expect(suggest('-domain:a', fields, requests)).toEqual([
      { type: 'value', key: 'domain', value: 'api.example.com', count: 3 },
    ]);
  });

  it('returns nothing for fields without suggestions or unknown keys', async () => {
    const requests = await sample();
    expect(suggest('size:', fields, requests)).toEqual([]);
    expect(suggest('nope:', fields, requests)).toEqual([]);
  });
});
