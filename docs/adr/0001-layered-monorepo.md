# 0001. Layered monorepo: constants, core, hosts

Date: 2026-11-28 · Status: Accepted

## Context
The inspector will grow many features (viewers, exporters, filters, Live mode) and at least
two hosts: the DevTools panel and the landing site. Logic that touches Chrome or the DOM is
hard to test and impossible to reuse.

## Decision
npm workspaces with three layers. Dependencies point one way only.

1. `packages/constants`: every product string, color, size and limit. No logic.
2. `packages/core`: pure TypeScript. Request model, HAR normalizer, classifiers, masking,
   session store, filter language and plug-in contracts. Imports constants only.
3. Hosts: `packages/extension` (Preact panel, Chrome capture, IndexedDB) and `packages/site`.

Anything a host provides to core (capture, body storage) goes through a port interface
defined in core, for example `CaptureSource` and `BodyStore`.

## Enforcement
- ESLint `no-restricted-imports` and `no-restricted-globals` on `packages/core/src` reject
  Preact, Chrome, host packages and `window`, `document`, `chrome`, `indexedDB`,
  `localStorage`, `navigator`.
- `test/constants-guard.test.ts` fails if brand text, brand colors, asset paths or UI copy
  appear outside constants.

## Consequences
Core is tested in Node in under a second and can run in a worker. Hosts stay thin. Adding a
feature usually means a new plug-in in core plus a view in the host.
