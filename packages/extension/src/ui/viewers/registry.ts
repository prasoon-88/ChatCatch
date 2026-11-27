import { CAPTURE, UI_TEXT } from '@netsift/constants';
import type { NetworkRequest } from '@netsift/core';

/**
 * Detail tabs. Each body viewer says how well it fits a request (0 = not at all); the best
 * fit becomes the first tab. Headers and Raw are always there. New viewers register here.
 */
export type TabId = 'messages' | 'events' | 'json' | 'preview' | 'headers' | 'request' | 'raw';

interface TabDescriptor {
  id: TabId;
  label: string;
  fit(request: NetworkRequest): number;
}

const mime = (r: NetworkRequest) => r.responseBody?.mimeType ?? '';

export const TABS: readonly TabDescriptor[] = [
  { id: 'messages', label: UI_TEXT.tabMessages, fit: (r) => (mime(r) === CAPTURE.socketLogMime ? 100 : 0) },
  { id: 'events', label: UI_TEXT.tabEvents, fit: (r) => (/event-stream|x-ndjson/i.test(mime(r)) ? 90 : 0) },
  { id: 'json', label: UI_TEXT.tabJson, fit: (r) => (/json/i.test(mime(r)) && mime(r) !== CAPTURE.socketLogMime ? 80 : 0) },
  { id: 'preview', label: UI_TEXT.tabPreview, fit: (r) => (/^image\//i.test(mime(r)) && r.responseBody?.encoding === 'base64' ? 70 : 0) },
  { id: 'headers', label: UI_TEXT.tabHeaders, fit: () => 1 },
  { id: 'request', label: UI_TEXT.tabRequest, fit: (r) => (r.requestBody ? 1 : 0) },
  { id: 'raw', label: UI_TEXT.tabRaw, fit: (r) => (r.responseBody ? 1 : 0) },
];

/** Tabs for a request: best body viewer first, then Headers, Request and Raw. */
export function tabsFor(request: NetworkRequest): TabDescriptor[] {
  const viewers = TABS.filter((t) => t.fit(request) > 1).sort((a, b) => b.fit(request) - a.fit(request));
  const fixed = TABS.filter((t) => t.fit(request) === 1);
  return [...viewers, ...fixed];
}
