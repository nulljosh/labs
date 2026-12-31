#!/usr/bin/env bash
# Puts chudflare on a Linux server, or updates it there.
#
#   deploy/up.sh root@203.0.113.5 example.com ./public you@example.com
#
# The folder is copied up and served over https. Point the name at the server
# first. Running it again updates the program and the files, and leaves the
# settings on the server alone. By running it you accept Let's Encrypt's terms.
set -euo pipefail
[ $# -ge 3 ] || { sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
SERVER=$1 HOST=$2 FOLDER=$3 EMAIL=${4:-}
[[ $HOST =~ ^[a-z0-9.-]+$ ]] || { echo "bad name: $HOST"; exit 2; }
[[ $EMAIL =~ ^[A-Za-z0-9@._+-]*$ ]] || { echo "bad email: $EMAIL"; exit 2; }
[ -f "$FOLDER/index.html" ] || { echo "$FOLDER has no index.html"; exit 2; }
HERE=$(cd "$(dirname "$0")" && pwd)

case $(ssh "$SERVER" uname -m) in
  x86_64) ARCH=amd64 ;;
  aarch64) ARCH=arm64 ;;
  *) echo "that server is not a kind this knows"; exit 1 ;;
esac
TMP=$(mktemp -d)
trap 'rm -rf "${TMP:?}"' EXIT
(cd "$HERE/.." && CGO_ENABLED=0 GOOS=linux GOARCH=$ARCH go build -trimpath -ldflags='-s -w' -o "$TMP/chudflare" ./cmd/chudflare)
cp "$HERE/chudflare.service" "$TMP/"
mkdir "$TMP/site" && (cd "$FOLDER" && tar -cf - --exclude '.git' --exclude '.env*' .) | tar -xf - -C "$TMP/site"

tar -czf - -C "$TMP" . | ssh "$SERVER" "HOST='$HOST' EMAIL='$EMAIL' bash -c '
set -e
new=\$(mktemp -d); tar -xzf - -C \$new
id chudflare >/dev/null 2>&1 || useradd --system --home /var/lib/chudflare --shell /usr/sbin/nologin chudflare
mkdir -p /var/lib/chudflare /srv/chudflare
stamp=\$(date +%s)
mv \$new/site /srv/chudflare/\$HOST-\$stamp
chmod -R a+rX /srv/chudflare/\$HOST-\$stamp
ln -sfn \$HOST-\$stamp /srv/chudflare/\$HOST.new && mv -T /srv/chudflare/\$HOST.new /srv/chudflare/\$HOST
install -m 755 \$new/chudflare /usr/local/bin/chudflare
install -m 644 \$new/chudflare.service /etc/systemd/system/chudflare.service
if [ ! -f /var/lib/chudflare/chudflare.json ]; then
  /usr/local/bin/chudflare init -config /var/lib/chudflare/chudflare.json -host \$HOST -folder /srv/chudflare/\$HOST -https -email \"\$EMAIL\"
else
  /usr/local/bin/chudflare add -config /var/lib/chudflare/chudflare.json -host \$HOST -folder /srv/chudflare/\$HOST
fi
ls -dt /srv/chudflare/\$HOST-[0-9]* | tail -n +4 | xargs -r rm -rf
chown -R chudflare:chudflare /var/lib/chudflare
systemctl daemon-reload
systemctl enable chudflare >/dev/null 2>&1
systemctl restart chudflare
sleep 2
systemctl is-active chudflare
'"
echo "https://$HOST"
echo "dashboard: ssh -L 9090:127.0.0.1:9090 $SERVER, then http://127.0.0.1:9090"
