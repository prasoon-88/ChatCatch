import { err, ok, type Result } from '../result.ts';
import type { Registry } from '../registry.ts';
import type { NetworkRequest } from '../request/network-request.ts';
import type { FilterField, Predicate } from './filter-field.ts';
import { parseFilter } from './parse.ts';

export interface FilterError {
  start: number;
  end: number;
  message: string;
}

export interface CompiledFilter {
  predicate: Predicate;
  /** Number of terms applied; 0 means the filter matches everything. */
  termCount: number;
}

/**
 * Compiles filter text into one predicate. Invalid terms are returned as errors with their
 * position so the filter bar can underline them; nothing is silently ignored.
 */
export function compileFilter(input: string, fields: Registry<FilterField>): Result<CompiledFilter, FilterError[]> {
  const errors: FilterError[] = [];
  const predicates: Predicate[] = [];
  for (const term of parseFilter(input)) {
    let predicate: Predicate;
    if (term.type === 'field') {
      const field = fields.get(term.key);
      if (!field) {
        const known = fields.items.map((f) => `${f.id}:`).join(', ');
        errors.push({ start: term.start, end: term.end, message: `Unknown filter "${term.key}:". Try ${known}` });
        continue;
      }
      const compiled = field.compile(term.value);
      if (!compiled.ok) {
        errors.push({ start: term.start, end: term.end, message: `${term.key}: ${compiled.error}` });
        continue;
      }
      predicate = compiled.value;
    } else {
      const needle = term.value.toLowerCase();
      predicate = (request) => matchesText(request, needle);
    }
    predicates.push(term.negated ? (request) => !predicate(request) : predicate);
  }
  if (errors.length > 0) return err(errors);
  return ok({
    predicate: (request) => predicates.every((p) => p(request)),
    termCount: predicates.length,
  });
}

function matchesText(request: NetworkRequest, needle: string): boolean {
  return (
    request.url.toLowerCase().includes(needle) ||
    request.method.toLowerCase() === needle ||
    String(request.status) === needle ||
    request.kind === needle
  );
}

/** Applies a compiled filter, keeping capture order. */
export function filterRequests(requests: readonly NetworkRequest[], filter: CompiledFilter): NetworkRequest[] {
  return filter.termCount === 0 ? requests.slice() : requests.filter(filter.predicate);
}
