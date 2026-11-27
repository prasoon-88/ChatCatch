import {
  createMemoryBodyStore,
  createRedactor,
  createSessionStore,
  DEFAULT_CLASSIFIERS,
  DEFAULT_REDACTION_RULES,
  type BodyStore,
  type CapturedRequest,
} from '../src/index.ts';

/** Builds a realistic captured request; override only what a test cares about. */
export function captured(overrides: Partial<CapturedRequest> = {}): CapturedRequest {
  return {
    url: 'https://shop.example.com/api/cart',
    method: 'GET',
    status: 200,
    statusText: 'OK',
    httpVersion: 'h2',
    startedAt: Date.parse('2026-11-28T02:41:07Z'),
    durationMs: 84,
    requestHeaders: [{ name: 'accept', value: 'application/json' }],
    responseHeaders: [{ name: 'content-type', value: 'application/json' }],
    requestBody: null,
    responseBody: { mimeType: 'application/json', encoding: 'text', content: '{"items":[]}' },
    transferSize: 1200,
    resourceType: 'fetch',
    ...overrides,
  };
}

export function makeStore(options: { maxRequests?: number; bodyStore?: BodyStore } = {}) {
  const bodyStore = options.bodyStore ?? createMemoryBodyStore();
  const store = createSessionStore({
    bodyStore,
    redactor: createRedactor(DEFAULT_REDACTION_RULES),
    classifiers: DEFAULT_CLASSIFIERS,
    maxRequests: options.maxRequests ?? 100,
  });
  return { store, bodyStore };
}
