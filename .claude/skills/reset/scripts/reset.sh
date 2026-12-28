#!/bin/bash
# Clears Sift's content so the repository can start over.
#
#   reset.sh                      show what each mode would remove (changes nothing)
#   reset.sh all --confirm        empty raw/, wiki/, projects/, and archive/
#   reset.sh keep-notes --confirm empty wiki/ and projects/, and move every
#                                 archived note back to raw/ for re-processing
#
# A confirmed reset first tags the current commit (sift-pre-reset-<time>), then
# commits the cleared state, so the previous content can always be restored.
# This script is the one sanctioned way to remove archived notes; it commits by
# itself, outside the commit hook that normally protects archive/.

set -u
cd "$(dirname "$0")/../../../.." || exit 1
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "reset: not a git repository" >&2; exit 1; }

mode="${1:-}"
confirm="${2:-}"

count() { find "$@" 2>/dev/null | wc -l | tr -d ' '; }
raw_notes=$(count raw -maxdepth 1 -type f -name '*.md')
assets=$(count raw/assets -type f ! -name .gitkeep)
wiki_pages=$(count wiki -type f ! -name index.md)
projects=$(count projects -mindepth 1 -maxdepth 1 -type d)
archived=$(count archive -type f ! -name .gitkeep)

if [ -z "$mode" ]; then
  cat <<EOF
Current content:
  raw/ notes:      $raw_notes
  raw/assets/:     $assets
  wiki/ pages:     $wiki_pages
  projects/:       $projects
  archive/ notes:  $archived

all         removes everything listed above.
keep-notes  removes the $wiki_pages wiki page(s) and $projects project(s), and moves the
            $archived archived note(s) back into raw/. Notes already in raw/ and
            files in raw/assets/ stay.

Uncommitted changes:
$(git status --short | sed 's/^/  /')
EOF
  exit 0
fi

case "$mode" in
  all|keep-notes) ;;
  *) echo "reset: unknown mode '$mode' (use: all | keep-notes)" >&2; exit 1 ;;
esac
if [ "$confirm" != "--confirm" ]; then
  echo "reset: add --confirm to actually reset; run with no arguments to preview" >&2
  exit 1
fi
if [ -n "$(git status --porcelain)" ]; then
  echo "reset: the working tree has uncommitted changes, which a reset would destroy for good." >&2
  echo "Commit or discard them first:" >&2
  git status --short >&2
  exit 1
fi

tag=""
if git rev-parse --verify -q HEAD >/dev/null; then
  base="sift-pre-reset-$(date +%Y%m%d-%H%M%S)"
  tag="$base"; n=2
  while git rev-parse -q --verify "refs/tags/$tag" >/dev/null; do
    tag="$base-$n"; n=$((n + 1))
  done
  git tag "$tag" || exit 1
fi

if [ "$mode" = "keep-notes" ]; then
  find archive -maxdepth 1 -type f -name '*.md' | while IFS= read -r note; do
    target="raw/$(basename "$note")"
    if [ -e "$target" ]; then
      echo "reset: $target already exists; leaving $note in archive/" >&2
    else
      git mv "$note" "$target"
    fi
  done
else
  find raw -mindepth 1 ! -name .gitkeep ! -path raw/assets -delete
  find archive -mindepth 1 ! -name .gitkeep -delete
fi

find wiki -mindepth 1 ! -path wiki/index.md -delete
find projects -mindepth 1 ! -name .gitkeep -delete
rm -f .current-project   # the selection names a project that is now gone

# Empty the index between its markers, keeping the text around them.
if [ -f wiki/index.md ] && grep -q 'TOPICS_START' wiki/index.md; then
  awk '/<!-- TOPICS_END -->/{skip=0} !skip{print} /<!-- TOPICS_START -->/{skip=1}' \
    wiki/index.md > wiki/index.md.tmp && mv wiki/index.md.tmp wiki/index.md
else
  mkdir -p wiki
  printf '# Wiki Index\n\nAll topic pages, A to Z. `/process` maintains the list between the markers.\n\n<!-- TOPICS_START -->\n<!-- TOPICS_END -->\n' > wiki/index.md
fi

mkdir -p raw/assets projects archive
touch raw/.gitkeep raw/assets/.gitkeep projects/.gitkeep archive/.gitkeep

git add -A
if git diff --cached --quiet; then
  echo "Nothing to reset; the repository was already empty."
  [ -n "$tag" ] && git tag -d "$tag" >/dev/null
  exit 0
fi
git commit -q -m "sift: reset ($mode)" || exit 1

echo "Reset complete ($mode)."
echo "Now in raw/: $(count raw -maxdepth 1 -type f -name '*.md') note(s)."
if [ -n "$tag" ]; then
  echo "Previous state is tagged $tag."
  echo "To undo this reset: git revert HEAD"
fi
