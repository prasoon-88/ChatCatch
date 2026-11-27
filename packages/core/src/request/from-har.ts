import { err, ok, type Result } from '../result.ts';
import type { HarEntry } from './har.ts';
import type { CapturedBody, CapturedRequest } from './network-request.ts';

export interface HarNormalizeError {
  kind: 'invalid-har-entry';
  message: string;
}

/**
 * Turns a HAR entry into a CapturedRequest.
 * `responseContent` overrides the entry's own content: chrome.devtools.network delivers
 * bodies separately through getContent(content, encoding).
 */
export function fromHarEntry(
  entry: HarEntry,
  responseContent?: { content: string | null; encoding: string | null },
): Result<CapturedRequest, HarNormalizeError> {
  const startedAt = Date.parse(entry.startedDateTime);
  if (Number.isNaN(startedAt)) {
    return err({ kind: 'invalid-har-entry', message: `Invalid startedDateTime "${entry.startedDateTime}".` });
  }
  if (!entry.request.url || !entry.request.method) {
    return err({ kind: 'invalid-har-entry', message: 'HAR entry has no request URL or method.' });
  }
  const response = entry.response;
  const contentText = responseContent ? responseContent.content : (response.content.text ?? null);
  const contentEncoding = responseContent ? responseContent.encoding : (response.content.encoding ?? null);
  return ok({
    url: entry.request.url,
    method: entry.request.method.toUpperCase(),
    status: response.status,
    statusText: response.statusText,
    httpVersion: response.httpVersion ?? entry.request.httpVersion ?? null,
    startedAt,
    durationMs: Math.max(0, entry.time),
    requestHeaders: entry.request.headers.map(({ name, value }) => ({ name, value })),
    responseHeaders: response.headers.map(({ name, value }) => ({ name, value })),
    requestBody: toRequestBody(entry),
    responseBody: toBody(response.content.mimeType ?? '', contentText, contentEncoding),
    transferSize: typeof response._transferSize === 'number' && response._transferSize >= 0 ? response._transferSize : null,
    resourceType: entry._resourceType ?? null,
  });
}

function toRequestBody(entry: HarEntry): CapturedBody | null {
  const post = entry.request.postData;
  if (!post || post.text === undefined) return null;
  return { mimeType: post.mimeType ?? '', encoding: 'text', content: post.text };
}

function toBody(mimeType: string, content: string | null, encoding: string | null): CapturedBody | null {
  if (content === null || content === '') return null;
  if (encoding !== 'base64') return { mimeType, encoding: 'text', content };
  if (isTextMime(mimeType)) return { mimeType, encoding: 'text', content: decodeBase64Utf8(content) };
  return { mimeType, encoding: 'base64', content };
}

const TEXT_MIME = /^(text\/|application\/(json|.*\+json|javascript|xml|.*\+xml|x-www-form-urlencoded|graphql|x-ndjson))/i;

/** Text bodies that arrive base64-encoded are decoded so they can be searched and masked. */
export function isTextMime(mimeType: string): boolean {
  return TEXT_MIME.test(mimeType);
}

/** Decodes base64 into UTF-8 text using web-standard globals available in browsers and Node. */
export function decodeBase64Utf8(base64: string): string {
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}
