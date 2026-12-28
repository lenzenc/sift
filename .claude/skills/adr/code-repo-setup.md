# Connecting a code repository to Sift's ADRs

A Claude Code session opened in a project's code repository does not load Sift's skills or rules. Two small additions to that repository give it what it needs.

## 1. Let the session reach Sift

In the code repository's `.claude/settings.local.json` (local, because the path is specific to this machine):

```json
{
  "permissions": {
    "additionalDirectories": ["/Users/craiglenzen/dev/sift"]
  }
}
```

Alternatively, start the session with `claude --add-dir /Users/craiglenzen/dev/sift`.

## 2. Add this block to the code repository's `CLAUDE.md`

Replace `<project-slug>` with the folder name under `projects/`.

```markdown
## Architecture Decision Records

Decisions for this repository are recorded in Sift at `/Users/craiglenzen/dev/sift`, under `projects/<project-slug>/adr/`. They exist so settled trade-offs are not reversed by accident.

- **Before planning a change:** read `projects/<project-slug>/adr/index.md` in Sift and list `raw/*-adr-<project-slug>-*.md` there for captures not yet published. Name the `Accepted` ADRs and pending captures relevant to the task. Open a full ADR when it covers the area being changed or when the code carries an `adr: see YYYY-MM-DD-slug` comment pointing to it. Follow `Superseded by` links to the current ADR.
- **Accepted ADRs are binding.** If a task seems to require going against one, raise it rather than working around it.
- **When to record:** only for substantive, hard-to-reverse, or cross-cutting decisions. The threshold, steps, and template are in Sift at `.claude/skills/adr/SKILL.md` and `.claude/skills/adr/template.md`; read them before writing one.
- **How to record:** write the draft to `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md` in Sift, add `// adr: see YYYY-MM-DD-slug` at the load-bearing code boundaries here, and commit the capture in the Sift repository with `sift: capture adr <project-slug>/YYYY-MM-DD-<slug>`. Do not write under `projects/<project-slug>/adr/` or push; publishing happens when `/process` is next run in Sift.
- **If Sift cannot be read:** say once that ADRs could not be loaded and continue with the task.
```

Commits made from another repository's session still pass through Git normally, but Sift's Claude Code commit hook only runs for sessions started in Sift. That is acceptable here because an ADR capture only adds a file to `raw/`.
