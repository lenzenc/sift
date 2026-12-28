#!/bin/bash
# Saves the image currently on the system clipboard to a temporary file and
# prints that file's path. Used by /capture for a picture that was pasted
# into the conversation and so has no path on disk to copy from.
#
# The bytes are written exactly as the clipboard supplies them. Nothing is
# written inside the repository: the caller looks at the temporary file,
# confirms it is the picture that was pasted, and only then copies it into
# raw/assets/.
#
# Exit 0: path printed on stdout.  Exit 1: no image on the clipboard, or no
# clipboard tool available. The reason is printed on stderr.

dir=$(mktemp -d "${TMPDIR:-/tmp}/sift-clipboard.XXXXXX") || {
  echo "could not create a temporary folder" >&2
  exit 1
}

# save_macos <AppleScript class code> <extension>
save_macos() {
  local out="$dir/clipboard.$2"
  osascript >/dev/null 2>&1 <<EOF || { rm -f "$out"; return 1; }
set outFile to POSIX file "$out"
set imageData to the clipboard as «class $1»
set fileRef to open for access outFile with write permission
try
  set eof fileRef to 0
  write imageData to fileRef
  close access fileRef
on error errorMessage
  close access fileRef
  error errorMessage
end try
EOF
  [ -s "$out" ] && echo "$out"
}

# save_piped <extension> <command...>   (command writes the image to stdout)
save_piped() {
  local out="$dir/clipboard.$1"
  shift
  if "$@" >"$out" 2>/dev/null && [ -s "$out" ]; then
    echo "$out"
  else
    rm -f "$out"
    return 1
  fi
}

case "$(uname -s)" in
  Darwin)
    save_macos PNGf png && exit 0
    save_macos JPEG jpg && exit 0
    save_macos TIFF tiff && exit 0
    ;;
  *)
    if command -v wl-paste >/dev/null 2>&1; then
      save_piped png wl-paste --no-newline --type image/png && exit 0
      save_piped jpg wl-paste --no-newline --type image/jpeg && exit 0
    fi
    if command -v xclip >/dev/null 2>&1; then
      save_piped png xclip -selection clipboard -t image/png -o && exit 0
      save_piped jpg xclip -selection clipboard -t image/jpeg -o && exit 0
    fi
    ;;
esac

rmdir "$dir" 2>/dev/null
echo "no image on the clipboard (or no clipboard tool found)" >&2
exit 1
