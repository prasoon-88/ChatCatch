# 0003. Mask secrets once, at the store boundary

Date: 2026-11-28 · Status: Accepted

## Context
Users copy requests into chats, tickets and AI tools. A leaked API key in a copied cURL is the
worst failure this product can have. Masking in each exporter would be easy to forget in the
next one.

## Decision
`createSessionStore` runs the redactor on every header, the URL and both bodies before
anything is kept. Nothing unmasked reaches the record, the body store, the UI or an exporter.

Default rules (`DEFAULT_REDACTION_RULES`):
- Header names such as authorization, cookie, set-cookie, x-api-key. The auth scheme stays
  (`Bearer ••••abcd`); every cookie pair is masked; Set-Cookie attributes stay.
- Query parameters and JSON or form field names such as api_key, token, password.
- Known key formats anywhere in text: Anthropic, OpenAI, Google, GitHub, Slack, Stripe, AWS,
  JWT, Bearer and Basic credentials.

A secret longer than 12 characters keeps its last 4 so users can tell keys apart; shorter
ones become `••••`. Masked values are never masked twice, and binary bodies are untouched.
Each record carries `maskedCount` so Copy can say how many values were hidden.

## Consequences
"Reveal for this copy only" (spec) needs the original value, which the store does not keep.
That feature is deferred to Live mode, where it can re-read from the debugger on demand,
rather than keeping unmasked copies around.
