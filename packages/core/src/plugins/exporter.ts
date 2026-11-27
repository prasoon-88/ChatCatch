import type { StoredBody } from '../store/body-store.ts';
import type { NetworkRequest } from '../request/network-request.ts';

export interface ExportInput {
  request: NetworkRequest;
  requestBody: StoredBody | undefined;
  responseBody: StoredBody | undefined;
}

/** Turns a request into text for the clipboard or a file (cURL, fetch, Markdown, HAR...). */
export interface Exporter {
  readonly id: string;
  /** Menu label, from constants. */
  readonly label: string;
  export(input: ExportInput): string;
}
