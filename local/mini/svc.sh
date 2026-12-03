#!/bin/zsh
# Usage: svc.sh start|stop|restart|status [mysql minio mail media web]
DIR="$(cd "$(dirname "$0")" && pwd)"
RUN="$HOME/aside-data/run"; mkdir -p "$RUN" "$HOME/aside-data/logs"
ACTION="${1:-status}"; shift
SVCS=("$@"); [ ${#SVCS[@]} -eq 0 ] && SVCS=(mysql minio mail edge media web)
alive() { [ -f "$RUN/$1.pid" ] && kill -0 "$(cat "$RUN/$1.pid")" 2>/dev/null; }
stop_one() {
	alive $1 || { rm -f "$RUN/$1.pid"; return; }
	P=$(cat "$RUN/$1.pid"); pkill -TERM -P $P 2>/dev/null; kill -TERM $P 2>/dev/null; rm -f "$RUN/$1.pid"
}
start_one() {
	alive $1 && return
	nohup /bin/zsh "$DIR/keepalive.sh" $1 >/dev/null 2>&1 < /dev/null &
	echo $! > "$RUN/$1.pid"; disown
}
case "$ACTION" in
	start) for s in $SVCS; do start_one $s; done ;;
	stop) for s in ${(Oa)SVCS}; do stop_one $s; done ;;
	restart) for s in ${(Oa)SVCS}; do stop_one $s; done; sleep 2; for s in $SVCS; do start_one $s; done ;;
esac
for s in $SVCS; do alive $s && echo "$s: running" || echo "$s: stopped"; done
