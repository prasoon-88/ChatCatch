import { err, ok } from '../../result.ts';
import type { FilterField } from '../filter-field.ts';

export const methodField: FilterField = {
  id: 'method',
  description: 'HTTP method, several separated by commas',
  examples: ['POST', 'get,head'],
  compile(value) {
    const methods = new Set(value.split(',').map((m) => m.trim().toUpperCase()).filter(Boolean));
    if (methods.size === 0) return err('Missing a method.');
    return ok((request) => methods.has(request.method));
  },
  suggest: (requests) => [...new Set(requests.map((r) => r.method))].sort(),
};
