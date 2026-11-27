import { ok } from '../../result.ts';
import { parseComparison, parseSize } from '../comparison.ts';
import type { FilterField } from '../filter-field.ts';

export const sizeField: FilterField = {
  id: 'size',
  description: 'Response body size, units b, kb, mb',
  examples: ['>100kb', '<1mb'],
  compile(value) {
    const comparison = parseComparison(value, parseSize);
    return comparison.ok ? ok((request) => comparison.value(request.responseBody?.size ?? 0)) : comparison;
  },
};
