---
paths:
  - "wiki/**"
---

# Wiki pages and index

## Topic pages

`wiki/` is flat: one topic per file, no subfolders, named with the most common name for the topic in lowercase kebab-case (`self-serve-onboarding.md`).

```markdown
# Topic Name

Terse, factual prose or bullets about the topic, in the owner's voice.

## Open Questions
- Unresolved question, contradiction, or split suggestion. (YYYY-MM-DD)

## Sources
- [YYYY-MM-DD-slug.md](../archive/YYYY-MM-DD-slug.md)
```

- `## Open Questions` is optional; omit it when there is nothing open.
- `## Sources` is required and comes last. Links point into `archive/`, deduplicated, oldest first.
- Link related topics inline as `[Other Topic](./other-topic.md)`.
- Link attachments as `../raw/assets/<file>`.

## Merging

Synthesize new information into the existing text so the page reads as one current account of the topic. Do not append dated diary entries; the dated history already lives in `archive/` and in Git. Keep the owner's distinctive phrases, quoting them where they carry the point.

When a new note contradicts the page, keep the earlier statement, add the update with its date, and record the conflict under `## Open Questions`.

When a page passes roughly 150 lines, add a split suggestion under `## Open Questions` instead of splitting it. A silent split breaks inbound links.

## `wiki/index.md`

- One flat, alphabetical list of every topic page, between `<!-- TOPICS_START -->` and `<!-- TOPICS_END -->`. Leave everything outside the markers alone.
- Entry format: `- [Topic Name](./topic-name.md) — One-line factual summary.`
- Every `wiki/*.md` page except `index.md` appears exactly once.
- Sort by the link text, ignoring case.
