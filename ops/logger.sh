#!/usr/bin/env bash
# Structured JSON logger for YARA agents.
# Usage: source ops/logger.sh
#        log_info "message" [key=value ...]
#        log_warn "message" [key=value ...]
#        log_error "message" [key=value ...]
#
# Env vars consumed:
#   LOG_LEVEL    - min level to emit: debug|info|warn|error  (default: info)
#   LOG_FILE     - append-only JSONL file path               (default: ops/logs/runs.jsonl)
#   PAPERCLIP_RUN_ID   - injected by harness
#   PAPERCLIP_AGENT_ID - injected by harness

LOG_LEVEL="${LOG_LEVEL:-info}"
LOG_FILE="${LOG_FILE:-ops/logs/runs.jsonl}"

# ensure log dir exists
mkdir -p "$(dirname "$LOG_FILE")"

_level_idx() {
  case "$1" in
    debug) echo 0 ;;
    info)  echo 1 ;;
    warn)  echo 2 ;;
    error) echo 3 ;;
    *)     echo 1 ;;
  esac
}

_log_emit() {
  local level="$1"; shift
  local message="$1"; shift

  # check level gate
  local min_idx this_idx
  min_idx="$(_level_idx "$LOG_LEVEL")"
  this_idx="$(_level_idx "$level")"
  [[ "$this_idx" -lt "$min_idx" ]] && return 0

  local ts
  ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

  # build extra fields JSON fragment
  local extras=""
  for kv in "$@"; do
    local k="${kv%%=*}"
    local v="${kv#*=}"
    # escape v for JSON (basic)
    v="${v//\\/\\\\}"
    v="${v//\"/\\\"}"
    extras="${extras},\"${k}\":\"${v}\""
  done

  local entry
  entry="$(printf '{"timestamp":"%s","level":"%s","message":"%s","runId":"%s","agentId":"%s"%s}' \
    "$ts" "$level" "$message" \
    "${PAPERCLIP_RUN_ID:-}" \
    "${PAPERCLIP_AGENT_ID:-}" \
    "$extras")"

  # write to file
  echo "$entry" >> "$LOG_FILE"
  # also emit to stderr so it's visible in terminal
  echo "$entry" >&2
}

log_debug() { _log_emit debug "$@"; }
log_info()  { _log_emit info  "$@"; }
log_warn()  { _log_emit warn  "$@"; }
log_error() { _log_emit error "$@"; }
