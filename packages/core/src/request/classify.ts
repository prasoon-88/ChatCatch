import { findHeader, type CapturedRequest } from './network-request.ts';

/**
 * Decides the request's kind (Type column, `type:` filter). Classifiers run in registry
 * order and the first match wins, so specific kinds (graphql, stream) come before
 * generic ones (json). Viewer plug-ins can register their own kinds, such as "ai".
 */
export interface Classifier {
  readonly id: string;
  /** The kind this classifier assigns. */
  readonly kind: string;
  matches(request: CapturedRequest): boolean;
}

/** Assigned when no classifier matches. Shown in the UI as "other", never hidden. */
export const FALLBACK_KIND = 'other';

const mime = (request: CapturedRequest) =>
  (request.responseBody?.mimeType || findHeader(request.responseHeaders, 'content-type') || '').toLowerCase();

const byMime = (id: string, kind: string, test: RegExp): Classifier => ({
  id,
  kind,
  matches: (request) => test.test(mime(request)),
});

export const websocketClassifier: Classifier = {
  id: 'websocket',
  kind: 'websocket',
  matches: (request) =>
    request.resourceType === 'websocket' ||
    request.status === 101 ||
    /^wss?:/i.test(request.url),
};

export const streamClassifier: Classifier = byMime('stream', 'stream', /text\/event-stream|application\/x-ndjson/);

export const graphqlClassifier: Classifier = {
  id: 'graphql',
  kind: 'graphql',
  matches: (request) => {
    if (/\/graphql(\/|\?|$)/i.test(request.url)) return true;
    const body = request.requestBody;
    if (!body || body.encoding !== 'text') return false;
    if (/application\/graphql/i.test(body.mimeType)) return true;
    return /^\s*[{[]/.test(body.content) && /"query"\s*:\s*"\s*(query|mutation|subscription|\{)/.test(body.content);
  },
};

export const DEFAULT_CLASSIFIERS: readonly Classifier[] = [
  websocketClassifier,
  streamClassifier,
  graphqlClassifier,
  byMime('json', 'json', /json/),
  byMime('image', 'image', /^image\//),
  byMime('html', 'html', /text\/html/),
  byMime('script', 'script', /javascript|ecmascript/),
  byMime('stylesheet', 'stylesheet', /text\/css/),
  byMime('font', 'font', /^font\/|application\/font|woff/),
  byMime('media', 'media', /^(audio|video)\//),
  byMime('text', 'text', /^text\/|xml/),
];

export function classify(request: CapturedRequest, classifiers: readonly Classifier[]): string {
  return classifiers.find((classifier) => classifier.matches(request))?.kind ?? FALLBACK_KIND;
}
