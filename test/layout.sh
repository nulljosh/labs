#!/bin/sh
# The root stays small, and no document links to something that is not there.
cd "$(dirname "$0")/.." || exit 1
bad=0
for f in $(git ls-files | grep -v /); do
	case $f in
	README.md | LICENSE | CLAUDE.md | .gitignore | go.mod | go.sum | wrangler.jsonc) ;;
	*) echo "loose file in the root: $f"; bad=1 ;;
	esac
done
for d in README.md CLAUDE.md docs/*.md .github/SECURITY.md; do
	for l in $(grep -oE '\]\([^)#]+' "$d" | sed 's/](//' | grep -v '^http'); do
		[ -e "$(dirname "$d")/$l" ] || { echo "$d: dead link $l"; bad=1; }
	done
done
[ $bad = 0 ] && echo "layout ok"
exit $bad
