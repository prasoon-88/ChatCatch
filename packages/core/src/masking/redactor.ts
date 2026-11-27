import type { CapturedBody, Header } from '../request/network-request.ts';
import { maskSecret, MASK } from './mask.ts';
import type { RedactionRules } from './rules.ts';

export interface Masked<T> {
  value: T;
  /** Number of values masked. */
  count: number;
}

export interface Redactor {
  headers(headers: readonly Header[]): Masked<Header[]>;
  url(url: string): Masked<string>;
  text(text: string): Masked<string>;
  body(body: CapturedBody | null): Masked<CapturedBody | null>;
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Masks secrets. Runs once, inside the session store, before anything is stored or shown,
 * so viewers, exporters and the clipboard never see a raw secret.
 */
export function createRedactor(rules: RedactionRules): Redactor {
  const headerNames = new Set(rules.headerNames.map((name) => name.toLowerCase()));
  const queryParams = new Set(rules.queryParams.map((name) => name.toLowerCase()));
  const fieldAlternation = rules.fieldNames.map(escapeRegex).join('|');
  const jsonField = new RegExp(`("(?:${fieldAlternation})"\\s*:\\s*")((?:[^"\\\\]|\\\\.)*)(")`, 'gi');
  const formField = new RegExp(`(^|[&?])((?:${fieldAlternation})=)([^&]*)`, 'gi');

  const maskPatterns = (input: string): Masked<string> => {
    let count = 0;
    let value = input;
    for (const { regex } of rules.patterns) {
      value = value.replace(regex, (match: string, scheme?: string, token?: string) => {
        if (typeof scheme === 'string' && typeof token === 'string' && /^(Bearer|Basic)$/.test(scheme)) {
          if (token.startsWith(MASK)) return match;
          count++;
          return `${scheme} ${maskSecret(token)}`;
        }
        if (match.startsWith(MASK)) return match;
        count++;
        return maskSecret(match);
      });
    }
    return { value, count };
  };

  const text = (input: string): Masked<string> => {
    let count = 0;
    let value = input.replace(jsonField, (_m, open: string, secret: string, close: string) => {
      if (secret === '' || secret.startsWith(MASK)) return `${open}${secret}${close}`;
      count++;
      return `${open}${maskSecret(secret)}${close}`;
    });
    value = value.replace(formField, (_m, lead: string, key: string, secret: string) => {
      if (secret === '' || secret.startsWith(MASK)) return `${lead}${key}${secret}`;
      count++;
      return `${lead}${key}${encodeURIComponent(maskSecret(decodeSafe(secret)))}`;
    });
    const patterned = maskPatterns(value);
    return { value: patterned.value, count: count + patterned.count };
  };

  const headerValue = (name: string, value: string): Masked<string> => {
    const lower = name.toLowerCase();
    if (!headerNames.has(lower)) return maskPatterns(value);
    if (lower === 'cookie') return maskCookiePairs(value, '; ');
    if (lower === 'set-cookie') {
      const [pair = '', ...attributes] = value.split(';');
      const masked = maskCookiePairs(pair, '; ');
      return { value: [masked.value, ...attributes].join(';'), count: masked.count };
    }
    const scheme = /^(Bearer|Basic|Token|Digest)\s+(.+)$/i.exec(value);
    if (scheme?.[1] && scheme[2]) return { value: `${scheme[1]} ${maskSecret(scheme[2])}`, count: 1 };
    return { value: maskSecret(value), count: 1 };
  };

  return {
    headers(headers) {
      let count = 0;
      const value = headers.map(({ name, value: raw }) => {
        const masked = headerValue(name, raw);
        count += masked.count;
        return { name, value: masked.value };
      });
      return { value, count };
    },
    url(url) {
      const queryStart = url.indexOf('?');
      if (queryStart === -1) return maskPatterns(url);
      let count = 0;
      const [base, rest = ''] = [url.slice(0, queryStart), url.slice(queryStart + 1)];
      const hashStart = rest.indexOf('#');
      const query = hashStart === -1 ? rest : rest.slice(0, hashStart);
      const hash = hashStart === -1 ? '' : rest.slice(hashStart);
      const params = query.split('&').map((pair) => {
        const eq = pair.indexOf('=');
        if (eq === -1) return pair;
        const key = pair.slice(0, eq);
        const raw = pair.slice(eq + 1);
        if (!queryParams.has(decodeSafe(key).toLowerCase()) || raw === '') return pair;
        count++;
        return `${key}=${encodeURIComponent(maskSecret(decodeSafe(raw)))}`;
      });
      const patterned = maskPatterns(`${base}?${params.join('&')}${hash}`);
      return { value: patterned.value, count: count + patterned.count };
    },
    text,
    body(body) {
      if (!body || body.encoding !== 'text') return { value: body, count: 0 };
      const masked = text(body.content);
      return { value: { ...body, content: masked.value }, count: masked.count };
    },
  };
}

function maskCookiePairs(input: string, separator: string): Masked<string> {
  let count = 0;
  const value = input
    .split(/;\s*/)
    .filter((pair) => pair.length > 0)
    .map((pair) => {
      const eq = pair.indexOf('=');
      if (eq === -1) return pair;
      count++;
      return `${pair.slice(0, eq)}=${maskSecret(pair.slice(eq + 1))}`;
    })
    .join(separator);
  return { value, count };
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    // Malformed percent-encoding: mask the raw text rather than fail the whole request.
    return value;
  }
}
