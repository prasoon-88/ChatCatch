import { err, ok } from '../../result.ts';
import type { FilterField } from '../filter-field.ts';

export const hasField: FilterField = {
  id: 'has',
  description: 'A request or response header is present',
  examples: ['authorization', 'set-cookie'],
  compile(value) {
    const name = value.trim().toLowerCase();
    if (name === '') return err('Missing a header name.');
    return ok(
      (request) =>
        request.requestHeaders.some((h) => h.name.toLowerCase() === name) ||
        request.responseHeaders.some((h) => h.name.toLowerCase() === name),
    );
  },
};
