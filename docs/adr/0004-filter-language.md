# 0004. A small key:value filter language with a field registry

Date: 2026-11-28 · Status: Accepted

## Context
Chrome's Network filter is a plain substring plus a few toggles. Power users want
`status:>=400 method:POST domain:api.*` without learning a query language.

## Decision
- `parseFilter` splits input into terms: `key:value`, quoted text, bare text, with `-` to
  negate. Each term keeps its start and end for underlining errors. A URL such as
  `https://…` is text, not a key.
- Keys come from a registry of `FilterField` plug-ins (status, method, domain, type, size,
  time, has). Each compiles its value into a predicate or returns an error message.
- `compileFilter` ANDs all terms. An unknown key or bad value is an error with its position
  and a hint listing the valid keys; terms are never silently dropped.
- Numbers use one comparison grammar: `>=400`, `<1mb`, `4xx`, `500-599`, `200,201`.
- `suggest` offers keys by prefix and, after `key:`, values seen in this session sorted by
  how many requests match.

## Performance
`test/performance.test.ts` holds the budget: a five-term filter over 10,000 requests in under
100 ms. Predicates read only fields on `NetworkRequest`, never bodies.

## Consequences
A new filter is one file and one registry entry, and autocomplete picks it up. Body search
(`body:`) is left out of v1 because it would need the body store and break the budget.
