---
paths:
  - "raw/**"
  - "archive/**"
---

# Inbox and archive

## Notes in `raw/`

A captured note is a small header followed by the input, untouched:

```markdown
# <Short Title>
Captured: YYYY-MM-DD
Date: <YYYY-MM-DD the thing happened>
Source: <where it came from: a URL or a file name>
Project: <project-slug>

<the input, word for word>
```

- It is saved as `raw/YYYY-MM-DD-<slug>.md`, with a slug of two to five words. When that name is already in use, try `-2`, then `-3`, and so on. A note already in the inbox is never replaced.
- One empty line separates the header from the body. The `Source:` line appears only when there is a source to name. The `Date:` line appears only when the owner said that what the note records happened on a different day from its capture.
- The `Project:` line appears when a project was selected with `/project select`, or the owner named one, at the time of capture. It records which project the owner was working on. The slug is that of a folder in `projects/`.
- A note written by `/project` also has an `Action:` line, `create`, `decision`, or `archive`, directly under `Project:`. It records what the owner did, so that the project can be rebuilt from its notes. No other skill writes this line. Both lines count only in the header; the same words in the body are just text.
- A file that accompanies a note is copied as-is into `raw/assets/` under a hyphenated lowercase name, and the note links to it as `../raw/assets/<file>`. Writing the link that way means it still resolves after the note has moved to `archive/`, which `./assets/<file>` would not.
- A picture pasted into the conversation is saved the same way, once `/capture` has recovered it from the path shown for it or from the clipboard. If it cannot be recovered, the note is not written until the owner supplies the file.
- A web page saved with `/capture <url> --full` is stored in `raw/assets/` exactly as downloaded. The note holds the URL and a link to that copy.
- A long paste is added to the note by script from the clipboard, never retyped.
- A note that is only a file has a body that is only the link. What the file shows is described later, on the pages `/process` writes, never in the note.
- A file named `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md` is an ADR capture and follows `.claude/rules/adr.md` instead of the layout above.
- The owner may save notes here directly, without a header or a date in the name. Do not tidy them. `/process` copes with both.

## `archive/`

- Sifting a note ends with `git mv` from `raw/` to `archive/`, keeping the file's bytes exactly as they were.
- A note whose name does not start with a date gets one added in front: the date on its `Captured:` line, or the current date if it has none.
- When the destination name is in use, try `-2`, then `-3`, and so on. Nothing in the archive is ever replaced.
- What is in the archive stays as it is, permanently. That includes mistakes: a typo or a dead link in an archived note is part of the record, and pages elsewhere cite the file as the original.
- Attached files remain in `raw/assets/` after their note is archived.
