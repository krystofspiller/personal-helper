# Initial architecture

## Status

Proposed

## Context

This project starts with two use cases. The first is processing open IMDb pages. The second is processing DuckDuckGo vocabulary-search pages, where a word plus its meaning in the query means that word is one to have in Anki. It is most likely a browser extension. IMDb and the watch list are already tracked in Notion. Whether a custom database replaces Notion later is an open question.

The next session uses grill-with-docs on the IMDb feature.

## Decision

1. A desktop browser extension processes open tabs first.
2. iPhone uses Apple Shortcuts to push the same page types into a queue.
3. Notion is the queue and the store for now. One page is the inbound queue, processed on a daily or weekly schedule, and results go to a separate digest page. A custom database stays an open question.
4. The extension notifies when digest items are ready to review and finalize into Anki.
5. The first feature is IMDb tab processing only.
6. The architecture must allow adding capture targets later without restructuring.
7. ADRs live in `docs/adr`, per Matt Pocock.

## Consequences

DuckDuckGo vocabulary capture waits until the IMDb path exists. Later capture targets join the same queue, digest, and notify flow instead of getting their own structure. Notion remains the store until a later decision replaces it. The next session grills the IMDb feature with grill-with-docs before that feature is built.
