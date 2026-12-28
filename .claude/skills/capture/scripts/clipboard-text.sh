#!/bin/bash
# Moves long pasted text into a note without anyone retyping it. Used by
# /capture for transcripts and other long pastes.
#
#   clipboard-text.sh
#       Saves the clipboard's text to a temporary file outside the repository
#       and prints that file's path. The caller checks that it is the text
#       that was pasted before using it.
#   clipboard-text.sh --append <text file> <raw/note.md>
#       Adds the file's bytes to the end of a note that was just written.
#       Refuses any note that Git already tracks, so a saved capture cannot
#       be changed.
#
# Exit 0: done.  Exit 1: the reason is printed on stderr.

fail() { echo "$1" >&2; exit 1; }

if [ "$1" = "--append" ]; then
  [ $# -eq 3 ] || fail "usage: clipboard-text.sh --append <text file> <raw/note.md>"
  text=$2
  note=$3
  [ -s "$text" ] || fail "no text in $text"
  cd "$(dirname "$0")/../../../.." || fail "could not find the repository"
  case "$note" in
    raw/*/*|*..*) fail "not a note directly inside raw/: $note" ;;
    raw/*.md) ;;
    *) fail "not a note directly inside raw/: $note" ;;
  esac
  [ -f "$note" ] && [ ! -L "$note" ] || fail "write the note's header first: $note"
  git ls-files --error-unmatch -- "$note" >/dev/null 2>&1 && fail "already captured, not changing it: $note"
  cat -- "$text" >>"$note" || fail "could not write to $note"
  exit 0
fi

[ $# -eq 0 ] || fail "unknown argument: $1"

dir=$(mktemp -d "${TMPDIR:-/tmp}/sift-clipboard.XXXXXX") || fail "could not create a temporary folder"
out="$dir/clipboard.txt"

case "$(uname -s)" in
  Darwin)
    # Without a UTF-8 locale pbpaste damages accents and curly quotes.
    LC_ALL=en_US.UTF-8 pbpaste >"$out" 2>/dev/null
    ;;
  *)
    if command -v wl-paste >/dev/null 2>&1; then
      wl-paste --no-newline --type text >"$out" 2>/dev/null
    fi
    if [ ! -s "$out" ] && command -v xclip >/dev/null 2>&1; then
      xclip -selection clipboard -t UTF8_STRING -o >"$out" 2>/dev/null
    fi
    ;;
esac

if [ -s "$out" ]; then
  echo "$out"
  exit 0
fi
rm -f "$out"
rmdir "$dir" 2>/dev/null
fail "no text on the clipboard (or no clipboard tool found)"
