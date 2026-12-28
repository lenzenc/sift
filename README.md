# Sift

A long-term memory in plain Markdown, operated with [Claude Code](https://claude.com/claude-code). You throw rough notes into an inbox. Claude sifts them into a wiki you can actually reread, tracks your projects, and files every original away untouched.

## What is in here

```text
raw/        the inbox: notes waiting to be sifted, plus raw/assets/ for attached files
wiki/       one page per subject, all listed in wiki/index.md
projects/   one folder per ongoing effort, with decisions and open questions
archive/    the original of every sifted note, exactly as captured
.claude/    the skills, rules, hooks, and settings that run all of this
```

## Using it

Start Claude Code in this folder. Type a skill, or describe what you want in ordinary language.

| Skill | Result |
| --- | --- |
| `/capture <note, link, or file>` | The input is stored in `raw/` word for word. |
| `/process` | Everything in `raw/` is worked into the wiki and projects, the originals go to `archive/`, and the pass is committed. |
| `/query <question>` | An answer drawn from your notes, with links to the files behind it. Nothing is modified. |
| `/lint` | A report on dead links, index mismatches, pages without sources, and what is waiting in the inbox. `/lint fix` repairs what it can. |
| `/adr record <project> ...` | An architecture decision for a software project is written up and queued for publishing. |

Saving a Markdown file into `raw/` by hand works too. The next `/process` will find it.

### Starting over

`/reset` clears the content. It shows what will be removed and asks before doing anything.

- `/reset all` empties `raw/`, `wiki/`, `projects/`, and `archive/`.
- `/reset keep-notes` throws away the wiki and project pages but moves every archived note back to the inbox, so `/process` can rebuild from your originals.

Either way the previous state is tagged `sift-pre-reset-<timestamp>` first and the reset is one commit, so `git revert HEAD` undoes it.

## What you can rely on

- Nothing you captured is lost in normal use. A note leaves the inbox only by moving to `archive/`, and archived files are never changed. Only `/reset`, which you start yourself, removes them.
- The wiki does not sprawl. Before a page is created, existing pages are searched and extended instead.
- Every statement is traceable. Each page ends with links to the archived notes it came from.
- Every pass can be undone. One run of a skill is one Git commit.
- Your phrasing survives, and Claude does not referee your notes. When two notes disagree, both are kept and the disagreement is listed as an open question.

The first point is enforced by machinery as well as by instruction. Edits under `archive/` are refused by a permission rule, and `.claude/hooks/check-invariants.sh` stops any commit that alters an archived file or removes an inbox note without an exact copy in the archive. Skills commit locally and leave pushing to you.

## How it is built

- `CLAUDE.md` is the short contract every session starts with.
- `.claude/rules/` defines what each kind of page looks like. Each rule file is tied to a folder and loads when a file there is opened.
- `.claude/skills/` has one skill per job. The lint skill includes a small Python script with no dependencies that does the checking a script can do; `/process` runs the same script on its own output.
- `.claude/settings.json` registers the permissions and hooks.

`.claude/skills/adr/code-repo-setup.md` explains how to make a project's code repository aware of its decision records here.
