---
paths:
  - "projects/**"
---

# Project pages

Each piece of active work has one folder, `projects/<project-slug>/`, with a `README.md`:

```markdown
# Project Name

One or two lines on what the project is, linking to relevant topics such as [Topic](../../wiki/topic.md).

## Decisions
- YYYY-MM-DD: <decision>.

## Open Questions
- <unresolved question>

## Sources
- [YYYY-MM-DD-slug.md](../../archive/YYYY-MM-DD-slug.md)
```

- `## Decisions` holds dated bullets, oldest first, newest last. Decisions are appended, not rewritten: a reversed decision gets a new dated bullet that says what changed.
- `## Open Questions` is omitted when there are none.
- `## Sources` is required and comes last, deduplicated, oldest first.
- A project with Architecture Decision Records also links `[ADRs](./adr/index.md)` from its overview. The `adr/` folder is created when the first ADR capture is processed, not ahead of time. Formats are in `.claude/rules/adr.md`.
- Link attachments as `../../raw/assets/<file>`.
