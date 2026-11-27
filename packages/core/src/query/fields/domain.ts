import { err, ok } from '../../result.ts';
import type { FilterField } from '../filter-field.ts';
import { globToRegExp } from '../glob.ts';

export const domainField: FilterField = {
  id: 'domain',
  description: 'Host name, * matches any part',
  examples: ['api.example.com', '*.example.com', 'api.*'],
  compile(value) {
    const patterns = value.split(',').map((d) => d.trim()).filter(Boolean).map(globToRegExp);
    if (patterns.length === 0) return err('Missing a domain.');
    return ok((request) => {
      const hostname = request.host.replace(/:\d+$/, '');
      return patterns.some((pattern) => pattern.test(hostname));
    });
  },
  suggest: (requests) => [...new Set(requests.map((r) => r.host.replace(/:\d+$/, '')).filter(Boolean))].sort(),
};
