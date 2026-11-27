/** An HTTP header. Kept as a list because names may repeat (Set-Cookie). */
export interface Header {
  name: string;
  value: string;
}

/** How a body's text is encoded in storage. Binary bodies stay base64 and are never masked. */
export type BodyEncoding = 'text' | 'base64';

/** A request or response body as captured, before it is stored. */
export interface CapturedBody {
  mimeType: string;
  encoding: BodyEncoding;
  content: string;
}

/** A finished request as a capture source hands it to the store. Nothing is masked yet. */
export interface CapturedRequest {
  url: string;
  method: string;
  status: number;
  statusText: string;
  httpVersion: string | null;
  startedAt: number;
  durationMs: number;
  requestHeaders: Header[];
  responseHeaders: Header[];
  requestBody: CapturedBody | null;
  responseBody: CapturedBody | null;
  /** Bytes on the wire, or null when the source does not know. */
  transferSize: number | null;
  /** DevTools resource type when known ("fetch", "xhr", "websocket", ...). */
  resourceType: string | null;
  /** Which site and tab the request belongs to, when the source knows. */
  context?: CaptureContext;
}

/** The page a request was made from. `site` is the top-level page's origin. */
export interface CaptureContext {
  site: string;
  tabId: number | null;
}

/**
 * `complete`: finished. `streaming`: an event stream or WebSocket still open; the record is
 * replaced as more arrives. `failed`: the request never got a response (network error, abort).
 */
export type RequestState = 'complete' | 'streaming' | 'failed';

/** Pointer to a stored body. The text itself lives in a BodyStore. */
export interface BodyRef {
  key: string;
  mimeType: string;
  encoding: BodyEncoding;
  /** Size of the stored content in bytes (UTF-8 for text). */
  size: number;
}

/** The stored, masked, classified record every view and plug-in reads. */
export interface NetworkRequest {
  id: string;
  /** Capture order; stable sort key. */
  seq: number;
  url: string;
  host: string;
  /** Path plus query string. */
  path: string;
  method: string;
  status: number;
  statusText: string;
  httpVersion: string | null;
  startedAt: number;
  durationMs: number;
  requestHeaders: Header[];
  responseHeaders: Header[];
  requestBody: BodyRef | null;
  responseBody: BodyRef | null;
  transferSize: number | null;
  resourceType: string | null;
  /** Classification used by the Type column and `type:` filter (json, graphql, stream, ...). */
  kind: string;
  /** How many secrets were masked in this record and its bodies. */
  maskedCount: number;
  site: string | null;
  tabId: number | null;
  state: RequestState;
}

/** Case-insensitive header lookup; returns the first match. */
export function findHeader(headers: readonly Header[], name: string): string | undefined {
  const lower = name.toLowerCase();
  return headers.find((header) => header.name.toLowerCase() === lower)?.value;
}
