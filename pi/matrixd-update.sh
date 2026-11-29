#!/bin/bash
# Downloads the latest Raspberry Pi build of matrixd and matrix-pi from the
# repo's `pi-latest` GitHub release (built by .github/workflows/pi-release.yml)
# and, when it is newer than what's installed, installs it and restarts
# matrixd. If the new build doesn't come up, the previous binaries are put back.
# Nothing is compiled on the Pi.
#
# Run by matrixd-update.timer. Run once by hand with:
#   sudo systemctl start matrixd-update && journalctl -u matrixd-update -f
set -euo pipefail

RELEASE_URL=${RELEASE_URL:-https://github.com/rbrick/dotmatrix-vibes/releases/download/pi-latest}
STATE_DIR=${STATE_DIR:-/var/lib/matrixd-update}
BIN_DIR=/usr/local/bin
INSTALLED="$STATE_DIR/installed-commit"
TARBALL=matrixd-pi-arm64.tar.gz

log() { echo "matrixd-update: $*"; }
get() { curl -fsSL --retry 3 --max-time 300 "$@"; }

mkdir -p "$STATE_DIR"
# Left over from when the updater built from source.
rm -rf "$STATE_DIR/src" "$STATE_DIR/gopath" "$STATE_DIR/gocache"

# version.txt is "<commit> <sha256 of the tarball>".
read -r latest sum < <(get "$RELEASE_URL/version.txt")
current=$(cat "$INSTALLED" 2>/dev/null || true)
if [ "$latest" = "$current" ]; then
  log "up to date at ${latest:0:7}"
  exit 0
fi
log "updating ${current:0:7} -> ${latest:0:7}"

stage=$(mktemp -d "$STATE_DIR/stage.XXXXXX")
trap 'rm -rf "$stage"' EXIT
get -o "$stage/$TARBALL" "$RELEASE_URL/$TARBALL"
echo "$sum  $stage/$TARBALL" | sha256sum -c --quiet - || {
  log "download doesn't match version.txt (release still uploading?); will retry"
  exit 1
}
tar -C "$stage" -xzf "$stage/$TARBALL"
if [ "$(cat "$stage/COMMIT")" != "$latest" ]; then
  log "tarball is for $(cut -c1-7 "$stage/COMMIT"), not ${latest:0:7}; will retry"
  exit 1
fi

# Keep the running binaries so a bad update can be undone.
for f in matrixd matrix-pi; do
  [ -f "$BIN_DIR/$f" ] && cp -p "$BIN_DIR/$f" "$STATE_DIR/$f.previous"
done
install -m 0755 "$stage/matrixd" "$BIN_DIR/matrixd"
install -m 0755 "$stage/matrix-pi" "$BIN_DIR/matrix-pi"

healthy() {
  systemctl restart matrixd
  for _ in $(seq 1 20); do
    sleep 1
    systemctl is-active --quiet matrixd || continue
    curl -fsS --max-time 2 http://127.0.0.1:8080/api/state >/dev/null && return 0
  done
  return 1
}

if ! healthy; then
  log "new build failed to start; rolling back"
  for f in matrixd matrix-pi; do
    [ -f "$STATE_DIR/$f.previous" ] && install -m 0755 "$STATE_DIR/$f.previous" "$BIN_DIR/$f"
  done
  systemctl restart matrixd
  # Record the bad commit so it isn't retried every 15 minutes; the next push retries.
  echo "$latest" > "$INSTALLED"
  exit 1
fi

# Pick up changes to the service, the timer and this script from the release.
# They take effect from the next run.
changed=0
for f in matrixd.service matrixd-update.service matrixd-update.timer; do
  if ! cmp -s "$stage/$f" "/etc/systemd/system/$f"; then
    install -m 0644 "$stage/$f" "/etc/systemd/system/$f"
    changed=1
  fi
done
install -m 0755 "$stage/matrixd-update.sh" "$BIN_DIR/matrixd-update"
if [ "$changed" = 1 ]; then
  systemctl daemon-reload
  systemctl restart matrixd
fi

echo "$latest" > "$INSTALLED"
log "now running ${latest:0:7}"
