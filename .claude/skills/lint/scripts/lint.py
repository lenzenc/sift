#!/usr/bin/env python3
"""Mechanical consistency checks for a Sift repository.

Usage: lint.py [--root PATH]

Prints findings grouped by check. "Issues" break a convention and make the
exit status 1; "notes" are informational (backlog, orphans, large pages).
Read-only: this script never changes a file.
"""

import argparse
import re
import sys
from collections import defaultdict
from pathlib import Path
from urllib.parse import unquote

KEBAB = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
DATED = re.compile(r"^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*$")
ADR_CAPTURE = re.compile(r"^(\d{4}-\d{2}-\d{2})-adr-(.+)$")
LINK = re.compile(r"!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
WIKILINK = re.compile(r"!?\[\[[^\]]+\]\]")
INLINE_CODE = re.compile(r"`[^`]*`")
SCHEME = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")
INDEX_ENTRY = re.compile(r"^- \[(.+?)\]\(\./([^)]+)\) — \S.*$")
ADR_ENTRY = re.compile(r"^- \[(.+?)\]\(\./([^)]+)\) — \*\*(\w+)\*\* — \S.*$")
STATUS = re.compile(r"^\*\*Status:\*\*\s*(\w+)", re.M)
PROJECT_STATUS = re.compile(r"^\*\*Status:\*\* (Active|Completed — \d{4}-\d{2}-\d{2})\s*$", re.M)
PROJECT_LINE = re.compile(r"^Project:\s*(\S+)\s*$")
PROJECT_PAGES = (
    "requirements.md",
    "architecture.md",
    "decisions.md",
    "actions.md",
    "milestones.md",
    "risks.md",
    "meetings.md",
)
PAGE_LINES = 150


class Report:
    def __init__(self):
        self.issues = defaultdict(list)
        self.notes = defaultdict(list)

    def issue(self, group, text):
        self.issues[group].append(text)

    def note(self, group, text):
        self.notes[group].append(text)


def prose_lines(text):
    """Yield (line_number, line) outside fenced code, with inline code removed."""
    fence = None
    for number, line in enumerate(text.splitlines(), 1):
        stripped = line.lstrip()
        marker = stripped[:3]
        if fence:
            if marker == fence:
                fence = None
            continue
        if marker in ("```", "~~~"):
            fence = marker
            continue
        yield number, INLINE_CODE.sub("", line)


def read(path):
    return path.read_text(encoding="utf-8", errors="replace")


def md_files(folder, recursive=False):
    if not folder.is_dir():
        return []
    pattern = "**/*.md" if recursive else "*.md"
    return sorted(p for p in folder.glob(pattern) if p.is_file())


def links_in(text):
    """Return [(line_number, target)] for relative links in prose."""
    found = []
    for number, line in prose_lines(text):
        for match in LINK.finditer(line):
            target = match.group(1)
            if target.startswith("#") or SCHEME.match(target):
                continue
            found.append((number, target))
    return found


def h2_sections(text):
    """Return ordered [(heading, [lines])] for level-2 sections in prose."""
    sections = []
    for _, line in prose_lines(text):
        if line.startswith("## "):
            sections.append((line[3:].strip(), []))
        elif sections:
            sections[-1][1].append(line)
    return sections


class Linter:
    def __init__(self, root):
        self.root = root
        self.report = Report()
        self.wiki = root / "wiki"
        self.projects = root / "projects"
        self.raw = root / "raw"
        self.archive = root / "archive"
        self.project_dirs = (
            sorted(p for p in self.projects.iterdir() if p.is_dir())
            if self.projects.is_dir()
            else []
        )
        self.captures = self._adr_captures()
        # Paths that will exist once pending ADR captures are published.
        self.virtual = {
            home / (date + "-" + slug + ".md")
            for _, (home, date, slug) in self.captures.items()
            if home is not None
        }

    def rel(self, path):
        try:
            return path.relative_to(self.root).as_posix()
        except ValueError:
            return str(path)

    def _adr_captures(self):
        """Map each ADR capture in raw/ to (published folder, date, slug)."""
        slugs = sorted((p.name for p in self.project_dirs), key=len, reverse=True)
        captures = {}
        for path in md_files(self.raw):
            match = ADR_CAPTURE.match(path.stem)
            if not match:
                continue
            date, rest = match.groups()
            home = slug = None
            for project in slugs:
                if rest.startswith(project + "-"):
                    home = self.projects / project / "adr"
                    slug = rest[len(project) + 1:]
                    break
            captures[path] = (home, date, slug)
        return captures

    # -- checks ---------------------------------------------------------

    def check_links(self):
        group = "Broken links"
        files = [p for p in md_files(self.root) if p.name != "CLAUDE.md"]
        files += md_files(self.wiki, recursive=True)
        files += md_files(self.projects, recursive=True)
        files += md_files(self.raw)
        for path in files:
            text = read(path)
            base = path.parent
            in_raw = path.parent == self.raw
            if path in self.captures:
                home = self.captures[path][0]
                if home is None:
                    self.report.note(
                        "Pending ADR captures",
                        "%s: project folder not found yet, links not checked"
                        % self.rel(path),
                    )
                    continue
                base = home
            for number, target in links_in(text):
                where = "%s:%d" % (self.rel(path), number)
                clean = unquote(target.split("#", 1)[0])
                if not clean:
                    continue
                if clean.startswith("/"):
                    self.report.issue(group, "%s: `%s` is not a relative link" % (where, target))
                    continue
                resolved = (base / clean).resolve()
                if resolved.exists() or resolved in self.virtual:
                    continue
                message = "%s: `%s` does not exist" % (where, target)
                if in_raw and path not in self.captures:
                    # Verbatim captures are not edited, so this is only a heads-up.
                    self.report.note("Broken links in unprocessed notes", message)
                else:
                    self.report.issue(group, message)

    def check_syntax(self):
        group = "Non-portable Markdown"
        for path in md_files(self.wiki, recursive=True) + md_files(self.projects, recursive=True):
            text = read(path)
            name = self.rel(path)
            if text.startswith("---\n") or text.startswith("---\r\n"):
                self.report.issue(group, "%s: YAML frontmatter" % name)
            h1 = 0
            for number, line in prose_lines(text):
                if WIKILINK.search(line):
                    self.report.issue(group, "%s:%d: wikilink or embed" % (name, number))
                if line.startswith("# "):
                    h1 += 1
            first = text.split("\n", 1)[0]
            if not first.startswith("# "):
                self.report.issue(group, "%s: first line is not a `# ` title" % name)
            elif h1 != 1:
                self.report.issue(group, "%s: %d `# ` titles, expected 1" % (name, h1))

    def check_names(self):
        group = "File names"
        if self.wiki.is_dir():
            for entry in sorted(self.wiki.iterdir()):
                if entry.is_dir():
                    self.report.issue(group, "%s/: wiki/ must be flat" % self.rel(entry))
                elif entry.suffix == ".md" and not KEBAB.match(entry.stem):
                    self.report.issue(group, "%s: not lowercase kebab-case" % self.rel(entry))
        for project in self.project_dirs:
            if not KEBAB.match(project.name):
                self.report.issue(group, "%s/: not lowercase kebab-case" % self.rel(project))
            if not (project / "README.md").is_file():
                self.report.issue(group, "%s/: missing README.md" % self.rel(project))
        for path in md_files(self.archive):
            if not DATED.match(path.stem):
                self.report.issue(group, "%s: not YYYY-MM-DD-<slug>.md" % self.rel(path))

    def check_index(self):
        group = "Wiki index"
        index = self.wiki / "index.md"
        pages = {p.name for p in md_files(self.wiki) if p.name != "index.md"}
        if not index.is_file():
            self.report.issue(group, "wiki/index.md is missing")
            return
        text = read(index)
        if "<!-- TOPICS_START -->" not in text or "<!-- TOPICS_END -->" not in text:
            self.report.issue(group, "wiki/index.md: TOPICS_START / TOPICS_END markers missing")
            return
        body = text.split("<!-- TOPICS_START -->", 1)[1].split("<!-- TOPICS_END -->", 1)[0]
        titles, seen = [], defaultdict(int)
        for line in body.splitlines():
            if not line.strip():
                continue
            match = INDEX_ENTRY.match(line)
            if not match:
                self.report.issue(group, "malformed entry: %s" % line.strip())
                continue
            titles.append(match.group(1))
            seen[match.group(2)] += 1
        for target, count in sorted(seen.items()):
            if target not in pages:
                self.report.issue(group, "entry points to missing page wiki/%s" % target)
            if count > 1:
                self.report.issue(group, "wiki/%s is listed %d times" % (target, count))
        for page in sorted(pages - set(seen)):
            self.report.issue(group, "wiki/%s is not in the index" % page)
        if titles != sorted(titles, key=str.casefold):
            self.report.issue(group, "entries are not in alphabetical order")

    def check_orphans(self):
        pages = [p for p in md_files(self.wiki) if p.name != "index.md"]
        linked = set()
        sources = pages + md_files(self.projects, recursive=True)
        for path in sources:
            for _, target in links_in(read(path)):
                resolved = (path.parent / unquote(target.split("#", 1)[0])).resolve()
                if resolved != path.resolve():
                    linked.add(resolved)
        for page in pages:
            if page.resolve() not in linked:
                self.report.note(
                    "Orphan pages", "%s: no other wiki or project page links here" % self.rel(page)
                )

    def _needs_sources(self):
        pages = [p for p in md_files(self.wiki) if p.name != "index.md"]
        for project in self.project_dirs:
            pages += md_files(project)
            pages += [p for p in md_files(project / "adr") if DATED.match(p.stem)]
        return pages

    def check_sources(self):
        group = "Sources"
        archive = self.archive.resolve()
        for path in self._needs_sources():
            name = self.rel(path)
            sections = h2_sections(read(path))
            headings = [heading for heading, _ in sections]
            if "Sources" not in headings:
                self.report.issue(group, "%s: no `## Sources` footer" % name)
                continue
            if headings[-1] != "Sources":
                self.report.issue(group, "%s: `## Sources` is not the last section" % name)
            body = "\n".join(dict(sections)["Sources"])
            targets = [t for _, t in links_in(body)]
            if not targets:
                self.report.issue(group, "%s: `## Sources` has no links" % name)
            for target in targets:
                resolved = (path.parent / unquote(target.split("#", 1)[0])).resolve()
                if archive not in resolved.parents:
                    self.report.issue(group, "%s: source `%s` is not in archive/" % (name, target))
            if len(targets) != len(set(targets)):
                self.report.issue(group, "%s: duplicate source links" % name)

    def check_projects(self):
        group = "Project pages"
        for project in self.project_dirs:
            pages = [p for p in md_files(project) if p.name != "README.md"]
            for page in pages:
                if page.name not in PROJECT_PAGES:
                    self.report.issue(group, "%s: not one of the project pages" % self.rel(page))
            readme = project / "README.md"
            if not readme.is_file():
                continue  # reported under File names
            name = self.rel(readme)
            text = read(readme)
            if not PROJECT_STATUS.search(text):
                self.report.issue(
                    group,
                    "%s: no `**Status:** Active` or `**Status:** Completed — YYYY-MM-DD` line" % name,
                )
            if "Decisions" in [heading for heading, _ in h2_sections(text)]:
                self.report.issue(group, "%s: `## Decisions` belongs in decisions.md" % name)
            linked = {(project / unquote(t.split("#", 1)[0])).resolve() for _, t in links_in(text)}
            for page in pages:
                if page.resolve() not in linked:
                    self.report.issue(group, "%s: does not link ./%s" % (name, page.name))

    def check_project_names(self):
        """Note captures and a selection that name a project with no folder."""
        group = "Unknown project names"
        known = {p.name for p in self.project_dirs}
        for path in md_files(self.raw):
            if path in self.captures:
                continue
            # Only the header counts: the lines above the first empty one.
            for line in read(path).split("\n\n", 1)[0].splitlines():
                match = PROJECT_LINE.match(line)
                if match and match.group(1) not in known:
                    self.report.note(
                        group, "%s: no folder projects/%s/ yet" % (self.rel(path), match.group(1))
                    )
        selection = self.root / ".current-project"
        if selection.is_file():
            slug = read(selection).strip()
            if slug and slug not in known:
                self.report.note(group, ".current-project: no folder projects/%s/" % slug)

    def check_adrs(self):
        group = "ADRs"
        for project in self.project_dirs:
            folder = project / "adr"
            if not folder.is_dir():
                continue
            name = self.rel(folder)
            adrs = {}
            for entry in sorted(folder.iterdir()):
                if entry.name in ("index.md", "log.md"):
                    continue
                if entry.is_file() and entry.suffix == ".md" and DATED.match(entry.stem):
                    adrs[entry.name] = entry
                else:
                    self.report.issue(group, "%s: unexpected item in adr/" % self.rel(entry))
            readme = project / "README.md"
            if readme.is_file() and "./adr/index.md" not in [t for _, t in links_in(read(readme))]:
                self.report.issue(group, "%s: does not link ./adr/index.md" % self.rel(readme))
            index = folder / "index.md"
            if not index.is_file():
                self.report.issue(group, "%s/index.md is missing" % name)
                continue
            text = read(index)
            if "<!-- ADRS_START -->" not in text or "<!-- ADRS_END -->" not in text:
                self.report.issue(group, "%s/index.md: ADRS_START / ADRS_END markers missing" % name)
                continue
            body = text.split("<!-- ADRS_START -->", 1)[1].split("<!-- ADRS_END -->", 1)[0]
            order, listed = [], defaultdict(int)
            for line in body.splitlines():
                if not line.strip():
                    continue
                match = ADR_ENTRY.match(line)
                if not match:
                    self.report.issue(group, "%s/index.md: malformed entry: %s" % (name, line.strip()))
                    continue
                target, status = match.group(2), match.group(3)
                order.append(target)
                listed[target] += 1
                if target not in adrs:
                    self.report.issue(group, "%s/index.md: entry points to missing %s" % (name, target))
                    continue
                found = STATUS.search(read(adrs[target]))
                if not found:
                    self.report.issue(group, "%s/%s: no `**Status:**` line" % (name, target))
                elif found.group(1) != status:
                    self.report.issue(
                        group,
                        "%s/%s: status is %s but the index says %s"
                        % (name, target, found.group(1), status),
                    )
            for target, count in sorted(listed.items()):
                if count > 1:
                    self.report.issue(group, "%s/index.md: %s is listed %d times" % (name, target, count))
            for missing in sorted(set(adrs) - set(listed)):
                self.report.issue(group, "%s/%s is not in the index" % (name, missing))
            dates = [target[:10] for target in order]
            if dates != sorted(dates, reverse=True):
                self.report.issue(group, "%s/index.md: entries are not newest first" % name)

    def check_backlog(self):
        for path in md_files(self.raw):
            if path in self.captures:
                home = self.captures[path][0]
                where = self.rel(home) if home else "unknown project"
                self.report.note("Pending ADR captures", "%s -> %s" % (self.rel(path), where))
            else:
                self.report.note("Backlog in raw/", self.rel(path))

    def check_size(self):
        for path in md_files(self.wiki):
            if path.name == "index.md":
                continue
            count = len(read(path).splitlines())
            if count > PAGE_LINES:
                self.report.note("Split candidates", "%s: %d lines" % (self.rel(path), count))

    def run(self):
        self.check_links()
        self.check_syntax()
        self.check_names()
        self.check_index()
        self.check_sources()
        self.check_projects()
        self.check_project_names()
        self.check_adrs()
        self.check_orphans()
        self.check_backlog()
        self.check_size()
        return self.report


def main():
    default_root = Path(__file__).resolve().parents[4]
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--root", type=Path, default=default_root)
    root = parser.parse_args().root.resolve()
    if not (root / "wiki").is_dir():
        print("lint: %s does not look like a Sift repository (no wiki/)" % root, file=sys.stderr)
        return 2

    report = Linter(root).run()
    for title, groups in (("ISSUES", report.issues), ("NOTES", report.notes)):
        if not groups:
            continue
        print(title)
        for group, items in groups.items():
            print("\n%s (%d)" % (group, len(items)))
            for item in items:
                print("- " + item)
        print()
    issues = sum(len(v) for v in report.issues.values())
    notes = sum(len(v) for v in report.notes.values())
    print("Summary: %d issue(s), %d note(s)." % (issues, notes))
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
