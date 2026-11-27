# Agent panel: brief and design spec (v1)

Status: awaiting approval from Prasoon. Mockups: https://claude.ai/artifact/H2hQNusyvypyQPVECZMyCq
Tokens and copy: `packages/constants/src/design-tokens.ts` and `packages/constants/src/ui-text.ts`.

## Brief

**User.** A developer building an agent or chatbot, DevTools already open, in the middle of debugging.

**Jobs, in priority order.**
1. See the conversation the model actually saw: system, user, assistant, tool calls and tool results.
2. See streamed replies joined into whole messages.
3. Copy the whole context as Markdown or JSON in one click.
4. Trust that API keys are masked everywhere, including copied output.

**Success signal.** From opening the Agent tab to copying the system prompt in under 10 seconds and 3 clicks.

**In scope for v1.** Request list, chat view, Request and Response tabs (raw, masked), Copy as Markdown, Copy as JSON, empty, error, unrecognized and very large states, light and dark themes, 320 to 1200 px widths, keyboard path.

**Out of scope for v1.** Refresh & Capture, custom backend rules, Gemini, live "streaming now" view, saved sessions, run comparison, team sharing, any Pro feature, any telemetry.

## Layout

- Toolbar (30 px): Clear, Filter field (model, URL or text), request count on the right.
- Split pane like the Network panel: request list 340 px on the left, conversation on the right.
- Below 600 px panel width the list stacks above the conversation, the Provider column is hidden, and Copy as JSON shortens to "JSON".
- List row (26 px): model (monospace, ellipsis), provider label or host, HTTP status, duration. Streamed requests show a wave mark with the label "Streamed" for screen readers. 401 and other errors show the status in the danger color; unknown formats show "Unrecognized" in the warning color.

## Conversation view

- Header: model (13 px monospace, bold); metadata line with format, method, host and path, status, duration, and "streamed, N events"; second line with input and output tokens and stop reason, shown only when the API returns them.
- Actions: Copy as Markdown (primary, filled accent), Copy as JSON (secondary).
- Tabs: Chat, Request, Response. Request and Response show pretty-printed bodies and headers with secrets masked.
- Messages are separated by 1 px rules. No cards, no left-border stripes.
- Role label: 11 px, bold, uppercase. Colors: System muted, User blue, Assistant accent, Tool result amber. A quiet aside after the label carries counts ("14 lines") or links ("get_forecast · toolu_…").
- System prompts over 2 lines start collapsed with "Show all N lines". Very large prompts show the first lines as code plus "Copy always includes the full text."
- Tool call: a bordered block with a chevron, "Tool call", the tool name in bold monospace and the call id on the right. Expanded, it shows the arguments as formatted JSON. The matching tool result names the tool and call id.
- The model's reply is marked with the aside "response" so the request history and the new reply are easy to tell apart.
- Images and other non-text parts show as "[image]".

## States

| State | What the user sees |
| --- | --- |
| Empty | Lens icon, "No AI requests yet", what is captured, the reload hint, a Reload page button (reloads the inspected page), privacy note |
| Populated | As above |
| API error | Danger banner with status, the API's own error message with any key masked as a chip, error code. Chat still shows the request; the reply area says no reply was produced |
| Unrecognized | Warning banner explaining why it looks like AI traffic, raw request and response with keys masked, "Copy raw request" and "Copy raw response", link to ask for support (opens the repo's issues) |
| Very large | Collapsed system prompt with line and character counts; list keeps the latest 500 requests and says so |
| Streaming | Requests appear when they finish (DevTools reports a request only once it completes). No live view in v1 |

## Interactions

- Copy buttons: label changes to "Copied" for 2 seconds; the change is announced through an aria-live region.
- Keyboard: ↑ and ↓ move through requests, C copies Markdown, Shift+C copies JSON, Enter or Space toggles a tool call. Shortcuts apply only while the panel has focus and no text field is focused.
- Focus: every control shows a 2 px accent focus ring.
- Theme follows `chrome.devtools.panels.themeName`.
- Unrecognized detection: a request is shown as Unrecognized when no adapter matches but the request body has a `messages`, `prompt` or `input` field, or the response is `text/event-stream`. Everything else is not AI traffic and is not listed.

## Accessibility

All text pairs pass WCAG AA in both themes (checked with a contrast script; lowest 4.6:1). Every control is a real button, input or link. Icon-only buttons have labels. Color is never the only signal: status codes and labels carry the meaning.

## Notes for the build

- All colors, sizes and copy come from constants; when the panel is rebuilt, add `THEME` values to the constants guard test.
- Data the UI needs that the M0 model lacks: token usage, stop reason, event count, HTTP method, raw request and response bodies, and an "unrecognized" result. The architect's `Conversation → Turn → Message → ContentPart` model with `Usage`, `StopReason` and `Timing` covers these.
