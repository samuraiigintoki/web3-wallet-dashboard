#!/usr/bin/env bash
# Local gate before a push: the same commands the two CI jobs run, without the
# steps that need a database container or Docker. `agent-pr` runs this file.
#
#   ./scripts/verify.sh            full run (backend race suite, frontend tests and build)
#   QUICK=1 ./scripts/verify.sh    skip the slow suites (about a minute)
#
# The frontend suite's user-event tests time out at 5s when the machine is loaded (load average
# above about 10); re-run the suite before reading a timeout there as a regression.
set -uo pipefail

if [ -z "${AGENT_HEAVY:-}" ] && command -v agent-heavy >/dev/null 2>&1; then
  exec agent-heavy bash "$0" "$@"
fi

ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$ROOT" || exit 1
QUICK="${QUICK:-0}"
failed=0

step() { # step <name> <command...>
  local name="$1"
  shift
  printf '\n==> %s\n' "$name"
  if "$@"; then printf 'PASS %s\n' "$name"; else printf 'FAIL %s\n' "$name"; failed=1; fi
}

# Not run here: the CI test job's -race run with DATABASE_URL, the migration up/down cycle and
# the compose stack, which need a postgres:16 container and Docker. Run the stack with
# `docker compose up --build`.
step "gofmt (backend)" bash -c 'cd backend && out=$(gofmt -l .) && [ -z "$out" ] || { echo "needs gofmt:"; echo "$out"; exit 1; }'
step "go vet (backend)" bash -c 'cd backend && go vet ./...'
step "go build (backend)" bash -c 'cd backend && go build ./...'
step "frontend deps" bash -c 'cd frontend && { [ -d node_modules ] || npm ci; }'
step "frontend lint" bash -c 'cd frontend && npm run lint'
step "frontend typecheck" bash -c 'cd frontend && npm run typecheck'

if [ "$QUICK" = 1 ]; then
  printf '\nQUICK=1: skipping backend race suite, frontend tests and build\n'
else
  step "go test -race (backend)" bash -c 'cd backend && go test -race -count=1 -timeout 20m ./...'
  step "frontend test" bash -c 'cd frontend && npx vitest run'
  step "frontend build" bash -c 'cd frontend && npm run build'
fi

if [ "$failed" = 0 ]; then echo "ALL CHECKS PASSED"; else echo "CHECKS FAILED"; fi
exit "$failed"
