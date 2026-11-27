/** Limits and identifiers for background capture. Change them here only. */
export const CAPTURE = {
  /** DOM event the in-page recorder uses to hand records to the extension's bridge script. */
  pageEvent: 'netsift:capture',
  /** Runtime message channel from the bridge to the background worker. */
  runtimeChannel: 'netsift.capture',
  /** Port name the floating window and DevTools panel use to follow the session. */
  sessionPort: 'netsift.session',
  /** Bodies larger than this are cut and marked as truncated. */
  maxBodyBytes: 20_000_000,
  /** How often an open stream or WebSocket sends what it has so far. */
  streamFlushMs: 500,
  /** Messages kept per WebSocket; older ones are dropped and counted. */
  maxSocketMessages: 5_000,
  /** How long a request seen by Chrome waits for the page recorder's copy before it is stored alone. */
  mergeWaitMs: 3_000,
  /** Two records of the same method and URL further apart than this are different requests. */
  mergeWindowMs: 5_000,
  /** MIME type of the stored WebSocket message log (one JSON object per line). */
  socketLogMime: 'application/x-netsift-websocket+ndjson',
  /** IndexedDB database holding records and bodies. */
  databaseName: 'netsift-session',
  /** Default size of the floating window. */
  windowWidth: 1240,
  windowHeight: 760,
} as const;
