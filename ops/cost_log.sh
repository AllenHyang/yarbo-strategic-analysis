#!/usr/bin/env bash
# Cost/usage telemetry per run.
# Usage: source ops/cost_log.sh
#        cost_record --model claude-sonnet-4-6 \
#                    --input-tokens 1500 --output-tokens 300 \
#                    [--cache-read-tokens 800] [--cache-write-tokens 200]
#
# Appends one JSONL record to $COST_LOG_FILE (default: ops/logs/costs.jsonl).
# Pricing constants are approximate list prices; update as needed.

COST_LOG_FILE="${COST_LOG_FILE:-ops/logs/costs.jsonl}"
mkdir -p "$(dirname "$COST_LOG_FILE")"

# Pricing per million tokens (USD)
declare -A _INPUT_PRICE=(
  [claude-opus-4-7]=15.00
  [claude-sonnet-4-6]=3.00
  [claude-haiku-4-5-20251001]=0.80
)
declare -A _OUTPUT_PRICE=(
  [claude-opus-4-7]=75.00
  [claude-sonnet-4-6]=15.00
  [claude-haiku-4-5-20251001]=4.00
)
declare -A _CACHE_READ_PRICE=(
  [claude-opus-4-7]=1.50
  [claude-sonnet-4-6]=0.30
  [claude-haiku-4-5-20251001]=0.08
)
declare -A _CACHE_WRITE_PRICE=(
  [claude-opus-4-7]=18.75
  [claude-sonnet-4-6]=3.75
  [claude-haiku-4-5-20251001]=1.00
)

cost_record() {
  local model=""
  local input_tokens=0
  local output_tokens=0
  local cache_read_tokens=0
  local cache_write_tokens=0

  while [[ $# -gt 0 ]]; do
    case "$1" in
      --model)             model="$2";             shift 2 ;;
      --input-tokens)      input_tokens="$2";      shift 2 ;;
      --output-tokens)     output_tokens="$2";     shift 2 ;;
      --cache-read-tokens) cache_read_tokens="$2"; shift 2 ;;
      --cache-write-tokens)cache_write_tokens="$2";shift 2 ;;
      *) shift ;;
    esac
  done

  local ip="${_INPUT_PRICE[$model]:-3.00}"
  local op="${_OUTPUT_PRICE[$model]:-15.00}"
  local crp="${_CACHE_READ_PRICE[$model]:-0.30}"
  local cwp="${_CACHE_WRITE_PRICE[$model]:-3.75}"

  # compute cost using awk (bc alternative for portability)
  local cost
  cost=$(awk -v it="$input_tokens" -v ot="$output_tokens" \
             -v crt="$cache_read_tokens" -v cwt="$cache_write_tokens" \
             -v ip="$ip" -v op="$op" -v crp="$crp" -v cwp="$cwp" \
    'BEGIN { printf "%.8f", (it*ip + ot*op + crt*crp + cwt*cwp) / 1000000 }')

  local ts
  ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"

  local entry
  entry="$(printf '{"timestamp":"%s","runId":"%s","agentId":"%s","model":"%s","inputTokens":%d,"outputTokens":%d,"cacheReadTokens":%d,"cacheWriteTokens":%d,"costUsd":%s}' \
    "$ts" \
    "${PAPERCLIP_RUN_ID:-}" \
    "${PAPERCLIP_AGENT_ID:-}" \
    "$model" \
    "$input_tokens" "$output_tokens" \
    "$cache_read_tokens" "$cache_write_tokens" \
    "$cost")"

  echo "$entry" >> "$COST_LOG_FILE"
  echo "$entry" >&2
}
