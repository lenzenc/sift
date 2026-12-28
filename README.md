# Sift

A personal second brain in plain Markdown, run with [Claude Code](https://claude.com/claude-code). Drop rough notes into an inbox; Claude sifts them into a linked wiki and project pages and keeps every original, unchanged, in an archive.

## Folders

```text
raw/        Inbox: unprocessed captures (YYYY-MM-DD-<slug>.md), attachments in raw/assets/
wiki/       Living topic pages, one topic per file, listed in wiki/index.md
projects/   Active work: projects/<slug>/README.md, optional adr/ for decision records
archive/    Every processed original, never edited or deleted
.claude/    Skills, rules, hooks, and settings that make the above work
```

## Daily use

Open this folder in Claude Code and use the skills, or just ask in plain words.

| Skill | What it does |
| --- | --- |
| `/capture <note, link, or file>` | Saves the input verbatim into `raw/`. |
| `/process` | Merges everything in `raw/` into `wiki/` and `projects/`, archives the originals, commits. |
| `/query <question>` | Answers from your notes with citations. Changes nothing. |
| `/lint` | Reports broken links, index drift, missing sources, and the backlog. `/lint fix` repairs them. |
| `/adr record <project> ...` | Captures an Architecture Decision Record for a software project. |

You can also drop Markdown files straight into `raw/` yourself; `/process` picks them up.

## Guarantees

1. Originals are moved to `archive/`, never deleted.
2. The archive is immutable.
3. Existing pages are read and merged into before new ones are created.
4. Every wiki and project page cites its archived sources, and every pass is one Git commit.
5. Your wording is kept, and contradictions are logged under `## Open Questions` rather than overwritten.

The first two are enforced, not just requested: a permission rule denies edits under `archive/`, and a hook (`.claude/hooks/check-invariants.sh`) blocks any commit that modifies archived files or drops a note from `raw/` without an identical archive copy. Skills commit locally and never push.

## How it is put together

- `CLAUDE.md` holds the core contract and loads in every session.
- `.claude/rules/` holds page formats, scoped by path so they load when a matching file is opened.
- `.claude/skills/` holds one skill per workflow. `lint` ships a dependency-free Python script for the mechanical checks; `process` runs the same script to verify its own work.
- `.claude/settings.json` holds permissions and hook registration.

To use ADRs from a project's own code repository, see `.claude/skills/adr/code-repo-setup.md`.
