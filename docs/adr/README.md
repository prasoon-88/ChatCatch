# Architecture decisions

Short records of decisions that shape the code. Add one when a choice is hard to reverse or
would surprise a new contributor. Status is Accepted unless a later record supersedes it.

| # | Decision |
|---|----------|
| [0001](0001-layered-monorepo.md) | Layered monorepo: constants, core, hosts |
| [0002](0002-request-record.md) | One request record, bodies stored apart |
| [0003](0003-mask-at-store-boundary.md) | Mask secrets once, at the store boundary |
| [0004](0004-filter-language.md) | A small `key:value` filter language with a field registry |
| [0005](0005-background-capture.md) | Background capture on sites the user turns on |
