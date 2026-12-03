#!/bin/zsh
# Builds the web app and restarts it. Only one build runs at a time (memory); others wait for the lock.
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOCK="$HOME/aside-data/run/build.lock"; mkdir -p "$HOME/aside-data/run"
for i in {1..120}; do
	if mkdir "$LOCK" 2>/dev/null; then break; fi
	if [ -f "$LOCK/pid" ] && ! kill -0 "$(cat "$LOCK/pid")" 2>/dev/null; then rm -rf "$LOCK"; fi
	sleep 5
done
[ -d "$LOCK" ] || { echo "could not get build lock"; exit 2; }
echo $$ > "$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT
set -a; source "$ROOT/.env"; set +a
export NODE_OPTIONS=--max-old-space-size=3072
cd "$ROOT/apps/web"
LOG="$HOME/aside-data/logs/build-last.log"
"$ROOT/node_modules/.bin/next" build --turbopack > "$LOG" 2>&1
RC=$?
if [ $RC -ne 0 ]; then grep -vE "source map|crates/swc|localstorage|trace-warnings|claude-code-hint|^\s*$" "$LOG" | grep -iE "error|fail|cannot|not found|Module" | head -15; echo "BUILD FAILED"; exit 1; fi
"$ROOT/local/mini/svc.sh" restart web > /dev/null
for i in {1..30}; do curl -s -o /dev/null -m 3 http://127.0.0.1:3100/login && break; sleep 2; done
echo "BUILD OK, web restarted"
