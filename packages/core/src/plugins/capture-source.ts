import type { CapturedRequest } from '../request/network-request.ts';
import type { Result } from '../result.ts';

export interface CaptureError {
  kind: 'capture-failed';
  message: string;
  /** The URL involved, when known. Always shown to the user. */
  url?: string;
}

/** Receives what a capture source produces. Errors are reported, never swallowed. */
export interface CaptureSink {
  capture(result: Result<CapturedRequest, CaptureError>): void;
}

/** Where requests come from: the DevTools network API, Live mode, or a HAR file. */
export interface CaptureSource {
  readonly id: string;
  readonly label: string;
  start(sink: CaptureSink): Promise<void>;
  stop(): Promise<void>;
}
