# Netsift

**Find, read and copy any request in seconds.**

Netsift is a network inspector for Chrome. Turn it on for a site from the toolbar icon and it records that site's requests in the background, even with DevTools closed. Open the floating window (Alt+Shift+N) or the Netsift tab in DevTools to filter with `status:>=400 method:POST domain:api.*`, read JSON, event streams and WebSocket messages, and see headers with secrets masked. Nothing leaves your browser.

> Status: milestone 2 in progress. Background capture, the toolbar menu, the floating window and the JSON, event stream and WebSocket viewers work. Copy as cURL, compare and HAR come in milestone 3. Design decisions are in [docs/adr](docs/adr).

## Getting started

Requires Node 22.18 or newer.

```sh
npm install
npm run build        # builds the extension into packages/extension/dist
npm run check        # type check, lint and unit tests
npm run e2e          # builds, then runs the extension in Chromium against a test site
```

Load it in Chrome: open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose `packages/extension/dist`. Open any website, click the Netsift icon and choose **Capture this site**.

## Repo layout

| Path | What lives there |
| --- | --- |
| `packages/constants` | All brand content: name, tagline, description, links, colors, image paths, UI copy, provider list |
| `packages/core` | Pure TypeScript with no Chrome or DOM: request model, HAR normalizer, classifiers, masking, session store, filter language, plug-in contracts |
| `packages/extension` | The extension (Vite + Preact): page recorder, background worker, toolbar menu, floating window, DevTools tab. `manifest.json` is generated from constants |
| `assets/brand` | Logo and icons, generated from constants by `npm run icons` |
| `scripts` | Build helpers |

## The constants rule

Every piece of brand or site content lives in `packages/constants` and is imported everywhere else. The manifest, page titles, colors and copy are all built from it. `test/constants-guard.test.ts` fails the build if the name, tagline, description, links, brand colors, image paths or UI copy are typed out anywhere else in the code. To rebrand, edit `packages/constants` and run `npm run icons`.

## Adding a provider

Each API format is an adapter implementing `ProviderAdapter` from `packages/core`. Add its format to `PROVIDER_FORMATS` in constants, implement the adapter with recorded fixtures as tests, and register it.
