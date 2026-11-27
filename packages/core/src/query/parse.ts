/** One whitespace-separated piece of a filter, with its position for error highlighting. */
export type FilterTerm =
  | { type: 'field'; key: string; value: string; negated: boolean; start: number; end: number }
  | { type: 'text'; value: string; negated: boolean; start: number; end: number };

const TERM = /(-?)(?:([a-z][a-z0-9_]*):("(?:[^"\\]|\\.)*"|\S*)|"((?:[^"\\]|\\.)*)"|(\S+))/gi;

const unquote = (value: string) =>
  value.startsWith('"') && value.endsWith('"') && value.length >= 2
    ? value.slice(1, -1).replace(/\\(.)/g, '$1')
    : value;

/**
 * Splits a filter into terms. `key:value` becomes a field term, anything else is free text.
 * Quotes keep spaces together ("desk lamp", path:"/a b"). A leading `-` negates a term.
 * Whether a key exists is decided later, by the field registry.
 */
export function parseFilter(input: string): FilterTerm[] {
  const terms: FilterTerm[] = [];
  for (const match of input.matchAll(TERM)) {
    const [whole, minus, key, fieldValue, quoted, bare] = match;
    const start = match.index;
    const end = start + whole.length;
    const negated = minus === '-';
    if (key !== undefined && fieldValue !== undefined && !fieldValue.startsWith('//')) {
      terms.push({ type: 'field', key: key.toLowerCase(), value: unquote(fieldValue), negated, start, end });
    } else if (quoted !== undefined) {
      terms.push({ type: 'text', value: quoted.replace(/\\(.)/g, '$1'), negated, start, end });
    } else {
      // Bare words, and things like "https://…" whose colon is not a filter key.
      const text = key !== undefined ? whole.slice(negated ? 1 : 0) : (bare ?? '');
      if (text !== '') terms.push({ type: 'text', value: text, negated, start, end });
    }
  }
  return terms;
}
