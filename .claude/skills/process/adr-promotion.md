# Publishing an ADR capture

Used by `/process` when a note in `raw/` is an ADR capture (`YYYY-MM-DD-adr-<project-slug>-<slug>.md`). An ADR is published as its own file rather than merged into wiki prose, because source code points at it by name. Formats are defined in `.claude/rules/adr.md`; read it first if it is not in context.

## Steps

1. **Identify.** Take the project slug and ADR slug from the file name. Project slugs can contain hyphens, so confirm where the project slug ends using the `**Project:**` line and the folders in `projects/`. If the project cannot be determined, leave the capture in `raw/` and report it. If the project is clear but has no folder yet, create `projects/<project-slug>/README.md` in the standard shape.

2. **Deprecation captures.** If the capture has a `**Deprecates:** YYYY-MM-DD-slug` line, it retires an ADR without replacing it. Set the named ADR's `**Status:**` to `Deprecated — <one-line reason from the capture's Context>`, change its index entry's status to `**Deprecated**`, append a `deprecated` log line, and skip to step 8. A deprecation capture is not published as its own ADR.

3. **Publish.** Write `projects/<project-slug>/adr/YYYY-MM-DD-<slug>.md` with the capture's date and slug unchanged and its header lines and sections copied verbatim. Create the `adr/` folder if needed. Links in a capture are already written for this location; change a link target only if it would be broken in the published file.

4. **Sources.** Append to the published ADR:

   ```markdown
   ## Sources
   - [YYYY-MM-DD-adr-<project-slug>-<slug>.md](../../../archive/YYYY-MM-DD-adr-<project-slug>-<slug>.md)
   ```

5. **Index.** Create or update `projects/<project-slug>/adr/index.md`, adding `- [YYYY-MM-DD-slug](./YYYY-MM-DD-slug.md) — **<Status>** — One-line factual summary.` between the markers, newest first. Make sure the project `README.md` links `[ADRs](./adr/index.md)`.

6. **Supersede.** If the capture has `**Supersedes:** YYYY-MM-DD-old-slug`, change only the old ADR's `**Status:**` line to `Superseded by [YYYY-MM-DD-<slug>](./YYYY-MM-DD-<slug>.md)`, and change its index entry to `**Superseded**` with `(superseded by [YYYY-MM-DD-<slug>](./YYYY-MM-DD-<slug>.md))` appended to its summary. Leave the old ADR's Context, Decision, and Consequences as written: they are the record of what was believed at the time.

7. **Log.** Append one line to `projects/<project-slug>/adr/log.md`, creating the file if needed. Get the timestamp with `date "+%Y-%m-%d %H:%M %Z"`.

   ```text
   - YYYY-MM-DD HH:MM <TZ> | <name from **Recorded by:**> | created | YYYY-MM-DD-slug | <short note>
   ```

   For a supersession, also append a `superseded` line whose target is `YYYY-MM-DD-old-slug -> YYYY-MM-DD-slug`.

8. **Cross-link.** If a wiki page covers the same subject, add a link from it to the published ADR, such as `[ADR: <title>](../projects/<project-slug>/adr/YYYY-MM-DD-<slug>.md)`, and cite the archived capture in that page's `## Sources`. A one-line dated bullet linking the ADR may be added to the project's `## Decisions`. Do not restate the ADR's content in wiki prose; two copies drift apart.

Then return to `/process` sub-step 7 to archive the capture. ADR captures count as processed notes in the commit message and report; mention published, superseded, and deprecated ADRs on the report's second line.

## Checks before moving on

- The published file name equals the capture's date and ADR slug.
- Every dated ADR file in the folder appears exactly once in `adr/index.md`, and each entry's status word matches the file's `**Status:**` line.
