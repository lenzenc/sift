#!/bin/bash
# SessionStart hook. Prints a one-line inbox summary, which Claude Code adds
# to the session context. Silent when the inbox is empty.

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0

total=$(find raw -maxdepth 1 -type f -name '*.md' 2>/dev/null | wc -l | tr -d ' ')
adrs=$(find raw -maxdepth 1 -type f -name '*-adr-*.md' 2>/dev/null | wc -l | tr -d ' ')

if [ "$total" -gt 0 ]; then
  line="Sift inbox: ${total} unprocessed note(s) in raw/"
  [ "$adrs" -gt 0 ] && line="${line}, including ${adrs} ADR capture(s)"
  echo "${line}. /process files them."
fi
exit 0
