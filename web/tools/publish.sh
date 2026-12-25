#!/bin/sh
# Builds the site from the committed files and publishes it: main holds the study and the source of the site, gh-pages the built files.
set -eu
cd "$(dirname "$0")/.."
npm run build >/dev/null
[ -z "$(git status --porcelain)" ] || { echo "commit first: the build changed files, or some were not committed"; git status --short; exit 1; }
sha=$(git rev-parse --short HEAD); remote=$(git remote get-url origin); out=$(mktemp -d)
git push -q origin main
git clone -q --depth 1 --branch gh-pages "$remote" "$out" 2>/dev/null || { git clone -q --depth 1 "$remote" "$out"; git -C "$out" checkout -q --orphan gh-pages; }
git -C "$out" rm -rqf . && cp -R dist/. "$out/" && touch "$out/.nojekyll" && git -C "$out" add -A
git -C "$out" -c user.name="$(git log -1 --format=%an)" -c user.email="$(git log -1 --format=%ae)" commit -qm "Site built from $sha"
git -C "$out" push -q origin gh-pages
echo "published $sha"
