# Initial architecture

## Status

Proposed. Decisions 1–3 are superseded by [0002](0002-hosted-processor.md).

## Context

This project starts with two use cases. The first is processing open IMDb pages. The second is processing DuckDuckGo vocabulary-search pages, where a word plus its meaning in the query means that word is one to have in Anki. It is most likely a browser extension. IMDb and the watch list are already tracked in Notion. The watch list stays there. The queue and the audit log do not.

## Decision

1. The desktop extension enqueues an open IMDb movie or series page. It does not process the tab. See [0002](0002-hosted-processor.md).
2. The iPhone shortcut enqueues the same kind of page to that service.
3. Notion is the watch list. The queue and the audit log are in Neon. See [0002](0002-hosted-processor.md).
4. The extension notifies when digest items are ready to review and finalize into Anki.
5. The first feature is IMDb tab processing only.
6. The architecture must allow adding capture targets later without restructuring.
7. ADRs live in `docs/adr`, per Matt Pocock.

## Consequences

DuckDuckGo vocabulary capture waits until the IMDb path exists. Later capture targets join the same hosted service. The watch list stays in Notion.
