import { ok } from '../../result.ts';
import { parseComparison, parseDuration } from '../comparison.ts';
import type { FilterField } from '../filter-field.ts';

export const timeField: FilterField = {
  id: 'time',
  description: 'Total duration, units ms, s, min',
  examples: ['>500ms', '>2s'],
  compile(value) {
    const comparison = parseComparison(value, parseDuration);
    return comparison.ok ? ok((request) => comparison.value(request.durationMs)) : comparison;
  },
};
