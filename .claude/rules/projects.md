---
paths:
  - "projects/**"
---

# Project pages

A project is an effort with an aim and a trail of decisions. Each one gets a folder, `projects/<project-slug>/`, holding a `README.md` and whichever of the pages below it has material for.

## `README.md`

```markdown
# Project Name

**Status:** Active

What the project is for, in a sentence or two, pointing at the subjects it involves, such as [Topic](../../wiki/topic.md).

## Pages
- [Decisions](./decisions.md)
- [Actions](./actions.md)
- [ADRs](./adr/index.md)

## Open Questions
- <something not yet settled> (YYYY-MM-DD)

## Sources
- [YYYY-MM-DD-slug.md](../../archive/YYYY-MM-DD-slug.md)
```

- `**Status:**` is `Active` or `Completed — YYYY-MM-DD`. It becomes `Completed` only when the owner says the project is finished, never because the work looks done. A completed project stays where it is; its folder does not move to `archive/`.
- `## Pages` links every other page the project has, in the order of the table below, with `[ADRs](./adr/index.md)` last. Leave the section out while the README is the only page.
- `## Open Questions` is where the whole project's unsettled points and conflicting statements go, whichever page they concern. Leave it out if nothing is open.

## The other pages

| Page | What belongs there |
| --- | --- |
| `requirements.md` | What the result must do or respect. |
| `architecture.md` | How it is designed, as things stand. |
| `decisions.md` | What was decided, and when. |
| `actions.md` | What someone has committed to do. |
| `milestones.md` | Checkpoints the project is working toward. |
| `risks.md` | What could go wrong. |
| `meetings.md` | Which meetings were held, and what came of them. |

- A page is created when the first note has something for it. Never create an empty one, and do not add pages with other names.
- The title is the page and the project: `# Decisions — Project Name`. Every page ends with `## Sources`, and links back to `[Project Name](./README.md)` in its opening line.
- Each fact has one home. Other pages link to it and do not repeat it.
- Owners, due dates, target dates, and mitigations appear only when a note states them. Leave the missing part out; do not guess it or write a placeholder.
- An idea that nobody has agreed to ("evaluate X", "maybe Y") is not a requirement, decision, or action. It is an open question.

### `requirements.md` and `architecture.md`

These describe the present, and are written like wiki pages: fold new material in where it belongs. Requirements are bullets, grouped under `## ` headings once there are enough to need it. Architecture is short prose. Where an ADR explains a choice, link it, such as `[SQLite store](./adr/YYYY-MM-DD-slug.md)`, and leave the reasoning there.

### `decisions.md`

```markdown
# Decisions — Project Name

What has been decided on [Project Name](./README.md), oldest first.

- YYYY-MM-DD: <what was decided, with the reason if one was given>.

## Sources
- [YYYY-MM-DD-slug.md](../../archive/YYYY-MM-DD-slug.md)
```

A running list, latest at the bottom. Entries are added, never reworded. When a decision is reversed, the reversal is a new entry that says what it replaces. A decision with an ADR gets one line linking the ADR.

### `actions.md` and `milestones.md`

```markdown
- [ ] <what> — <owner>, due YYYY-MM-DD (noted YYYY-MM-DD)
- [x] <what> — <owner>, due YYYY-MM-DD (noted YYYY-MM-DD, done YYYY-MM-DD)
```

- For a milestone, write `target` in place of `due`.
- Tick an entry only when a note says it is done. If one is dropped, tick it and write `dropped YYYY-MM-DD` in place of `done`. Entries are never removed.
- When a date moves, show the new date and keep the old: `due 2026-03-10 (was 2026-03-01, noted ...)`.

### `risks.md`

```markdown
- YYYY-MM-DD: <what could go wrong>. Mitigation: <what is being done about it>.
- YYYY-MM-DD: <what could go wrong>. **Closed YYYY-MM-DD:** <why it no longer applies>.
```

### `meetings.md`

One section per meeting, oldest first. It says who was there and what came out of it in a few lines, points at the pages holding the resulting decisions and actions, and links the archived note.

```markdown
## YYYY-MM-DD: <Meeting name>

With <who>. <What it was about and what it led to>, see [Decisions](./decisions.md). Full record: [YYYY-MM-DD-slug.md](../../archive/YYYY-MM-DD-slug.md).
```

## All project pages

- `## Sources` is always present and always last: links into `archive/`, earliest first, each note once. A page lists only the notes it draws on. The README lists the notes behind its own text and open questions, and the note that began the project.
- The `adr/` folder comes into existence when the project's first ADR is published; do not create it empty. See `.claude/rules/adr.md`.
- An attached file is linked as `../../raw/assets/<file>`, at the point where the text relies on what it shows. The page states in words what matters in the file.
