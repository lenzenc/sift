---
name: lint
description: Audit the Sift repository for drift - broken links, wiki index mismatches, missing Sources footers, project page and ADR index problems, orphan pages, and the raw/ backlog - and report findings. Fixes only when asked. Use when the user asks to lint, audit, check, or health-check their notes or wiki.
argument-hint: "[fix]"
allowed-tools: Read, Glob, Grep, Bash(python3 *), Bash(git status *)
---

# Lint

Report where the repository has drifted from its conventions. By default this is an audit and changes nothing.

## Mechanical checks

Output of `.claude/skills/lint/scripts/lint.py`, run just now:

<lint-output>
!`python3 "${CLAUDE_SKILL_DIR}/scripts/lint.py" 2>&1 || true`
</lint-output>

"Issues" break a convention. "Notes" are informational: backlog, pending ADR captures, unknown project names, orphan pages, and split candidates.

## Arguments

$ARGUMENTS

## Steps

1. Take the script's findings as given; there is no need to redo its checks by hand. If the block above is empty or shows an error from the script itself, run it once with Bash and say what went wrong.
2. Add the checks that need reading, proportionate to the size of the wiki:
   - **Near-duplicate topics:** index entries that look like the same topic under two names (synonyms, plural forms, abbreviations).
   - **Stale open questions:** an `## Open Questions` item that the same page or a linked page now answers.
   - **Unlogged contradictions:** two pages that state conflicting facts with nothing recorded under `## Open Questions`.
   - **Duplicated project facts:** the same decision or action spelled out on two pages of one project, where one should link to the other.
   Read only the pages needed to confirm a suspicion, and report these as observations with the evidence, since they are judgments.
3. Report, grouped by check, with file paths. Give each issue one line saying what is wrong and what the fix would be.

## Fixing

Make changes only when the arguments include `fix` or the user asks for fixes in the conversation.

- Fix in `wiki/`, `projects/`, and `wiki/index.md` only, following `.claude/rules/`.
- Leave `archive/` and `raw/` alone even when a finding points there. A broken link inside an archived note is part of the historical record.
- Fix mechanical issues directly. For judgment calls such as merging two near-duplicate pages, propose the change and wait for a yes; a merge is hard to undo once other pages link to the result.
- Re-run the script afterwards to confirm, then commit.

## Finish

- Audit only: no commit. End with a one-line total, or "Clean: no issues." when there are none.
- After fixes: commit `sift: lint fixes - <short summary>` and list what changed and what was left for the owner.
