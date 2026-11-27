import { describe, expect, it } from 'vitest';
import { compileFilter, createRegistry, DEFAULT_FILTER_FIELDS, filterRequests } from '../src/index.ts';
import { captured, makeStore } from './helpers.ts';

const BUDGET_MS = 100;

describe('performance budget', () => {
  it('filters 10,000 requests in under 100 ms', async () => {
    const { store } = makeStore({ maxRequests: 10_000 });
    const methods = ['GET', 'POST', 'PUT', 'DELETE'];
    for (let i = 0; i < 10_000; i += 1) {
      await store.add(
        captured({
          url: `https://api${i % 7}.example.com/v1/items/${i}?page=${i % 13}`,
          method: methods[i % methods.length] ?? 'GET',
          status: [200, 201, 304, 404, 500][i % 5] ?? 200,
          durationMs: i % 3000,
        }),
      );
    }
    const requests = store.list();
    expect(requests).toHaveLength(10_000);
    const fields = createRegistry(DEFAULT_FILTER_FIELDS);
    const filter = 'status:>=400 method:GET,POST domain:api*.example.com -items/99 time:>100ms';

    // Warm up the JIT once, then take the best of five runs to keep CI noise out.
    const timings: number[] = [];
    let matched = 0;
    for (let run = 0; run < 6; run += 1) {
      const start = performance.now();
      const compiled = compileFilter(filter, fields);
      if (!compiled.ok) throw new Error('filter should compile');
      matched = filterRequests(requests, compiled.value).length;
      timings.push(performance.now() - start);
    }
    expect(matched).toBeGreaterThan(0);
    expect(Math.min(...timings.slice(1))).toBeLessThan(BUDGET_MS);
  });
});
