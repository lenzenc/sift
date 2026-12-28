# Publishing an ADR capture

`/process` follows this file for any inbox note that is an ADR draft (`YYYY-MM-DD-adr-<project-slug>-<slug>.md`). Unlike an ordinary note, a draft is not blended into wiki pages. It becomes a file of its own, because code comments refer to it by name. The layouts are in `.claude/rules/adr.md`; read that file now if you have not.

## Steps

1. **Work out which project and which ADR.** Both slugs come from the file name, but a project slug may itself contain hyphens, so the split is ambiguous from the name alone. Settle it with the draft's `**Project:**` line and the list of folders in `projects/`. A draft whose project you cannot establish stays in `raw/`; say so in the report. A project that is clearly named but has no folder yet gets a `projects/<project-slug>/README.md` in the usual layout, with `**Status:** Active`.

2. **Is it a withdrawal?** A draft carrying `**Deprecates:** YYYY-MM-DD-slug` withdraws that ADR and puts nothing in its place. For such a draft:
   - set the named ADR's status line to `**Status:** Deprecated — <the reason, taken from the draft's Context, in one line>`;
   - change the bold word on its index line to `**Deprecated**`;
   - add a `deprecated` line to the log (format in step 7);
   - go straight to step 8. The draft does not become an ADR file.

3. **Write the published file.** Create `projects/<project-slug>/adr/YYYY-MM-DD-<slug>.md`, making the `adr/` folder if this is the project's first. Date and slug are the draft's. The header lines and every section are reproduced exactly. Drafts are written with links that already suit this folder, so leave the links alone unless one would be dead here.

4. **Cite the draft.** Add at the end of the published file:

   ```markdown
   ## Sources
   - [YYYY-MM-DD-adr-<project-slug>-<slug>.md](../../../archive/YYYY-MM-DD-adr-<project-slug>-<slug>.md)
   ```

5. **List it.** In `projects/<project-slug>/adr/index.md` (create it from the layout in the rules if absent), add a line inside the markers, keeping the most recent date first: `- [YYYY-MM-DD-slug](./YYYY-MM-DD-slug.md) — **<Status>** — <the decision in one sentence>`. Check that the project's `README.md` contains `[ADRs](./adr/index.md)` at the end of its `## Pages` list, and add it if not.

6. **Retire what it replaces.** When the draft has `**Supersedes:** YYYY-MM-DD-old-slug`:
   - in the old ADR, replace the status line with `**Status:** Superseded by [YYYY-MM-DD-<slug>](./YYYY-MM-DD-<slug>.md)` and touch nothing else in that file, since its body documents the thinking of its day;
   - on the old ADR's index line, change the bold word to `**Superseded**` and add `(superseded by [YYYY-MM-DD-<slug>](./YYYY-MM-DD-<slug>.md))` after its sentence.

7. **Log it.** Add a line at the end of `projects/<project-slug>/adr/log.md`, creating the file from the layout in the rules if absent. `date "+%Y-%m-%d %H:%M %Z"` gives the timestamp.

   ```text
   - YYYY-MM-DD HH:MM <TZ> | <the draft's **Recorded by:** value> | created | YYYY-MM-DD-slug | <short note>
   ```

   A replacement gets a second line with action `superseded` and target `YYYY-MM-DD-old-slug -> YYYY-MM-DD-slug`.

8. **Connect it to the wiki.** Where a wiki page deals with the same matter, give it a link to the ADR, for instance `[ADR: <title>](../projects/<project-slug>/adr/YYYY-MM-DD-<slug>.md)`, and add the draft's archive path to that page's `## Sources`. The project's `decisions.md` gets a dated one-liner that links the ADR, and if the project has an `architecture.md` that covers the same part of the design, bring it up to date and link the ADR there. Pages changed this way list the draft's archive path under `## Sources`. Keep the reasoning itself in the ADR only. A second copy in the wiki would slowly stop matching the first.

Now go back to `/process` sub-step 7 and file the draft in `archive/`. In the commit message and the report, a draft counts as one note. Name any ADRs published, replaced, or withdrawn on the second line of the report.

## Before leaving this note

- The new file's name is the draft's date plus the ADR slug, nothing altered.
- Each dated file in the `adr/` folder has exactly one index line, and the bold word on that line is the first word of the file's status.
