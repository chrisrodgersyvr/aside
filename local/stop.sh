#!/bin/zsh
# Stops the web app, media server and Docker services. Data is kept.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
for f in local/logs/web.pid local/logs/media-server.pid; do
	[ -f "$f" ] && kill "$(cat "$f")" 2>/dev/null; rm -f "$f"
done
pkill -f "next (dev|start) -p 3100" 2>/dev/null
docker compose --env-file .env -f local/docker-compose.yml stop
echo "Stopped. Run 'colima stop' to stop the Docker VM too."
