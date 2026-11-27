import type { CapturedRequest, RequestState } from '@netsift/core';

/** Which page API produced a record. */
export type RecorderSource = 'fetch' | 'xhr' | 'eventsource' | 'websocket';

/** A request as the in-page recorder sees it. Context (site, tab) is added by the background worker. */
export type RecordedRequest = Omit<CapturedRequest, 'context'>;

/**
 * Messages from the in-page recorder, sent as JSON strings through a DOM event to the
 * bridge script and on to the background worker. The worker never trusts the page for
 * which site or tab it came from; it uses the sender Chrome reports.
 */
export type RecorderMessage =
  | {
      v: 1;
      kind: 'request';
      /** Stable per request within one page load; the same id is sent again as a stream grows. */
      id: string;
      source: RecorderSource;
      state: RequestState;
      request: RecordedRequest;
      /** True when a body was cut at the size limit. */
      truncated: boolean;
    }
  | { v: 1; kind: 'recorder-error'; message: string; url?: string };

export function isRecorderMessage(value: unknown): value is RecorderMessage {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as { v?: unknown; kind?: unknown };
  return message.v === 1 && (message.kind === 'request' || message.kind === 'recorder-error');
}
