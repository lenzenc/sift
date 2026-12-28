---
paths:
  - "wiki/**"
---

# Wiki pages and index

## A topic page

All pages sit directly in `wiki/`; there are no subfolders. A page covers one subject and is named for what the owner would call that subject, for example `episode-length.md`.

```markdown
# Topic Name

What is currently known about the subject, stated briefly and in the owner's own terms. Paragraphs or bullets, whichever suits the material.

## Open Questions
- Something undecided, two notes that disagree, or a proposal to split the page. (YYYY-MM-DD)

## Sources
- [YYYY-MM-DD-slug.md](../archive/YYYY-MM-DD-slug.md)
```

- Drop `## Open Questions` when the page has none.
- `## Sources` is always present and always the final section. Its links go to `archive/`, earliest first, each note once.
- Point to related subjects in the running text: `[Other Topic](./other-topic.md)`.
- An attached file is linked as `../raw/assets/<file>`, at the point where the text relies on what it shows. The page states in words what matters in the file, so it can be read and searched without opening the attachment.

## Adding to a page

A page should read as the present state of knowledge, as if written in one sitting. Fold new material into the text where it belongs. Do not stack it at the bottom under a date heading: the chronological record is already kept by `archive/` and by Git, and a page built from dated additions has to be read end to end to learn what is true now.

Where the owner put something memorably, use their words, in quotation marks if that helps.

If the new note says something different from the page, both versions stay. State the newer one with its date alongside the older, and add the disagreement to `## Open Questions`.

Once a page is longer than about 150 lines, add a proposal to divide it under `## Open Questions`. Do not divide it yourself, because other pages link to it under its current name.

## `wiki/index.md`

- Lists every topic page once, in alphabetical order by link text (case ignored), inside `<!-- TOPICS_START -->` and `<!-- TOPICS_END -->`. Text outside the markers is not yours to change.
- One line per page: `- [Topic Name](./topic-name.md) — <what the page covers, in one sentence>`
- `index.md` itself is not listed.
