# Connecting a code repository to Sift's ADRs

Sift's skills and rules load only in sessions started in Sift. A session started in a project's code repository needs two things added to that repository before it can read and write the project's ADRs.

## 1. Give the session access to Sift

Put this in the code repository's `.claude/settings.local.json`. The local file is the right place because the path only makes sense on this machine.

```json
{
  "permissions": {
    "additionalDirectories": ["/Users/craiglenzen/dev/sift"]
  }
}
```

Launching with `claude --add-dir /Users/craiglenzen/dev/sift` has the same effect for one session.

## 2. Tell the session what to do

Paste the following into the code repository's `CLAUDE.md`, substituting the project's folder name under `projects/` for `<project-slug>`.

```markdown
## Architecture Decision Records

This project's significant technical decisions are written down in a separate notes repository, Sift, at `/Users/craiglenzen/dev/sift`. Check them before changing how something works, so that a choice made on purpose is not undone by accident.

- **Where to look.** Published decisions are listed in `projects/<project-slug>/adr/index.md` inside Sift. Decisions written recently and not yet published are files matching `raw/*-adr-<project-slug>-*.md` there. Check both.
- **Before you plan.** Say which `Accepted` decisions and unpublished drafts are relevant to the task, one line each. Read a decision in full if it concerns the part of the system you are about to change, or if the code you are editing has a comment of the form `adr: see YYYY-MM-DD-slug`. A decision marked `Superseded by` has been replaced; read the one it links to.
- **Accepted decisions hold.** When the task conflicts with one, stop and bring it up. Do not quietly make an exception.
- **Writing a new one.** Reserve this for choices that are costly to reverse or that the whole codebase must follow. Sift's `.claude/skills/adr/SKILL.md` gives the test and the procedure, and `.claude/skills/adr/template.md` the layout. Read both first.
- **Where a new one goes.** Save the draft in Sift as `raw/YYYY-MM-DD-adr-<project-slug>-<slug>.md`. In this repository, add `// adr: see YYYY-MM-DD-slug` at the places in the code that depend on the decision. Commit the draft inside the Sift repository with the message `sift: capture adr <project-slug>/YYYY-MM-DD-<slug>`. Leave `projects/<project-slug>/adr/` alone and do not push. The draft is published when `/process` is next run in Sift.
- **If Sift is unreachable.** Mention once that the decision records could not be read, then get on with the task.
```

One limitation to know about: Sift's commit hook belongs to Sift's Claude Code settings, so it does not run for a commit made from a session in another repository. The risk is small, since recording an ADR only adds one new file under `raw/`.
