import type { Registry } from '../registry.ts';
import type { NetworkRequest } from '../request/network-request.ts';
import type { FilterField } from './filter-field.ts';

export type Suggestion =
  | { type: 'key'; field: FilterField }
  | { type: 'value'; key: string; value: string; count: number };

/**
 * Autocomplete for the word being typed: keys that start with it, or, after `key:`,
 * values seen in this session ordered by how many requests match.
 */
export function suggest(
  word: string,
  fields: Registry<FilterField>,
  requests: readonly NetworkRequest[],
  limit = 8,
): Suggestion[] {
  const colon = word.indexOf(':');
  const bare = word.replace(/^-/, '').toLowerCase();
  if (colon === -1) {
    return fields.items
      .filter((field) => bare === '' || field.id.startsWith(bare))
      .slice(0, limit)
      .map((field) => ({ type: 'key', field }));
  }
  const key = bare.slice(0, bare.indexOf(':'));
  const partial = bare.slice(bare.indexOf(':') + 1);
  const field = fields.get(key);
  if (!field?.suggest) return [];
  const values = field.suggest(requests).filter((value) => value.toLowerCase().startsWith(partial));
  const scored = values.map((value) => {
    const compiled = field.compile(value);
    const count = compiled.ok ? requests.filter(compiled.value).length : 0;
    return { type: 'value' as const, key, value, count };
  });
  return scored.sort((a, b) => b.count - a.count).slice(0, limit);
}
