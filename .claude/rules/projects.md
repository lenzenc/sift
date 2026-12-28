---
paths:
  - "projects/**"
---

# Project pages

A project is an effort with an aim and a trail of decisions. Each one gets a folder, `projects/<project-slug>/`, whose `README.md` looks like this:

```markdown
# Project Name

What the project is for, in a sentence or two, pointing at the subjects it involves, such as [Topic](../../wiki/topic.md).

## Decisions
- YYYY-MM-DD: <what was decided>.

## Open Questions
- <something not yet settled>

## Sources
- [YYYY-MM-DD-slug.md](../../archive/YYYY-MM-DD-slug.md)
```

- `## Decisions` is a running list in date order, latest at the bottom. Entries are added, never reworded. When a decision is reversed, the reversal is a new entry that says what it replaces.
- Leave out `## Open Questions` if nothing is open.
- `## Sources` is always present and always last: links into `archive/`, earliest first, each note once.
- If the project has decision records, its opening lines also link `[ADRs](./adr/index.md)`. The `adr/` folder comes into existence when the project's first ADR is published; do not create it empty. See `.claude/rules/adr.md`.
- An attached file is linked as `../../raw/assets/<file>`, at the point where the text relies on what it shows. The page states in words what matters in the file.
