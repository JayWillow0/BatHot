#!/usr/bin/env bash
# Weekly off-site pull backup: stream pg_dump from the aliyun ECS containers to this Mac.
# Installed under ~/Library/LaunchAgents (com.bathot.backup-to-mac.plist), Mondays 08:30 local;
# launchd runs a missed job on next wake, so a closed lid does not skip a week.
#
# Server-side counterpart of docs/deploy-aliyun.md §3 (OSS push backup, code path kept but
# disabled): that route uploads to OSS when DB_BACKUP_STORE_* is configured; this route
# needs nothing on the server and no .env changes. Both can coexist.
#
# Restore (ind shown; acad uses bathot-acad-db-1):
#   gunzip -c .data/backups/ind-<stamp>.sql.gz \
#     | ssh bathot-aliyun 'docker exec -i bathot-ind-db-1 sh -c "dropdb -U bathot --if-exists bathot && createdb -U bathot bathot && psql -U bathot -d bathot -v ON_ERROR_STOP=1"'
# Sanity-check before restoring: gzip -t <file> && zgrep -m1 "PostgreSQL database dump" <file>
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BACKUP_DIR="$ROOT/.data/backups"
LOG="$BACKUP_DIR/backup-to-mac.log"
KEEP=8            # weekly copies per site (~2 months)
SSH_HOST="${BATHOT_SSH_HOST:-bathot-aliyun}"
SSH_OPTS=(-o ConnectTimeout=20 -o BatchMode=yes)

mkdir -p "$BACKUP_DIR"
exec >>"$LOG" 2>&1
echo "=== $(date '+%F %T') backup-to-mac start ==="

# One runner at a time (launchd already serialises its own label; this also guards manual runs).
# macOS has no flock(1); mkdir is atomic everywhere. A lock older than 6 h is leftover from a
# crashed run — reclaim it instead of staying locked out forever.
LOCK_DIR="$BACKUP_DIR/.lockdir"
if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  if [ -n "$(find "$LOCK_DIR" -maxdepth 0 -mmin +360 2>/dev/null)" ]; then
    echo "stale lock (>6h), reclaiming"
    rm -rf "$LOCK_DIR" && mkdir "$LOCK_DIR"
  else
    echo "another run holds the lock, exiting"
    exit 0
  fi
fi
trap 'rmdir "$LOCK_DIR" 2>/dev/null || true' EXIT

pull_site() { # $1=site label  $2=db container
  local site="$1" container="$2"
  local stamp dest tmp
  stamp="$(date '+%Y%m%d-%H%M%S')"
  dest="$BACKUP_DIR/${site}-${stamp}.sql.gz"
  tmp="${dest}.part"

  echo "[$site] dumping $container ..."
  if ! ssh "${SSH_OPTS[@]}" "$SSH_HOST" \
      "docker exec -i $container pg_dump -U bathot --no-owner bathot" | gzip >"$tmp"; then
    echo "[$site] FAILED (ssh/pg_dump pipeline), removing partial file"
    rm -f "$tmp"
    return 1
  fi

  # Integrity: valid gzip and a real pg_dump header (guards truncated/empty transfers).
  if ! gzip -t "$tmp" || ! zgrep -qm1 "PostgreSQL database dump" "$tmp"; then
    echo "[$site] FAILED (integrity check), removing corrupt file"
    rm -f "$tmp"
    return 1
  fi

  mv "$tmp" "$dest"
  echo "[$site] ok: $(basename "$dest") $(du -h "$dest" | cut -f1)"

  # Keep the newest $KEEP per site.
  ls -1t "$BACKUP_DIR/${site}-"*.sql.gz 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
    rm -f "$old" && echo "[$site] pruned $(basename "$old")"
  done
}

fail=0
pull_site ind  bathot-ind-db-1  || fail=1
pull_site acad bathot-acad-db-1 || fail=1

if [ "$fail" -eq 0 ]; then
  echo "=== $(date '+%F %T') all sites OK ==="
else
  echo "=== $(date '+%F %T') finished WITH FAILURES (see above) ==="
fi
exit "$fail"
