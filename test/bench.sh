#!/usr/bin/env bash
# Same box, same origin, same load for everyone. Needs nginx, varnishd, caddy,
# wrk, curl and go. Writes a markdown table to stdout.
set -euo pipefail
cd "$(dirname "$0")/.."
W=$(mktemp -d)
chmod 755 "$W"
trap 'kill $(jobs -p) 2>/dev/null || true; [ -f "$W/varnish.pid" ] && kill "$(cat "$W/varnish.pid")" 2>/dev/null || true' EXIT
DUR=${DUR:-10s}
go build -o "$W/chudflare" ./cmd/chudflare
mkdir "$W/www"
head -c 1024 /dev/zero | tr '\0' a >"$W/www/small.txt"
printf '<!doctype html><title>page</title>an ordinary page' >"$W/www/page.html"
head -c 102400 /dev/zero | tr '\0' a >"$W/www/big.txt"

cat >"$W/origin.conf" <<CONF
daemon off; pid $W/origin.pid; error_log $W/origin.err; worker_processes 2;
events {}
http { access_log off; default_type text/plain; client_body_temp_path $W/tmp_origin;
  server { listen 127.0.0.1:9000; root $W/www; 
    location / { add_header Cache-Control "max-age=5"; }
    location = /page.html { default_type text/html; add_header Cache-Control "public, max-age=0, must-revalidate"; } } }
CONF
cat >"$W/cache.conf" <<CONF
daemon off; pid $W/cache.pid; error_log $W/cache.err; worker_processes auto;
events { worker_connections 4096; }
http { access_log off; proxy_cache_path $W/ngx keys_zone=c:10m;
  proxy_temp_path $W/tmp_proxy; client_body_temp_path $W/tmp_body;
  upstream o { server 127.0.0.1:9000; keepalive 64; }
  server { listen 127.0.0.1:9002; location / {
    proxy_http_version 1.1; proxy_set_header Connection "";
    proxy_cache c; proxy_cache_use_stale error timeout updating http_502 http_503 http_504;
    proxy_pass http://o; } } }
CONF
printf 'vcl 4.1;\nbackend default { .host = "127.0.0.1"; .port = "9000"; }\nsub vcl_backend_response { set beresp.grace = 24h; }\n' >"$W/default.vcl"
printf '{\n admin off\n auto_https off\n}\nhttp://127.0.0.1:9004 {\n reverse_proxy 127.0.0.1:9000\n}\n' >"$W/Caddyfile"
printf '{"listen":"127.0.0.1:9001","admin":"127.0.0.1:9091","cache_mb":64,"sites":[{"host":"*","origin":"http://127.0.0.1:9000","cache":true,"keep_pages":true}]}' >"$W/chud.json"

nginx -c "$W/origin.conf" & ORIGIN=$!
nginx -c "$W/cache.conf" &
"$W/chudflare" run -config "$W/chud.json" >"$W/chud.log" 2>&1 & CHUD=$!
varnishd -F -a 127.0.0.1:9003 -f "$W/default.vcl" -n "$W/varnish" -P "$W/varnish.pid" -s malloc,64m >"$W/varnish.log" 2>&1 &
caddy run --config "$W/Caddyfile" --adapter caddyfile >"$W/caddy.log" 2>&1 &
for p in 9000 9001 9002 9003 9004; do
  for _ in $(seq 50); do curl -sf "http://127.0.0.1:$p/small.txt" >/dev/null && break; sleep 0.2; done
  curl -sf "http://127.0.0.1:$p/small.txt" >/dev/null || { echo "port $p never answered" >&2; cat "$W"/*.log "$W"/*.err >&2; exit 1; }
done

load() { # port file
  wrk -t2 -c64 -d"$DUR" --latency -H 'Accept-Encoding: identity' "http://127.0.0.1:$1/$2" >"$W/wrk.txt"
  if grep -q 'Non-2xx' "$W/wrk.txt"; then echo "errors from port $1" >&2; cat "$W/wrk.txt" >&2; fi
  awk '/Requests\/sec/{r=$2} $1=="99%"{p=$2} END{printf "| %s | %s |", r, p}' "$W/wrk.txt"
}

echo "## Speed ($(nproc) cores, wrk 64 connections, $DUR each)"
echo
echo "| server | file | requests/sec | p99 latency |"
echo "|---|---|---|---|"
for f in small.txt big.txt; do
  for s in "chudflare:9001" "nginx proxy_cache:9002" "Varnish:9003" "Caddy (no cache):9004"; do
    echo "| ${s%:*} | $f $(load "${s#*:}" "$f")"
  done
done

echo
echo "## Origin dies"
echo
echo "Both files were cached for 5 seconds, the origin was killed, and 20 seconds passed."
echo
echo "page.html is sent the way static hosts send pages: \`public, max-age=0, must-revalidate\`. nginx and Varnish run with their normal rules for that header; both could be told to ignore it."
echo
echo "| server | small.txt | big.txt | page.html |"
echo "|---|---|---|---|"
for p in 9001 9002 9003 9004; do curl -sf "http://127.0.0.1:$p/small.txt" >/dev/null; curl -sf "http://127.0.0.1:$p/big.txt" >/dev/null; curl -sf "http://127.0.0.1:$p/page.html" >/dev/null; done
kill "$ORIGIN"; sleep 20
for s in "chudflare:9001" "nginx proxy_cache:9002" "Varnish:9003" "Caddy (no cache):9004"; do
  a=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://127.0.0.1:${s#*:}/small.txt" || true)
  b=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://127.0.0.1:${s#*:}/big.txt" || true)
  c=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://127.0.0.1:${s#*:}/page.html" || true)
  echo "| ${s%:*} | $a | $b | $c |"
done

echo
echo "## Memory"
echo
echo "chudflare resident memory after the load: $(awk '/VmRSS/{printf "%.0f MB", $2/1024}' /proc/$CHUD/status)"

echo
echo "## What a visitor downloads to prove they are human"
echo
kill "$CHUD"; wait "$CHUD" 2>/dev/null || true
printf '{"listen":"127.0.0.1:9001","admin":"127.0.0.1:9091","sites":[{"host":"*","origin":"http://127.0.0.1:9000","under_attack":true}]}' >"$W/check.json"
"$W/chudflare" run -config "$W/check.json" >"$W/chud.log" 2>&1 &
sleep 1
ours=$(curl -s -o "$W/check.html" -H 'Accept: text/html' -w '%{size_download}' http://127.0.0.1:9001/)
grep -q 'checking visitors' "$W/check.html" || { echo "that was not the check page" >&2; cat "$W/check.html" >&2; exit 1; }
cf=$(curl -sL --compressed -o /dev/null -w '%{size_download}' https://challenges.cloudflare.com/turnstile/v0/api.js || echo 0)
echo "| check | bytes over the wire |"
echo "|---|---|"
echo "| chudflare, whole page, uncompressed | $ours |"
echo "| Cloudflare Turnstile, loader script only, compressed | $cf |"
