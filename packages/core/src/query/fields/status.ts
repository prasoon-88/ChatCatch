import { ok } from '../../result.ts';
import { parseComparison, parseInteger } from '../comparison.ts';
import type { FilterField } from '../filter-field.ts';

export const statusField: FilterField = {
  id: 'status',
  description: 'HTTP status, ranges like >=400 or 4xx',
  examples: ['200', '>=400', '4xx', '500-599'],
  compile(value) {
    const comparison = parseComparison(value, parseInteger);
    return comparison.ok ? ok((request) => comparison.value(request.status)) : comparison;
  },
  suggest: (requests) => [...new Set(requests.map((r) => String(r.status)))].sort(),
};
