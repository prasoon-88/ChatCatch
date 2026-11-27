# 0002. One request record, bodies stored apart

Date: 2026-11-28 · Status: Accepted

## Context
Capture can come from `chrome.devtools.network` (HAR entries), an imported HAR file, and in
v1.1 the Chrome debugger protocol. The list must stay fast at 10,000 requests, and bodies
can be many megabytes.

## Decision
- Every source normalizes to `CapturedRequest` (`fromHarEntry` for HAR). Failures return a
  `Result` with a message, never a half-filled record.
- The store turns it into `NetworkRequest`: id, capture order (`seq`), host, path, `kind`
  from the classifier registry, masked headers and URL, and a `BodyRef` (key, mime type,
  encoding, size) instead of body text.
- Body text lives in a `BodyStore` port: memory in tests, IndexedDB in the extension. Keys
  are `<id>:request` and `<id>:response`, and evicting or clearing a request deletes them.
- Text bodies are stored as UTF-8 text; binary bodies stay base64.
- The store keeps records in capture order, caps them at `LAYOUT.maxRequests` and evicts the
  oldest first. A clear during an in-flight add drops that add's bodies.

## Consequences
The list, filter and autocomplete work on small records only. Viewers load a body on demand.
A new capture source needs only a normalizer to `CapturedRequest`.
