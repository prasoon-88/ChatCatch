# Network inspector: design spec (v1)

Status: awaiting approval from Prasoon.
Plan: https://claude.ai/artifact/S8eR7BP7DRWZfDgRLvKwJ5
Mockups (10 screens): https://claude.ai/artifact/VbTdYi8a9wau4RkQB3oqpP
Tokens and copy: `packages/constants/src/design-tokens.ts`, `packages/constants/src/ui-text.ts`.
Supersedes the AI-only Agent panel design.

## Layout

| Area | Height or width | Contents |
| --- | --- | --- |
| Toolbar | 32 px | Pause capture, Clear, filter bar (tokens + text), Saved filters, count, More (HAR export and import, settings) |
| Quick filters | 28 px | All, Fetch/XHR, GraphQL, AI, Streams, WebSocket, Images, Errors. They combine with the filter bar |
| Request list | fills the rest | Status, Method, Name (path + muted host, GraphQL operation name in bold), Type (viewer id), Size, Time. 24 px zebra rows, virtualized |
| Detail | 560 px, resizable | URL line, metadata line, actions (Copy as, Compare, Edit and resend disabled until v1.1), tabs, body |
| Status bar | 24 px | Capture mode, transferred size, reloads kept, "Secrets masked" |

Below 600 px the list stacks above the detail, keeps Status, Name and Time, and lower-priority tabs move into a "…" menu.

## Find

- Filter bar accepts free text and `key:value` terms: `status` (with `>=`, `<`, ranges), `method`, `domain` (with `*`), `type`, `size` (`>100kb`), `has` (header name). Terms render as tokens.
- Autocomplete opens as you type: matching keys first, then values seen in this session with counts. Tab completes, Enter applies, Esc closes.
- Saved filters live behind the bookmark button and appear in the command palette.
- Command palette (Ctrl/Cmd+K) searches commands, requests and saved filters together. `>` limits to commands, `/` to requests.

## Read: viewers

The first tab is the best viewer for the body, chosen by the viewer plug-in that says it fits; Headers, Request, Raw and Timing are always there.

- **JSON:** collapsible tree, search with match count, highlighted match, path breadcrumb with Copy path and Copy value, long arrays summarized ("3 to 23: 21 more items"). Bodies over 1 MB parse in a worker.
- **Events (SSE):** filter chips per event type with counts, a table of time offset, event type and data, and the selected event's data as a JSON tree.
- **Chat (AI):** system, user, assistant, tool call (collapsible, arguments as JSON, call id) and tool result, with the reply marked "response". Metadata line shows model, events joined, tokens and finish reason when the API returns them.
- **GraphQL:** operation type and name in the list and the URL line; Operation, Variables and Response sections; a warning banner when a 200 response carries GraphQL errors.
- **Errors:** a danger banner with the status and the server's own error message.

## Act

- **Copy as** (primary button, shortcut C): cURL, fetch, HTTPie, Markdown, JSON, HAR entry, with a live preview. Secrets are masked; a line says how many and offers "Reveal for this copy" (one copy only, never saved).
- **Compare** (shortcut D): side-by-side diff of request body, request headers, response and timing, with "Only differences" on by default. It can compare against a request from before a reload.

## Keep

- The log persists across reloads by default; the status bar says how many reloads. Bodies are stored in IndexedDB on this machine only.
- HAR export and import from the More menu and the empty state.

## States

| State | Screen |
| --- | --- |
| Populated, light and dark | Main, Main-dark |
| Viewer: AI chat | AI-chat |
| Viewer: event stream | Event-stream |
| Viewer: GraphQL with errors, filter autocomplete open | GraphQL |
| Server error, Copy as menu open | Error-copy |
| Command palette | Palette |
| Compare two requests | Diff |
| Empty | Empty |
| Docked narrow | Narrow |
| WebSocket in standard mode | The row says "frames need Live mode" (v1.1) |

## Keyboard and accessibility

Ctrl/Cmd+K palette, / filter, ↑ ↓ move, Enter open, 1 to 6 tabs, C copy as, D compare, Esc close. Every control is a real button, input or link with a 2 px accent focus ring. All text pairs pass WCAG AA in both themes (lowest 4.57:1, checked with a script). Status is never shown by color alone.

## AI-slop check

No gradients, glass, emoji or decorative badges; one icon style (1.5 px stroke); no filler copy; sample traffic is realistic and labelled as the store example; tagline and description rewritten for the inspector.

## Background capture and floating window (added 2026-11-28, awaiting approval)

Decision: capture runs on sites the user turns on, whether or not DevTools is open. No host
access is requested at install; each site is granted through optional host permissions.

Screens (design canvas boards Toolbar-menu, Window, Window-off):

1. **Toolbar menu, site off.** Title "Capture this site?", the host, primary "Capture this
   site", a note that Chrome asks once and nothing leaves the browser, link "Open Netsift
   window" with Alt+Shift+N.
2. **Toolbar menu, capturing.** Red "Capturing" status, request and error counts, primary
   "Open Netsift window", secondary Pause and "Stop capturing this site", link "Manage sites".
   The toolbar icon shows a red count badge while a site is captured.
3. **Floating window.** The full inspector (toolbar, quick filters, list, detail, status bar)
   under a site bar: site picker, capture status, "This tab" or "All tabs on this site", Keep
   on top. Streams and WebSocket messages update live ("Streaming now").
4. **Window, site not captured.** "Netsift isn't capturing <host> yet", primary "Capture and
   reload" (past requests can't be recovered), secondary "Capture from now on", and the list
   of captured sites, which doubles as the site switcher.

Rules: the icon opens a menu, never a window directly. Stop capturing removes access and asks
whether to keep the log. Pause keeps access and the log. All copy goes in packages/constants.
