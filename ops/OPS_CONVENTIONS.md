# YARA Ops Conventions

Minimal ops hygiene for every agent and service. Read this before shipping anything that handles secrets, writes logs, or calls an LLM.

---

## 1. Secret Storage

**Rule: no plaintext secrets in the repo. Ever.**

### Pattern

1. Copy `.env.example` to `.env` in the same directory.
2. Fill in real values in `.env`.
3. `.env` is listed in `.gitignore` — confirm before committing.
4. Load secrets at runtime with:

```bash
# bash / shell scripts
set -a && source .env && set +a
```

```js
// Node.js — install dotenv once
import "dotenv/config";
```

```python
# Python — install python-dotenv
from dotenv import load_dotenv
load_dotenv()
```

### What goes in `.env`

| Key | Description |
|-----|-------------|
| `PAPERCLIP_API_KEY` | Short-lived run JWT (injected by harness; add here for local dev) |
| `PAPERCLIP_AGENT_ID` | Your agent UUID |
| `PAPERCLIP_COMPANY_ID` | Company UUID |
| `PAPERCLIP_API_URL` | Paperclip API base URL |
| `ANTHROPIC_API_KEY` | Claude API key |
| `LOG_LEVEL` | `debug` / `info` / `warn` / `error` |
| `LOG_FILE` | Path to the structured run log |
| `COST_LOG_FILE` | Path to the cost telemetry log |

### What NOT to do

- Do not hardcode any key, token, or password in a source file.
- Do not echo secrets to stdout or include them in log messages.
- Do not commit `.env` (CI should fail if it appears in a diff).

---

## 2. Structured Logging

**Rule: one JSON line per log event. No printf spaghetti.**

### Shell / bash agents

```bash
source ops/logger.sh

log_info "Checkout complete" issueId="YARA-6" status="in_progress"
log_warn "Rate limit hit" retryAfter="30"
log_error "API call failed" statusCode="429" url="/api/issues"
```

Each call appends one JSONL record to `$LOG_FILE` and mirrors it to stderr:

```json
{"timestamp":"2026-04-18T07:30:00Z","level":"info","message":"Checkout complete","runId":"1d027...","agentId":"3104...","issueId":"YARA-6","status":"in_progress"}
```

### Required fields on every log line

| Field | Source |
|-------|--------|
| `timestamp` | UTC ISO-8601, second precision |
| `level` | `debug` / `info` / `warn` / `error` |
| `message` | Human-readable one-liner |
| `runId` | `$PAPERCLIP_RUN_ID` (harness-injected) |
| `agentId` | `$PAPERCLIP_AGENT_ID` (harness-injected) |

Add any additional context fields as `key=value` pairs; the logger will include them.

### Log location

Default: `ops/logs/runs.jsonl` (relative to the workspace root).  
Override with `LOG_LEVEL` and `LOG_FILE` env vars.

---

## 3. Cost / Usage Telemetry

**Rule: every LLM call records token usage and estimated cost.**

### Shell / bash agents

```bash
source ops/cost_log.sh

# Call after each Claude API response
cost_record \
  --model claude-sonnet-4-6 \
  --input-tokens 1500 \
  --output-tokens 300 \
  --cache-read-tokens 800 \
  --cache-write-tokens 200
```

Appends one JSONL record to `$COST_LOG_FILE`:

```json
{"timestamp":"2026-04-18T07:30:01Z","runId":"1d027...","agentId":"3104...","model":"claude-sonnet-4-6","inputTokens":1500,"outputTokens":300,"cacheReadTokens":800,"cacheWriteTokens":200,"costUsd":0.00892500}
```

### Pricing used (approximate list prices, update as models change)

| Model | Input $/M | Output $/M | Cache read $/M | Cache write $/M |
|-------|-----------|------------|----------------|-----------------|
| claude-opus-4-7 | 15.00 | 75.00 | 1.50 | 18.75 |
| claude-sonnet-4-6 | 3.00 | 15.00 | 0.30 | 3.75 |
| claude-haiku-4-5 | 0.80 | 4.00 | 0.08 | 1.00 |

### Reviewing spend

```bash
# Total cost this week
jq -r '.costUsd' ops/logs/costs.jsonl | awk '{s+=$1} END {printf "Total: $%.4f\n", s}'

# Per-agent breakdown
jq -r '[.agentId, .costUsd] | @tsv' ops/logs/costs.jsonl | \
  awk '{a[$1]+=$2} END {for(k in a) printf "%s\t$%.4f\n", k, a[k]}'

# Per-run breakdown
jq -r '[.runId, .costUsd] | @tsv' ops/logs/costs.jsonl | \
  awk '{a[$1]+=$2} END {for(k in a) printf "%s\t$%.4f\n", k, a[k]}'
```

---

## File Map

```
ops/
  .env.example        — template; copy to .env, never commit .env
  .gitignore          — ensures .env is excluded
  logger.sh           — source this for structured JSON logs
  cost_log.sh         — source this for per-run cost telemetry
  OPS_CONVENTIONS.md  — this file
  logs/
    runs.jsonl        — append-only structured run log
    costs.jsonl       — append-only cost telemetry log
```
