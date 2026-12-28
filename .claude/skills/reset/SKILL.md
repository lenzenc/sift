---
name: reset
description: Clear Sift's content and start over - either wipe raw/, wiki/, projects/, and archive/ entirely, or keep the original notes and discard only the generated wiki and project pages so they can be re-processed.
argument-hint: "[all | keep-notes]"
disable-model-invocation: true
allowed-tools: Bash(git status *), Bash(git log *)
---

# Reset

Return the repository to an empty state. This is the only place where removing archived notes is allowed, which is why it can be started by the owner alone and never on your own initiative.

All the work is done by `.claude/skills/reset/scripts/reset.sh`. Your part is to make sure the owner knows what is about to go, and then run it. Do not delete or move files yourself.

## Current state

<preview>
!`"${CLAUDE_SKILL_DIR}/scripts/reset.sh" 2>&1 || true`
</preview>

## Requested mode

$ARGUMENTS

## The two modes

- **`all`**: empties `raw/` (including `raw/assets/`), `wiki/`, `projects/`, and `archive/`. Use it to start from nothing.
- **`keep-notes`**: discards the wiki pages and projects, and moves every archived note back into `raw/`. Nothing the owner wrote is lost, and `/process` can rebuild the wiki from scratch. Use it to redo the sifting, for example after changing the rules or skills.

In both modes the skills, rules, hooks, and settings under `.claude/` are left alone, along with `CLAUDE.md` and `README.md`.

## Steps

1. If no mode was given above, ask which one, explaining the difference in a sentence each. Do not pick for them.
2. If the preview lists uncommitted changes, stop and say so. The script refuses to run over them, because they are the one thing a reset could not bring back. Let the owner decide whether to commit or discard them.
3. Tell the owner, using the counts from the preview, exactly what the chosen mode will remove, and ask for a yes. Having typed `/reset` is not the yes: they have not yet seen the counts.
4. After they confirm, run `.claude/skills/reset/scripts/reset.sh <mode> --confirm`.
5. Pass on the script's output, including the tag name and the undo command.

## Why this is safe to offer

Before changing anything, the script tags the current commit as `sift-pre-reset-<timestamp>`, and it records the reset as a single commit. `git revert HEAD` brings everything back, and the tag remains as a permanent pointer to the pre-reset state. If the owner wants the old content gone from history as well, that is a separate, manual Git operation; do not do it as part of this skill.

## Finish

Report in two or three lines: the mode, what is now in `raw/`, and how to undo. No further commit is needed; the script made it.
