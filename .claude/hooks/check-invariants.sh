#!/bin/bash
# PreToolUse hook for Bash. Before a `git commit`, checks the working tree
# against HEAD and blocks the commit (exit 2) if it would break either of
# Sift's archive invariants:
#   1. Tracked files in archive/ and raw/assets/ are never modified, renamed,
#      or deleted.
#   2. A note removed from raw/ must exist byte-for-byte in archive/.
# Anything uncommitted is still recoverable from Git, which is why the gate
# sits at commit time. Can also be run by hand: `check-invariants.sh --now`.

if [ "$1" != "--now" ]; then
  input=$(cat)
  case "$input" in
    *"git commit"*) ;;
    *) exit 0 ;;
  esac
fi

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
git rev-parse --verify -q HEAD >/dev/null || exit 0   # nothing committed yet

problems=""

# 1. Immutable paths.
changed=$(git diff --name-status --no-renames --diff-filter=MDT HEAD -- archive raw/assets)
if [ -n "$changed" ]; then
  problems="${problems}Immutable files were modified or removed (M = modified, D = deleted or renamed):
${changed}
Restore them with: git restore --staged --worktree -- <path>

"
fi

# 2. Notes removed from raw/ need an identical copy in archive/.
archived=$(find archive -type f -name '*.md' -exec git hash-object --no-filters {} + 2>/dev/null)
while IFS= read -r path; do
  [ -z "$path" ] && continue
  case "$path" in
    raw/assets/*|raw/.gitkeep) continue ;;
  esac
  blob=$(git rev-parse "HEAD:$path" 2>/dev/null) || continue
  if ! printf '%s\n' "$archived" | grep -qx "$blob"; then
    problems="${problems}${path} was removed from raw/ without a byte-identical copy in archive/.
Restore it with: git restore --staged --worktree -- ${path}
then move it with: git mv ${path} archive/

"
  fi
done <<EOF
$(git diff --name-only --no-renames --diff-filter=D HEAD -- raw)
EOF

if [ -n "$problems" ]; then
  {
    echo "Commit blocked by Sift's archive invariants (see CLAUDE.md)."
    echo
    printf '%s' "$problems"
  } >&2
  exit 2
fi
exit 0
