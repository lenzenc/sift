---
paths:
  - "projects/*/adr/**"
  - "raw/*-adr-*.md"
---

# Architecture Decision Records

An ADR documents a single significant technical choice for a software project, with the date it was made. A project only has ADRs if someone writes them. The `/adr` skill covers when one is warranted and how to write it. This file covers what the files look like.

## From draft to published

1. **Draft.** The ADR is first saved to the inbox as `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md`. At this point nothing under `projects/<project-slug>/adr/` is touched.
2. **Publish.** The next `/process` run writes it to `projects/<project-slug>/adr/YYYY-MM-DD-<slug>.md`, appends `## Sources`, brings the index and log up to date, and archives the draft.

The date and slug of the published file are the draft's, unchanged. Comments in source code such as `// adr: see YYYY-MM-DD-slug` identify an ADR by exactly that name.

## The ADR itself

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

- Include `**Supersedes:**`, `**Consulted ADRs:**`, and `## Code Pointers` only when they have content.
- `**Status:**` is one of:
  - `Proposed`: written down but not yet agreed.
  - `Accepted`: in force.
  - `Superseded by [YYYY-MM-DD-new-slug](./YYYY-MM-DD-new-slug.md)`: a later ADR took its place.
  - `Deprecated — <reason>`: withdrawn with nothing taking its place.
- Every link is written relative to `projects/<project-slug>/adr/`, the file's eventual home: `../README.md` reaches the project page, `./YYYY-MM-DD-slug.md` another ADR, and `../../../wiki/<topic>.md` a wiki page. While the draft is still in `raw/`, those links do not resolve yet, and that is expected.
- A published ADR closes with `## Sources`, linking `../../../archive/YYYY-MM-DD-adr-<project-slug>-<slug>.md`.
- After publishing, the body of an ADR is a historical document. When it is replaced or withdrawn, the `**Status:**` line is the only thing that changes. No ADR is ever removed.

## `adr/index.md`

```markdown
# <Project Name> — Architecture Decision Records

Every architecture decision recorded for [<Project Name>](../README.md), current and retired.

<!-- ADRS_START -->
- [YYYY-MM-DD-newer-slug](./YYYY-MM-DD-newer-slug.md) — **Accepted** — <the decision in one sentence>
- [YYYY-MM-DD-older-slug](./YYYY-MM-DD-older-slug.md) — **Superseded** — <the decision in one sentence> (superseded by [YYYY-MM-DD-newer-slug](./YYYY-MM-DD-newer-slug.md)).
<!-- ADRS_END -->
```

- The list lives inside the two markers, most recent date at the top.
- Each published ADR has one line. Drafts waiting in `raw/` have none.
- The bold word is the first word of the ADR's status: `Proposed`, `Accepted`, `Superseded`, or `Deprecated`.

## `adr/log.md`

A history of what was done to the project's ADRs. New lines go at the end, and existing lines are left exactly as they are.

```markdown
# <Project Name> — ADR Activity Log

What happened to the ADRs of [<Project Name>](../README.md), and when. Lines are only ever added.

- YYYY-MM-DD HH:MM <TZ> | <agent> | created | YYYY-MM-DD-slug | <short note>
- YYYY-MM-DD HH:MM <TZ> | <agent> | superseded | YYYY-MM-DD-old-slug -> YYYY-MM-DD-new-slug | <short note>
```

The third field is the action. `/process` writes `created`, `superseded`, and `deprecated`. A coding session whose work was guided by ADRs may add one `session-read` or `cited` line for itself.

Neither `index.md` nor `log.md` has a `## Sources` section, since neither is derived from a single archived note.
