#!/bin/zsh
# Runs one service forever: restarts it 5 seconds after it exits. Usage: keepalive.sh <name>
NAME="$1"; DIR="$(cd "$(dirname "$0")" && pwd)"
LOG="$HOME/aside-data/logs/$NAME.log"
CHILD=""
trap '[ -n "$CHILD" ] && kill $CHILD 2>/dev/null; exit 0' TERM INT
while true; do
	echo "--- $(date '+%F %T') starting $NAME" >> "$LOG"
	/bin/zsh "$DIR/run-$NAME.sh" >> "$LOG" 2>&1 &
	CHILD=$!
	wait $CHILD
	echo "--- $(date '+%F %T') $NAME exited, restarting in 5s" >> "$LOG"
	sleep 5
done
