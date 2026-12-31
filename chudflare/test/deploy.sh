#!/usr/bin/env bash
# Runs deploy/up.sh against the machine it is on, with ssh swapped for sudo.
# For a throwaway Linux box with systemd, like a CI runner. Not for your own.
set -euo pipefail
[ "${CI:-}" = true ] || { echo "only runs in CI"; exit 2; }
cd "$(dirname "$0")/.."
W=$(mktemp -d); mkdir "$W/bin" "$W/a" "$W/b"
printf '#!/bin/sh\nshift\nexec sudo sh -c "$*"\n' >"$W/bin/ssh"; chmod +x "$W/bin/ssh"
# These names are made up, so keep the real Let's Encrypt out of it.
echo "127.0.0.1 acme-v02.api.letsencrypt.org" | sudo tee -a /etc/hosts >/dev/null
export PATH="$W/bin:$PATH"
page() { curl -s -H "Host: $1" http://127.0.0.1/; }
want() { [ "$(page "$1")" = "$2" ] || { echo "FAIL: $1 said $(page "$1"), not $2"; sudo journalctl -u chudflare -n 30 --no-pager; exit 1; }; echo "PASS: $3"; }
echo one >"$W/a/index.html"; echo hush >"$W/a/.env"; echo two >"$W/b/index.html"
deploy/up.sh root@here one.example.com "$W/a" me@example.com; want one.example.com one "a fresh server serves the site"
deploy/up.sh root@here two.example.com "$W/b"; want two.example.com two "a second site joins it"; want one.example.com one "the first is still there"
echo newer >"$W/a/index.html"; deploy/up.sh root@here one.example.com "$W/a"; want one.example.com newer "an update shows up"
[ "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: one.example.com' http://127.0.0.1/.env)" = 404 ]; sudo test ! -e /srv/chudflare/one.example.com/.env
echo "PASS: the secret file was never copied"
[ "$(ps -o user= -C chudflare | sort -u)" = chudflare ]; echo "PASS: it does not run as root"
sudo kill -9 "$(pgrep -x chudflare)"; sleep 4; want one.example.com newer "it comes back after a crash"
