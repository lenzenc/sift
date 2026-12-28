# ADR capture template

Save as `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md`. Omit `**Supersedes:**`, `**Consulted ADRs:**`, and `## Code Pointers` when they do not apply. Links are written for the published location, `projects/<project-slug>/adr/`.

```markdown
# <Short, Imperative or Noun-Phrase Decision Title>

**Date:** YYYY-MM-DD
**Status:** Accepted
**Project:** [<Project Name>](../README.md)
**Recorded by:** <agent name or person>
**Supersedes:** YYYY-MM-DD-old-slug
**Consulted ADRs:** YYYY-MM-DD-slug, YYYY-MM-DD-other-slug

## Context

What problem, constraint, or force made a decision necessary? Include the technical, product, or operational facts a future reader needs to understand why this choice was made, and the alternatives that were seriously considered.

## Decision

State the chosen approach concretely in active voice ("We will..."). Include the boundaries, invariants, or contracts that future code must respect.

## Consequences

- **Positive:** What becomes easier, safer, or faster.
- **Negative / Trade-offs:** What becomes harder, what was given up, or what limits this introduces.
- **Follow-ups:** Deferred work, or triggers that would justify revisiting this decision.

## Code Pointers

- `path/to/file` — where the decision is enforced (`// adr: see YYYY-MM-DD-slug`)
```

## Link forms

- Project overview: `[Project Name](../README.md)`
- Another ADR: `[YYYY-MM-DD-slug](./YYYY-MM-DD-slug.md)`
- Wiki topic: `[Topic](../../../wiki/topic.md)`

## Deprecation capture

Save as `raw/YYYY-MM-DD-adr-<project-slug>-deprecate-<slug>.md`:

```markdown
# Deprecate <Decision Title>

**Date:** YYYY-MM-DD
**Deprecates:** YYYY-MM-DD-slug
**Project:** [<Project Name>](../README.md)
**Recorded by:** <agent name or person>

## Context

Why the decision no longer applies, in a line or two.
```
