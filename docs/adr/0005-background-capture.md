# 0005. Background capture on sites the user turns on

Date: 2026-11-28 · Status: Accepted (supersedes the DevTools-only capture in the plan)

## Context
People want requests recorded whether or not DevTools is open, and want to look at them in
a window of their own. Chrome's DevTools network API only works while DevTools is open.

## Decision
Capture runs in the background on sites the user turns on, one site at a time.

- **Permissions.** No site access at install (`optional_host_permissions`). The toolbar menu
  or window asks Chrome for one site when the user clicks Capture this site. `storage`,
  `scripting`, `webRequest` and `activeTab` show no install warning.
- **Two sources, merged** (`background/merge.ts`):
  - A page recorder (`capture/recorder.ts`) runs in the page's own world at `document_start`
    and observes `fetch`, `XMLHttpRequest`, `EventSource` and `WebSocket`. It reads bodies
    from clones, sends stream snapshots every 500 ms, and hands records to an isolated-world
    bridge through a DOM event carrying a JSON string.
  - Chrome's `webRequest` API sees every request with full headers (Cookie, Set-Cookie,
    HTTP version) but no bodies.
  - Records of the same method, URL and tab within 5 s are joined; a fetch Chrome saw waits
    3 s for the recorder's copy before it is stored alone.
- **Store.** The background worker owns one session store (core), persisted to IndexedDB so
  it survives Chrome stopping the worker. Records carry `site`, `tabId` and `state`
  (`streaming` records are replaced as they grow). The window and DevTools panel follow it
  over a port and read bodies directly from IndexedDB.
- **Trust.** The site and tab of a record come from Chrome's sender info, never the page. A
  page can forge records only for itself, in its own log.

## The recorder must never change the page
- Wrappers are `Proxy` objects around the originals, so `fetch.toString()` still reads as
  native, `instanceof` keeps working, and arguments, `this` and return values pass through.
- Responses are cloned, never consumed. Request objects are cloned before the original call.
  `ReadableStream` request bodies are not read at all.
- Built-ins the hand-off needs are captured before page scripts run.
- Any failure in the recorder is reported to the capture error log, never thrown into the page.
- Covered by unit tests (`test/recorder.test.ts`) and the Chromium run (`e2e/`), which checks
  that the page sees identical results with capture on.

## Limits
- Bodies only for calls the page's own code makes; images, scripts and page loads show
  headers and timing. Service-worker traffic and exact timings need Live mode (v1.1).
- Event-stream events have no per-event time yet.
- Chrome popup windows cannot stay on top, so the design's Keep on top control is dropped.
