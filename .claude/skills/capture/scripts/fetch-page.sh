#!/bin/bash
# Downloads one web page, unmodified, to a temporary file outside the
# repository and prints that file's path. Used by /capture --full.
#
#   fetch-page.sh '<http or https URL>'
#
# Only the document itself is saved, not its images, styles, or anything a
# script would load later.
#
# Exit 0: path printed on stdout.  Exit 1: the reason is printed on stderr.

fail() { echo "$1" >&2; exit 1; }

[ $# -eq 1 ] || fail "usage: fetch-page.sh '<URL>'"
case "$1" in
  http://*|https://*) ;;
  *) fail "not an http or https URL: $1" ;;
esac

dir=$(mktemp -d "${TMPDIR:-/tmp}/sift-page.XXXXXX") || fail "could not create a temporary folder"
out="$dir/page"

if ! type=$(curl --disable --silent --show-error --fail --location --globoff --compressed \
    --proto '=http,https' --proto-redir '=http,https' \
    --max-time 60 --max-filesize 20000000 \
    --output "$out" --write-out '%{content_type}' --url "$1") || [ ! -s "$out" ]; then
  rm -f "$out"
  rmdir "$dir" 2>/dev/null
  fail "could not download $1"
fi

case "$(printf '%s' "$type" | tr '[:upper:]' '[:lower:]')" in
  text/html*|application/xhtml*) ext=html ;;
  application/pdf*) ext=pdf ;;
  text/markdown*) ext=md ;;
  text/plain*) ext=txt ;;
  application/json*) ext=json ;;
  image/png*) ext=png ;;
  image/jpeg*) ext=jpg ;;
  *)
    rm -f "$out"
    rmdir "$dir" 2>/dev/null
    fail "not a page this can save (content type: ${type:-unknown})"
    ;;
esac
mv "$out" "$out.$ext" && echo "$out.$ext"
