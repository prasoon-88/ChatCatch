import { err, ok, type Result } from '../result.ts';

export type Comparison = (actual: number) => boolean;

/**
 * Parses `>=400`, `<1mb`, `400-499`, `4xx`, `200,201` and plain values into a comparison.
 * `parseValue` turns one operand into a number (for example "100kb" into bytes).
 */
export function parseComparison(
  input: string,
  parseValue: (operand: string) => number | null,
): Result<Comparison, string> {
  const value = input.trim();
  if (value === '') return err('Missing a value.');
  if (value.includes(',')) {
    const parts = value.split(',').map((part) => parseComparison(part, parseValue));
    const failed = parts.find((part) => !part.ok);
    if (failed && !failed.ok) return failed;
    const comparisons = parts.flatMap((part) => (part.ok ? [part.value] : []));
    return ok((actual) => comparisons.some((compare) => compare(actual)));
  }
  const wildcard = /^(\d)xx$/i.exec(value);
  if (wildcard?.[1]) {
    const base = Number(wildcard[1]) * 100;
    return ok((actual) => actual >= base && actual < base + 100);
  }
  const range = /^([^<>=-][^-]*)-([^-]+)$/.exec(value);
  if (range?.[1] && range[2]) {
    const low = parseValue(range[1]);
    const high = parseValue(range[2]);
    if (low === null || high === null) return err(`"${value}" is not a valid range.`);
    return ok((actual) => actual >= low && actual <= high);
  }
  const op = /^(>=|<=|>|<|=)?(.+)$/.exec(value);
  const operand = op?.[2] ? parseValue(op[2]) : null;
  if (operand === null) return err(`"${value}" is not a valid value.`);
  switch (op?.[1]) {
    case '>=':
      return ok((actual) => actual >= operand);
    case '<=':
      return ok((actual) => actual <= operand);
    case '>':
      return ok((actual) => actual > operand);
    case '<':
      return ok((actual) => actual < operand);
    default:
      return ok((actual) => actual === operand);
  }
}

const SIZE_UNITS: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 };
const TIME_UNITS: Record<string, number> = { ms: 1, s: 1000, m: 60_000, min: 60_000 };

export const parseInteger = (operand: string): number | null =>
  /^\d+$/.test(operand.trim()) ? Number(operand.trim()) : null;

const withUnits = (units: Record<string, number>, defaultUnit: string) => (operand: string): number | null => {
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]*)$/i.exec(operand.trim());
  if (!match?.[1]) return null;
  const factor = units[(match[2] || defaultUnit).toLowerCase()];
  return factor === undefined ? null : Number(match[1]) * factor;
};

/** Bytes; bare numbers are bytes. */
export const parseSize = withUnits(SIZE_UNITS, 'b');
/** Milliseconds; bare numbers are milliseconds. */
export const parseDuration = withUnits(TIME_UNITS, 'ms');
