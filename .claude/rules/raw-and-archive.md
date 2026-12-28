---
paths:
  - "raw/**"
  - "archive/**"
---

# Inbox and archive

## `raw/` captures

A capture is the input exactly as given, under a small header:

```markdown
# <Short Title>
Captured: YYYY-MM-DD
Source: <url or original file name, only if there is one>

<the input, verbatim>
```

- File name: `raw/YYYY-MM-DD-<slug>.md`, where the slug is 2–5 lowercase words. If the name is taken, add `-2`, `-3`, and so on; an existing capture is never overwritten.
- Leave a blank line between the header lines and the body. Omit `Source:` when there is none.
- Attachments are saved unchanged in `raw/assets/` with kebab-case names and linked as `../raw/assets/<file>`. That path, rather than `./assets/<file>`, keeps working after the note moves to `archive/`.
- Files named `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md` are ADR captures with their own structure; see `.claude/rules/adr.md`.
- Notes the owner drops in by hand may lack the header or the date prefix. Leave them as they are; processing handles them.

## `archive/`

- A processed note moves from `raw/` to `archive/YYYY-MM-DD-<slug>.md` with `git mv`, byte-for-byte unchanged.
- If the file name has no date prefix, prepend the `Captured:` date, or today's date when there is none.
- If the target name exists, add `-2`, `-3`, and so on. An archive file is never overwritten.
- Archive files are permanent. They are not edited, renamed, or deleted, including to fix typos or broken links, because `## Sources` footers cite them as the original record.
- Files in `raw/assets/` stay where they are after their note is archived.
