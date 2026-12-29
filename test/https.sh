#!/usr/bin/env bash
# Gets a real certificate from Pebble, the test version of Let's Encrypt.
# Needs go, curl and openssl. Nothing leaves this machine.
set -euo pipefail
cd "$(dirname "$0")/.."
W=$(mktemp -d)
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT
export GOBIN="${PEBBLE_BIN:-$W/bin}"
[ -x "$GOBIN/pebble" ] || go install github.com/letsencrypt/pebble/v2/cmd/pebble@v2.8.0
[ -x "$GOBIN/pebble-challtestsrv" ] || go install github.com/letsencrypt/pebble/v2/cmd/pebble-challtestsrv@v2.8.0
go build -o "$W/chudflare" ./cmd/chudflare

openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -days 2 -keyout "$W/ca.key" -out "$W/ca.pem" \
  -subj /CN=localhost -addext subjectAltName=DNS:localhost,IP:127.0.0.1 -addext basicConstraints=critical,CA:TRUE 2>/dev/null
cat >"$W/pebble.json" <<CONF
{"pebble":{"listenAddress":"127.0.0.1:14000","managementListenAddress":"127.0.0.1:15000","certificate":"$W/ca.pem","privateKey":"$W/ca.key","httpPort":5002,"tlsPort":5001,"ocspResponderURL":"","externalAccountBindingRequired":false}}
CONF
mkdir "$W/site" && echo "hello from a folder" >"$W/site/index.html"
cat >"$W/chud.json" <<CONF
{"listen":"127.0.0.1:5002","tls_listen":"127.0.0.1:5001","admin":"127.0.0.1:9095","auto_tls":true,"acme_url":"https://127.0.0.1:14000/dir","acme_ca":"$W/ca.pem",
 "sites":[{"host":"chud.example.com","folder":"$W/site","cache":true},{"host":"*","folder":"$W/site"}]}
CONF
"$GOBIN/pebble-challtestsrv" -defaultIPv4 127.0.0.1 -defaultIPv6 "" -http01 "" -https01 "" -tlsalpn01 "" -doh "" -dns01 127.0.0.1:8053 -management 127.0.0.1:8055 >"$W/dns.log" 2>&1 &
PEBBLE_VA_NOSLEEP=1 PEBBLE_WFE_NONCEREJECT=0 "$GOBIN/pebble" -config "$W/pebble.json" -dnsserver 127.0.0.1:8053 >"$W/pebble.log" 2>&1 &
for _ in $(seq 50); do curl -sf --cacert "$W/ca.pem" https://127.0.0.1:14000/dir >/dev/null && break; sleep 0.2; done

fail() { echo "FAIL: $1"; cat "$W/chud.log" "$W/dns.log"; grep -v handler "$W/pebble.log" | cut -c1-300 | tail -30; exit 1; }
start() { "$W/chudflare" run -config "$W/chud.json" >>"$W/chud.log" 2>&1 & CHUD=$!; }
ready() { for _ in $(seq 100); do curl -s http://127.0.0.1:9095/api/overview | grep -q '"https":"on"' && return; sleep 0.2; done; fail "no certificate"; }
at() { curl -s --cacert "$W/root.pem" --resolve "$1:5001:127.0.0.1" --resolve "$1:5002:127.0.0.1" "${@:2}"; }

sleep 1; start; ready
curl -sf --cacert "$W/ca.pem" https://127.0.0.1:15000/roots/0 >"$W/root.pem"
[ "$(at chud.example.com https://chud.example.com:5001/)" = "hello from a folder" ] || fail "https page"
echo "PASS: a certificate arrived and a browser would trust it"
[ "$(at chud.example.com -o /dev/null -w '%{http_code} %{redirect_url}' http://chud.example.com:5002/x)" = "301 https://chud.example.com:5001/x" ] || fail "redirect"
echo "PASS: http goes to https"
at stranger.example.com -o /dev/null https://stranger.example.com:5001/ && fail "a stranger's name got a certificate"
echo "PASS: names that are not ours get nothing"
before=$(grep -c 'Issued certificate' "$W/pebble.log" || true)
[ "$before" -ge 1 ] || fail "pebble says it issued nothing"
kill "$CHUD"; wait "$CHUD" 2>/dev/null || true
start; ready
[ "$(at chud.example.com https://chud.example.com:5001/)" = "hello from a folder" ] || fail "https after a restart"
[ "$(grep -c 'Issued certificate' "$W/pebble.log")" = "$before" ] || fail "a restart asked for another certificate"
echo "PASS: a restart reuses the saved certificate"
