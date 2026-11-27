import type { CapturedBody, CapturedRequest, CaptureContext, Header } from '@netsift/core';
import { bodyFromBytes, textBody } from '../capture/encode.ts';

/** The parts of chrome.webRequest event details this module reads. Plain data, so it is testable. */
export interface WebRequestStart {
  requestId: string;
  url: string;
  method: string;
  type: string;
  tabId: number;
  timeStamp: number;
  requestBody?: { formData?: Record<string, string[]>; raw?: { bytes?: ArrayBuffer; file?: string }[]; error?: string } | null;
}

export interface WebRequestHeaders {
  requestId: string;
  requestHeaders?: { name: string; value?: string | undefined }[] | undefined;
}

export interface WebRequestEnd {
  requestId: string;
  timeStamp: number;
  statusCode?: number;
  statusLine?: string;
  responseHeaders?: { name: string; value?: string | undefined }[] | undefined;
  fromCache?: boolean;
  error?: string;
}

interface Pending {
  start: WebRequestStart;
  requestHeaders: Header[];
}

const headers = (list: { name: string; value?: string | undefined }[] | undefined): Header[] =>
  (list ?? []).map((h) => ({ name: h.name, value: h.value ?? '' }));

/** Maps Chrome resource types to the names the rest of the extension uses. */
const RESOURCE_TYPE: Record<string, string> = {
  xmlhttprequest: 'fetch',
  main_frame: 'document',
  sub_frame: 'document',
  stylesheet: 'stylesheet',
  script: 'script',
  image: 'image',
  font: 'font',
  media: 'media',
  websocket: 'websocket',
  ping: 'ping',
  csp_report: 'csp-report',
  object: 'other',
  other: 'other',
};

/**
 * Collects the start, headers and end of one Chrome request into a CapturedRequest.
 * Requests that never end (the tab closed) are dropped after `maxPending` new ones arrive.
 */
export function createWebRequestCollector(maxPending = 2_000) {
  const pending = new Map<string, Pending>();

  return {
    start(details: WebRequestStart) {
      pending.set(details.requestId, { start: details, requestHeaders: [] });
      if (pending.size > maxPending) {
        const oldest = pending.keys().next().value;
        if (oldest !== undefined) pending.delete(oldest);
      }
    },
    headers(details: WebRequestHeaders) {
      const entry = pending.get(details.requestId);
      if (entry) entry.requestHeaders = headers(details.requestHeaders);
    },
    /** Returns the finished request, or null when its start was never seen. */
    end(details: WebRequestEnd, context: CaptureContext): { request: CapturedRequest; chromeType: string } | null {
      const entry = pending.get(details.requestId);
      if (!entry) return null;
      pending.delete(details.requestId);
      const { start } = entry;
      const responseHeaders = headers(details.responseHeaders);
      const failed = details.error !== undefined;
      const status = failed ? 0 : (details.statusCode ?? 0);
      return {
        chromeType: start.type,
        request: {
          url: start.url,
          method: start.method.toUpperCase(),
          status,
          statusText: failed ? details.error! : statusText(details.statusLine, status, details.fromCache),
          httpVersion: httpVersion(details.statusLine),
          startedAt: start.timeStamp,
          durationMs: Math.max(0, details.timeStamp - start.timeStamp),
          requestHeaders: entry.requestHeaders,
          responseHeaders,
          requestBody: requestBody(start, entry.requestHeaders),
          responseBody: null,
          transferSize: null,
          resourceType: RESOURCE_TYPE[start.type] ?? start.type,
          context,
        },
      };
    },
    size: () => pending.size,
  };
}

function httpVersion(statusLine: string | undefined): string | null {
  const match = statusLine && /^(HTTP\/[\d.]+)/i.exec(statusLine);
  return match ? match[1]!.toUpperCase() : null;
}

function statusText(statusLine: string | undefined, status: number, fromCache: boolean | undefined): string {
  const text = statusLine?.replace(/^HTTP\/[\d.]+\s+\d+\s*/i, '').trim() ?? '';
  return fromCache ? `${text || String(status)} (from cache)` : text;
}

function requestBody(start: WebRequestStart, requestHeaders: Header[]): CapturedBody | null {
  const body = start.requestBody;
  if (!body) return null;
  const contentType = requestHeaders.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '';
  if (body.formData) {
    const params = new URLSearchParams();
    for (const [name, values] of Object.entries(body.formData)) for (const value of values) params.append(name, value);
    return textBody(params.toString(), 'application/x-www-form-urlencoded', Number.MAX_SAFE_INTEGER).body;
  }
  const parts = (body.raw ?? []).filter((part) => part.bytes);
  if (parts.length === 0) return null;
  const total = parts.reduce((n, part) => n + part.bytes!.byteLength, 0);
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    bytes.set(new Uint8Array(part.bytes!), offset);
    offset += part.bytes!.byteLength;
  }
  return bodyFromBytes(bytes, contentType, Number.MAX_SAFE_INTEGER).body;
}
