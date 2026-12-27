#!/usr/bin/env bash
# payNEXT host-side deploy, rollback and status.
#
#   ops/deploy/deploy.sh deploy <image-tag>   pull and start that release
#   ops/deploy/deploy.sh drain                drain and remove previous blue-green slot
#   ops/deploy/deploy.sh rollback [image-tag] return to the previous (or given) release
#   ops/deploy/deploy.sh status               show current/previous release and health
#
# DEPLOY_STRATEGY=rolling (default, used for staging) | blue-green (production).
# Releases are immutable image tags (Git SHAs); "latest" is refused.
set -euo pipefail

cd "${PAYNEXT_HOME:-$(dirname "$0")/../..}"
STATE_DIR=.release
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-180}"
DRAIN_SECONDS="${DRAIN_SECONDS:-10}"
DEPLOY_STRATEGY="${DEPLOY_STRATEGY:-rolling}"
mkdir -p "$STATE_DIR"

if [[ "$DEPLOY_STRATEGY" == "blue-green" ]]; then
  COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.blue-green.yml}"
  CONFIG_FILE="$STATE_DIR/config.env"
else
  COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
  CONFIG_FILE=".env"
fi

log() { printf '[deploy] %s\n' "$*"; }
die() { printf '[deploy] ERROR: %s\n' "$*" >&2; exit 1; }

if [[ "$DEPLOY_STRATEGY" == "blue-green" ]]; then
  if [[ -f .env ]]; then
    die ".env must not exist on disk in production; remove it and use the secret manager"
  fi
  if [[ -f "$CONFIG_FILE" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$CONFIG_FILE"
    set +a
  fi
  if [[ "${1:-}" == "deploy" || "${1:-}" == "rollback" || "${1:-}" == "drain" || "${1:-}" == "status" ]]; then
    # Inject DB_PASSWORD, JWT_SECRET, METRICS_TOKEN, etc. into memory only.
    # shellcheck disable=SC1091
    source ops/deploy/fetch-secrets.sh
    if [[ -n "${OTEL_EXPORTER_OTLP_ENDPOINT:-}" ]]; then
      export TRACING_DIRECTIVE=tracing
    fi
  fi
else
  [[ -f .env ]] || die ".env is missing; it is written by the CI deploy job"
  # Compose reads .env itself. The host-side Caddy renderer needs just the
  # public hostnames, without evaluating the secrets as shell commands.
  DOMAIN="$(sed -n 's/^DOMAIN=//p' .env)"
  WWW_DOMAIN="$(sed -n 's/^WWW_DOMAIN=//p' .env)"
  [[ -n "$DOMAIN" ]] || die "DOMAIN is missing in .env"
  export DOMAIN WWW_DOMAIN
fi

current() { cat "$STATE_DIR/current" 2>/dev/null || true; }
previous() { cat "$STATE_DIR/previous" 2>/dev/null || true; }
active_slot() { cat "$STATE_DIR/active_slot" 2>/dev/null || true; }
previous_slot() { cat "$STATE_DIR/previous_slot" 2>/dev/null || true; }
pending_drain_slot() { cat "$STATE_DIR/pending_drain_slot" 2>/dev/null || true; }

validate_tag() {
  local tag="$1"
  [[ -n "$tag" ]] || die "an image tag is required"
  [[ "$tag" != "latest" ]] || die "refusing to deploy the mutable 'latest' tag"
  [[ "$tag" =~ ^[A-Za-z0-9_.-]{1,128}$ ]] || die "invalid image tag: $tag"
}

set_env_var() {
  local key="$1" val="$2"
  touch "$CONFIG_FILE"
  if grep -q "^${key}=" "$CONFIG_FILE"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$CONFIG_FILE"
  else
    printf '%s=%s\n' "$key" "$val" >> "$CONFIG_FILE"
  fi
  export "${key}=${val}"
}

set_env_tag() {
  set_env_var "IMAGE_TAG" "$1"
}

prepare_dirs() {
  local dir
  dir="$(grep -E '^BACKUP_DIR=' "$CONFIG_FILE" 2>/dev/null | cut -d= -f2- || true)"
  dir="${dir:-${BACKUP_DIR:-./backups}}"
  mkdir -p "$dir/daily" "$dir/base" "$dir/wal"
  # The PostgreSQL server (uid 70 in the alpine image) writes archived WAL.
  chown 70:70 "$dir/wal" 2>/dev/null || true
}

# Wait until every listed service runs the expected image and reports healthy.
wait_healthy_services() {
  local tag="$1"
  shift
  local deadline=$((SECONDS + HEALTH_TIMEOUT)) service id image state
  for service in "$@"; do
    while :; do
      id="$(docker compose -f "$COMPOSE_FILE" ps -q "$service" 2>/dev/null || true)"
      image="$(docker inspect -f '{{.Config.Image}}' "$id" 2>/dev/null || echo none)"
      state="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id" 2>/dev/null || echo missing)"
      if [[ "$image" == *":$tag" && "$state" == "healthy" ]]; then
        log "$service is healthy on $tag"
        break
      fi
      if (( SECONDS >= deadline )); then
        log "$service did not become healthy on $tag (image: $image, state: $state)"
        return 1
      fi
      sleep 3
    done
  done
}

registry() {
  local reg
  reg="$(grep -E '^IMAGE_REGISTRY=' "$CONFIG_FILE" 2>/dev/null | cut -d= -f2- || true)"
  echo "${reg:-${IMAGE_REGISTRY:-paynext}}"
}

# Use images already on the host (e.g. the previous release during a
# rollback) and pull only what is missing.
ensure_images() {
  local tag="$1" component ref
  for component in api web; do
    ref="$(registry)/paynext-${component}:${tag}"
    if docker image inspect "$ref" >/dev/null 2>&1; then
      log "using local image $ref"
    else
      log "pulling $ref"
      docker pull --quiet "$ref" >/dev/null || { log "image pull failed for $ref"; return 1; }
    fi
  done
}

render_caddyfile() {
  local env_name="$1"
  if [[ -x ops/caddy/render-caddyfile.sh && -f Caddyfile.template ]]; then
    ENVIRONMENT="$env_name" ./ops/caddy/render-caddyfile.sh Caddyfile || return 1
  fi
}

write_upstream_snippets() {
  local api_up="$1" web_up="$2"
  local dir="ops/caddy/upstreams"
  mkdir -p "$dir"
  cat > "${dir}/api.caddy.tmp" <<EOF
reverse_proxy ${api_up} {
	lb_try_duration 2s
	lb_try_interval 250ms
	health_uri /healthz
	health_interval 10s
}
EOF
  cat > "${dir}/web.caddy.tmp" <<EOF
reverse_proxy ${web_up}
EOF
  mv "${dir}/api.caddy.tmp" "${dir}/api.caddy"
  mv "${dir}/web.caddy.tmp" "${dir}/web.caddy"
}

write_state_json() {
  local cur prev aslot pslot drain
  cur="$(current)"
  prev="$(previous)"
  aslot="$(active_slot)"
  pslot="$(previous_slot)"
  drain="$(pending_drain_slot)"
  python3 - "$STATE_DIR/state.json.tmp" "$cur" "$prev" "$aslot" "$pslot" "$drain" <<'PY'
import json, sys, datetime
out, cur, prev, aslot, pslot, drain = sys.argv[1:7]
with open(out, "w", encoding="utf-8") as f:
    json.dump({
        "current_tag": cur or None,
        "previous_tag": prev or None,
        "active_slot": aslot or None,
        "previous_slot": pslot or None,
        "pending_drain_slot": drain or None,
        "updated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }, f, indent=2)
    f.write("\n")
PY
  mv "$STATE_DIR/state.json.tmp" "$STATE_DIR/state.json"
}

# Start a rolling release (staging / single-slot).
start_release() {
  local tag="$1"
  validate_tag "$tag"
  set_env_tag "$tag" || return 1
  prepare_dirs || return 1
  ensure_images "$tag" || return 1
  write_upstream_snippets "api:3000" "web:80" || return 1
  render_caddyfile "${ENVIRONMENT:-staging}" || return 1
  log "starting $tag"
  IMAGE_TAG="$tag" docker compose -f "$COMPOSE_FILE" up -d --no-build --remove-orphans || { log "docker compose up failed for $tag"; return 1; }
  docker compose -f "$COMPOSE_FILE" exec -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
    || { log "Caddyfile is invalid"; return 1; }
  docker compose -f "$COMPOSE_FILE" exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
    || { log "Caddy reload failed"; return 1; }
  wait_healthy_services "$tag" api web
}

switch_caddy_upstream() {
  local slot="$1"
  set_env_var "API_UPSTREAM" "api-${slot}:3000"
  set_env_var "WEB_UPSTREAM" "web-${slot}:80"
  write_upstream_snippets "api-${slot}:3000" "web-${slot}:80" || return 1
  render_caddyfile "${ENVIRONMENT:-production}" || return 1
  log "switching Caddy upstream to slot '$slot' (api-${slot}:3000, web-${slot}:80)"
  if [[ -n "$(docker compose -f "$COMPOSE_FILE" ps -q caddy 2>/dev/null || true)" ]]; then
    docker compose -f "$COMPOSE_FILE" exec -T caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
      || { log "Caddyfile validation failed for slot $slot"; return 1; }
    docker compose -f "$COMPOSE_FILE" exec -T caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 \
      || { log "Caddy reload failed for slot $slot"; return 1; }
  else
    docker compose -f "$COMPOSE_FILE" up -d --no-build --no-deps caddy || return 1
  fi
}

drain_slot() {
  local slot="$1"
  [[ -n "$slot" ]] || return 0
  log "draining old slot '$slot' for ${DRAIN_SECONDS}s"
  sleep "$DRAIN_SECONDS"
  log "removing old slot '$slot'"
  docker compose -f "$COMPOSE_FILE" --profile "$slot" stop "api-${slot}" "web-${slot}" >/dev/null 2>&1 || true
  docker compose -f "$COMPOSE_FILE" --profile "$slot" rm -f "api-${slot}" "web-${slot}" >/dev/null 2>&1 || true
}

start_blue_green_release() {
  local tag="$1" old_slot="$2" new_slot="$3"
  local slot_var
  validate_tag "$tag"
  prepare_dirs || return 1
  ensure_images "$tag" || return 1

  slot_var="$(echo "$new_slot" | tr '[:lower:]' '[:upper:]')_IMAGE_TAG"
  set_env_var "$slot_var" "$tag"
  set_env_tag "$tag"

  # Keep serving the active slot during migrations, even if Caddy restarts.
  local serving_slot="${old_slot:-$new_slot}"
  write_upstream_snippets "api-${serving_slot}:3000" "web-${serving_slot}:80" || return 1
  render_caddyfile production || return 1
  docker compose -f "$COMPOSE_FILE" up -d --no-build db backup caddy || return 1

  # Run backward-compatible expand-contract migrations before starting the new slot.
  if [[ "${SKIP_MIGRATIONS:-false}" != "true" ]]; then
    log "running database migrations using slot '$new_slot' image ($tag)"
    docker compose -f "$COMPOSE_FILE" --profile "$new_slot" run --rm --no-deps \
      "api-${new_slot}" node src/migrate.js || { log "database migration failed for $tag"; return 1; }
  fi

  log "starting slot '$new_slot' with $tag alongside '${old_slot:-none}'"
  docker compose -f "$COMPOSE_FILE" --profile "$new_slot" up -d --no-build --no-deps \
    "api-${new_slot}" "web-${new_slot}" || return 1

  if ! wait_healthy_services "$tag" "api-${new_slot}" "web-${new_slot}"; then
    log "new slot '$new_slot' failed health check; cleaning up failed containers"
    docker compose -f "$COMPOSE_FILE" logs --tail=80 "api-${new_slot}" || true
    docker compose -f "$COMPOSE_FILE" --profile "$new_slot" stop "api-${new_slot}" "web-${new_slot}" >/dev/null 2>&1 || true
    docker compose -f "$COMPOSE_FILE" --profile "$new_slot" rm -f "api-${new_slot}" "web-${new_slot}" >/dev/null 2>&1 || true
    return 1
  fi

  switch_caddy_upstream "$new_slot" || return 1
}

prune_images() {
  local keep_current keep_previous
  keep_current="$(current)"
  keep_previous="$(previous)"
  docker image ls --format '{{.Repository}}:{{.Tag}}' \
    | grep -E "^$(registry)/paynext-(api|web):" \
    | grep -v -E ":(${keep_current:-none}|${keep_previous:-none})$" \
    | xargs -r docker image rm >/dev/null 2>&1 || true
}

cmd_deploy_blue_green() {
  local tag="$1" old old_slot new_slot
  old="$(current)"
  old_slot="$(active_slot)"
  if [[ "$old_slot" == "blue" ]]; then
    new_slot="green"
  else
    new_slot="blue"
  fi

  if start_blue_green_release "$tag" "$old_slot" "$new_slot"; then
    if [[ -n "$old_slot" && "$old_slot" != "$new_slot" ]]; then
      echo "$old_slot" > "$STATE_DIR/previous_slot"
      if [[ "${DEFER_DRAIN:-false}" == "true" ]]; then
        echo "$old_slot" > "$STATE_DIR/pending_drain_slot"
        log "deferring drain of '$old_slot' until post-deploy smoke tests pass"
      else
        drain_slot "$old_slot"
        rm -f "$STATE_DIR/pending_drain_slot"
      fi
    fi
    echo "$new_slot" > "$STATE_DIR/active_slot"
    if [[ "$tag" != "$old" ]]; then
      [[ -n "$old" ]] && echo "$old" > "$STATE_DIR/previous"
      echo "$tag" > "$STATE_DIR/current"
    fi
    echo "$(date -u +%FT%TZ) deploy-bg $tag slot=$new_slot (previous: ${old:-none} slot=${old_slot:-none})" >> "$STATE_DIR/history"
    write_state_json
    [[ "${DEFER_DRAIN:-false}" == "true" ]] || prune_images
    log "deployed $tag on slot '$new_slot'"
    return 0
  fi

  die "blue-green deploy of $tag failed; previous slot '${old_slot:-none}' remains active"
}

cmd_deploy() {
  if [[ "$DEPLOY_STRATEGY" == "blue-green" ]]; then
    cmd_deploy_blue_green "$1"
    return
  fi

  local tag="$1" old
  old="$(current)"
  if [[ "$tag" == "$old" ]]; then
    log "$tag is already current; restarting it"
  fi
  if start_release "$tag"; then
    if [[ "$tag" != "$old" ]]; then
      [[ -n "$old" ]] && echo "$old" > "$STATE_DIR/previous"
      echo "$tag" > "$STATE_DIR/current"
    fi
    echo "$(date -u +%FT%TZ) deploy $tag (previous: ${old:-none})" >> "$STATE_DIR/history"
    prune_images
    log "deployed $tag"
    return 0
  fi
  log "release $tag is unhealthy"
  docker compose -f "$COMPOSE_FILE" logs --tail=80 api || true
  if [[ -n "$old" && "$old" != "$tag" ]]; then
    log "automatic rollback to $old"
    start_release "$old" || die "rollback to $old also failed; manual intervention required"
    set_env_tag "$old"
    echo "$(date -u +%FT%TZ) auto-rollback $tag -> $old" >> "$STATE_DIR/history"
  fi
  die "deploy of $tag failed"
}

cmd_drain() {
  local slot
  slot="$(pending_drain_slot)"
  if [[ -n "$slot" ]]; then
    drain_slot "$slot"
    rm -f "$STATE_DIR/pending_drain_slot"
  fi
  write_state_json
  prune_images
}

cmd_rollback() {
  local target="${1:-$(previous)}" old
  old="$(current)"
  [[ -n "$target" ]] || die "no previous release recorded; pass an image tag explicitly"

  if [[ "$DEPLOY_STRATEGY" == "blue-green" ]]; then
    local old_slot target_slot
    old_slot="$(active_slot)"
    if [[ "$old_slot" == "blue" ]]; then
      target_slot="green"
    else
      target_slot="blue"
    fi
    log "rolling back (blue-green) from ${old:-none} ($old_slot) to $target ($target_slot)"
    start_blue_green_release "$target" "$old_slot" "$target_slot" || die "rollback to $target failed"
    [[ -n "$old_slot" && "$old_slot" != "$target_slot" ]] && drain_slot "$old_slot"
    rm -f "$STATE_DIR/pending_drain_slot"
    echo "$target_slot" > "$STATE_DIR/active_slot"
    [[ -n "$old_slot" ]] && echo "$old_slot" > "$STATE_DIR/previous_slot"
  else
    log "rolling back from ${old:-none} to $target"
    start_release "$target" || die "rollback to $target failed"
  fi

  echo "$target" > "$STATE_DIR/current"
  [[ -n "$old" && "$old" != "$target" ]] && echo "$old" > "$STATE_DIR/previous"
  echo "$(date -u +%FT%TZ) rollback ${old:-none} -> $target" >> "$STATE_DIR/history"
  write_state_json
  log "now running $target"
}

cmd_status() {
  echo "strategy: ${DEPLOY_STRATEGY}"
  echo "current:  $(current) (slot: $(active_slot))"
  echo "previous: $(previous) (slot: $(previous_slot))"
  docker compose -f "$COMPOSE_FILE" ps
}

case "${1:-}" in
  deploy) cmd_deploy "${2:-}" ;;
  drain) cmd_drain ;;
  rollback) cmd_rollback "${2:-}" ;;
  status) cmd_status ;;
  *) echo "usage: $0 {deploy <tag>|drain|rollback [tag]|status}" >&2; exit 2 ;;
esac
