# PromptLens

**Extract & copy AI agent context from DevTools.**

PromptLens is a Chrome DevTools extension that turns the AI API calls in your Network tab into a clean, readable chat you can copy in one click. No SDK, no server, no permissions: everything stays in your browser.

> Status: milestone 0 (foundation). Network capture and the chat view arrive in milestones 1 and 2.

## Getting started

Requires Node 22.18 or newer.

```sh
npm install
npm run build        # builds the extension into packages/extension/dist
npm run check        # type check, lint and tests
```

Load it in Chrome: open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose `packages/extension/dist`. Open DevTools on any page and look for the **Agent** tab.

## Repo layout

| Path | What lives there |
| --- | --- |
| `packages/constants` | All brand content: name, tagline, description, links, colors, image paths, UI copy, provider list |
| `packages/core` | Pure TypeScript logic with no Chrome APIs: conversation model, provider adapters, registry |
| `packages/extension` | The Chrome DevTools extension (Vite + Preact). `manifest.json` is generated from constants |
| `assets/brand` | Logo and icons, generated from constants by `npm run icons` |
| `scripts` | Build helpers |

## The constants rule

Every piece of brand or site content lives in `packages/constants` and is imported everywhere else. The manifest, page titles, colors and copy are all built from it. `test/constants-guard.test.ts` fails the build if the name, tagline, description, links, brand colors, image paths or UI copy are typed out anywhere else in the code. To rebrand, edit `packages/constants` and run `npm run icons`.

## Adding a provider

Each API format is an adapter implementing `ProviderAdapter` from `packages/core`. Add its format to `PROVIDER_FORMATS` in constants, implement the adapter with recorded fixtures as tests, and register it.
