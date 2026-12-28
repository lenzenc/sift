---
paths:
  - "projects/*/adr/**"
  - "raw/*-adr-*.md"
---

# Architecture Decision Records

An ADR is a short, dated record of one substantive decision for a software project. ADRs are optional per project. When to write one and how to record it are covered by the `/adr` skill; this file defines the formats.

## Life cycle

1. **Capture.** A draft is written to `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md`. Nothing is written directly under `projects/<project-slug>/adr/` at this stage.
2. **Publish.** `/process` copies it to `projects/<project-slug>/adr/YYYY-MM-DD-<slug>.md`, adds a `## Sources` footer, updates the index and log, and moves the capture to `archive/`.

The published file keeps the capture's exact date and slug, because source code refers to it with comments like `// adr: see YYYY-MM-DD-slug`.

## ADR file

```markdown
# <The decision, as a short title>

**Date:** YYYY-MM-DD
**Status:** Accepted
**Project:** [<Project Name>](../README.md)
**Recorded by:** <agent or person>
**Supersedes:** YYYY-MM-DD-old-slug
**Consulted ADRs:** YYYY-MM-DD-slug, YYYY-MM-DD-other-slug

## Context

## Decision

## Consequences

## Code Pointers
```

- `**Supersedes:**`, `**Consulted ADRs:**`, and `## Code Pointers` are optional.
- Status values: `Proposed`, `Accepted`, `Superseded by [YYYY-MM-DD-new-slug](./YYYY-MM-DD-new-slug.md)`, or `Deprecated` followed by a one-line reason.
- Links are written as they will resolve from `projects/<project-slug>/adr/`: `../README.md` for the project, `./YYYY-MM-DD-slug.md` for another ADR, `../../../wiki/<topic>.md` for a topic. A capture still in `raw/` therefore contains links that resolve only once it is published.
- Published ADRs end with `## Sources` linking `../../../archive/YYYY-MM-DD-adr-<project-slug>-<slug>.md`.
- Once published, an ADR's Context, Decision, and Consequences are history and stay as written. Superseding or deprecating changes only its `**Status:**` line. ADRs are never deleted.

## `adr/index.md`

```markdown
# <Project Name> — Architecture Decision Records

Every architecture decision recorded for [<Project Name>](../README.md), current and retired.

<!-- ADRS_START -->
- [YYYY-MM-DD-newer-slug](./YYYY-MM-DD-newer-slug.md) — **Accepted** — One-line factual summary.
- [YYYY-MM-DD-older-slug](./YYYY-MM-DD-older-slug.md) — **Superseded** — One-line summary (superseded by [YYYY-MM-DD-newer-slug](./YYYY-MM-DD-newer-slug.md)).
<!-- ADRS_END -->
```

- Entries sit between the markers, newest first.
- Every published ADR appears exactly once. Pending captures in `raw/` are not listed.
- The status word in bold is one of `Proposed`, `Accepted`, `Superseded`, `Deprecated`.

## `adr/log.md`

An append-only activity record; earlier lines are never rewritten.

```markdown
# <Project Name> — ADR Activity Log

What happened to the ADRs of [<Project Name>](../README.md), and when. Lines are only ever added.

- YYYY-MM-DD HH:MM <TZ> | <agent> | created | YYYY-MM-DD-slug | <short note>
- YYYY-MM-DD HH:MM <TZ> | <agent> | superseded | YYYY-MM-DD-old-slug -> YYYY-MM-DD-new-slug | <short note>
```

Actions: `created`, `superseded`, `deprecated` (appended by `/process`), and `session-read`, `cited` (optionally appended by a coding session that relied on ADRs, at most once per session).

`index.md` and `log.md` are maintained by processing rather than built from one capture, so they do not carry a `## Sources` footer.
