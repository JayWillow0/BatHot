#!/usr/bin/env bash
# Update one or both BatHot sites in Docker on the Aliyun server:
#
#   preflight -> git fetch + ff-only merge -> docker compose build ->
#   up -d (setup re-runs migrations and seed, both idempotent) -> health check
#
# Linux/Docker mirror of sync-and-deploy.ps1 (docs/deploy-aliyun.md). Each site is handled
# independently: one failing site does not block the other. There is no explicit stop step -
# services keep running on the old image while the new one builds, then `up -d` swaps the
# changed containers; the worker's stop_grace_period (210 s) protects in-flight paid calls.
# If a step fails, fix the cause and re-run: migrations resume (each file is one transaction).
#
# Usage: bash scripts/deploy/sync-and-deploy.sh [ind|acad|both] [--force]
# Change detection is per site: STATE_DIR/<site>.commit records what that site's containers
# were last built from. A push that changes both sites rebuilds both, and a manual
# `git pull` on the server no longer defeats detection. --force rebuilds anyway
# (env changes, suspect build cache).
set -u

ROOT="${ROOT:-/opt/bathot}"
# Per-site deploy records live OUTSIDE the checkout: one shared HEAD cannot serve two
# compose projects (after the first site merges, the second would see HEAD advanced and
# skip its build - bit us 2026-10-30: acad silently stayed on the old image).
STATE_DIR="${STATE_DIR:-/var/lib/bathot-sync}"
SITE="both"
FORCE=0
for a in "$@"; do
  case "$a" in
    ind|acad|both) SITE="$a" ;;
    --force|-f) FORCE=1 ;;
    *) echo "unknown argument: $a (expected ind|acad|both or --force)" >&2; exit 2 ;;
  esac
done
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"
APT_MIRROR="${APT_MIRROR:-mirrors.aliyun.com}"

log() { echo "[sync] $(date '+%H:%M:%S') $*"; }

# web_port <site> <env-file>: PORT from the site's env file, else the compose default.
web_port() {
  local port
  port=$(grep -E '^PORT=' "$2" | tail -1 | cut -d= -f2)
  case "$1" in ind) echo "${port:-3100}" ;; acad) echo "${port:-3200}" ;; esac
}

compose_args() {
  case "$1" in ind) echo "" ;; acad) echo "--env-file .env.acad -f docker-compose.acad.yml" ;; esac
}

wait_healthy() { # <port> <timeout-seconds>
  local port="$1" deadline=$(( $(date +%s) + ${2:-120} )) code
  while [ "$(date +%s)" -lt "$deadline" ]; do
    sleep 3
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://127.0.0.1:${port}/" || true)
    [ "$code" = "200" ] && return 0
  done
  return 1
}

summary=()
failed=()

update_site() {
  local s="$1" tag="sync:$1" env_file args port old_head new_head state_file deployed new_full
  cd "$ROOT" || return 1
  env_file=".env"; [ "$s" = acad ] && env_file=".env.acad"

  # --- Preflight ---------------------------------------------------------------
  if [ ! -d .git ]; then log "$tag FATAL: not a git checkout: $ROOT"; return 1; fi
  if [ ! -f "$env_file" ]; then log "$tag FATAL: $ROOT/$env_file missing"; return 1; fi
  local dirty
  dirty=$(git status --porcelain)
  if [ -n "$dirty" ]; then
    log "$tag FATAL: local changes under $ROOT - a deploy machine must stay clean:"
    echo "$dirty"
    log "$tag commit them upstream, or 'git checkout -- .' if you are sure they are junk."
    return 1
  fi
  port=$(web_port "$s" "$env_file")
  state_file="$STATE_DIR/$s.commit"
  mkdir -p "$STATE_DIR"
  deployed=$(cat "$state_file" 2>/dev/null || true)
  old_head=$([ -n "$deployed" ] && git rev-parse --short "$deployed" 2>/dev/null || echo unknown)
  log "$tag deployed $old_head, checkout at $(git rev-parse --short HEAD)"

  # --- Fetch + ff-only merge -----------------------------------------------------
  git fetch origin || return 1
  git merge --ff-only origin/main || return 1
  new_full=$(git rev-parse HEAD)
  new_head=$(git rev-parse --short "$new_full")
  if [ "$deployed" = "$new_full" ] && [ "$FORCE" -ne 1 ]; then
    log "$tag already deployed ($new_head)"
    summary+=("$s : $new_head (no change)")
    if wait_healthy "$port" 60; then log "$tag healthy on port $port"; else log "$tag HEALTH CHECK FAILED (no 200 on :$port)"; fi
    return 0
  fi
  if [ "$deployed" = "$new_full" ]; then log "$tag already deployed ($new_head), --force given, rebuilding"; fi
  log "$tag updating $old_head -> $new_head"

  # --- Build (old containers keep serving), then swap in ------------------------
  args="$(compose_args "$s")"
  # shellcheck disable=SC2086
  docker compose $args build --build-arg NPM_REGISTRY="$NPM_REGISTRY" --build-arg APT_MIRROR="$APT_MIRROR" || return 1
  # shellcheck disable=SC2086
  docker compose $args up -d || return 1
  echo "$new_full" > "$state_file" # record what the containers now run; health verdict below

  if wait_healthy "$port" 150; then
    log "$tag healthy on port $port"
    summary+=("$s : $old_head -> $new_head")
  else
    summary+=("$s : $old_head -> $new_head (HEALTH CHECK TIMEOUT)")
    log "$tag health check failed; recent web logs:"
    # shellcheck disable=SC2086
    docker compose $args logs web --tail 20 2>&1 | tail -20
  fi
}

if [ "$SITE" = both ]; then sites="ind acad"; else sites="$SITE"; fi
for s in $sites; do
  update_site "$s" || {
    failed+=("$s")
    log "sync:$s UPDATE ABORTED (fix the cause above and re-run; already-applied migrations are skipped)"
  }
done

echo
echo "==== sync-and-deploy summary ===="
for line in "${summary[@]:-}"; do [ -n "$line" ] && echo "  $line"; done
if [ "${#failed[@]}" -gt 0 ]; then
  echo "  FAILED: ${failed[*]}"
  exit 1
fi
