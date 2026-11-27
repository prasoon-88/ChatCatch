import { err, ok } from '../../result.ts';
import type { FilterField } from '../filter-field.ts';

export const typeField: FilterField = {
  id: 'type',
  description: 'Request type: json, graphql, stream, websocket, image, ai and more',
  examples: ['json', 'graphql', 'stream,websocket'],
  compile(value) {
    const kinds = new Set(value.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean));
    if (kinds.size === 0) return err('Missing a type.');
    return ok((request) => kinds.has(request.kind));
  },
  suggest: (requests) => [...new Set(requests.map((r) => r.kind))].sort(),
};
