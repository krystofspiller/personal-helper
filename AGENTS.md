# personal-helper

This repo builds a personal utility helper as a browser extension. It starts with IMDb tab processing and DuckDuckGo vocabulary capture into Anki.

Read `docs/adr` before proposing any structural change. Run grill-with-docs before implementing a new feature.

Pick up, spec, and track all work only through GitHub issues. Name the issue in the branch (`issue-<n>-…`), every related commit, and the PR (`Closes #<n>` when the PR fully lands the ticket; `Refs #<n>` / `Part of #<n>` when it does not). Details: `docs/agents/issue-tracker.md`.

## Agent skills

### Issue tracker

Issues live as GitHub issues in krystofspiller/personal-helper. See `docs/agents/issue-tracker.md`.

### Triage labels

Five roles, each label equal to its name: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
