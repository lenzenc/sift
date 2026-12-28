# ADR capture template

Save as `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md`. The header field names are fixed, because `/process` and the lint script read them. Leave out `**Supersedes:**`, `**Consulted ADRs:**`, and `## Code Pointers` when there is nothing to put in them. Write links as they will resolve once the file is published in `projects/<project-slug>/adr/`.

```markdown
# <The decision, as a short title>

**Date:** YYYY-MM-DD
**Status:** Accepted
**Project:** [<Project Name>](../README.md)
**Recorded by:** <who wrote this: a person or an agent>
**Supersedes:** YYYY-MM-DD-old-slug
**Consulted ADRs:** YYYY-MM-DD-slug, YYYY-MM-DD-other-slug

## Context

The situation that forced a choice. Describe what was true at the time: the requirement, limit, incident, or deadline behind it, and the options that were on the table. Write for someone who was not in the room and is wondering why it was not done the obvious other way.

## Decision

What we are doing, stated plainly: "We will ...". Spell out the rule that later code has to keep to, and where its edges are, so a reader can tell whether a change they are about to make falls inside or outside it.

## Consequences

- **Gains:** what this buys us.
- **Costs:** what it rules out, slows down, or makes awkward.
- **Revisit when:** the conditions under which this should be reopened, and any work knowingly left for later.

## Code Pointers

- `path/to/file` — what in this file depends on the decision (`// adr: see YYYY-MM-DD-slug`)
```

## Link forms

- The project page: `[Project Name](../README.md)`
- Another ADR in the same project: `[YYYY-MM-DD-slug](./YYYY-MM-DD-slug.md)`
- A wiki topic: `[Topic](../../../wiki/topic.md)`

## Deprecation capture

For retiring an ADR that nothing replaces. Save as `raw/YYYY-MM-DD-adr-<project-slug>-deprecate-<slug>.md`:

```markdown
# Deprecate <title of the ADR being retired>

**Date:** YYYY-MM-DD
**Deprecates:** YYYY-MM-DD-slug
**Project:** [<Project Name>](../README.md)
**Recorded by:** <who wrote this: a person or an agent>

## Context

One or two lines on what changed so that the decision no longer holds.
```
