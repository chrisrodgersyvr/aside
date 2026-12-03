#!/bin/zsh
# Starts the local stack: Docker services, media server, web app.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
set -a; source .env; set +a
colima status >/dev/null 2>&1 || colima start --cpu 4 --memory 6 --disk 40
mkdir -p "$VIDEO_DATA_DIR/mysql" "$VIDEO_DATA_DIR/minio" local/logs
COMPOSE=(docker compose --env-file .env -f local/docker-compose.yml)
$COMPOSE up -d --wait mysql minio mailpit || exit 1
$COMPOSE run --rm minio-setup >/dev/null
(cd packages/database && ../../node_modules/.bin/drizzle-kit push --config=drizzle.config.ts --force >/dev/null 2>&1)
(cd apps/media-server && PORT=3456 nohup bun src/index.ts > ../../local/logs/media-server.log 2>&1 & echo $! > ../../local/logs/media-server.pid)
if [ "$1" = "--prod" ]; then
	(cd apps/web && nohup ../../node_modules/.bin/next start -p 3100 > ../../local/logs/web.log 2>&1 & echo $! > ../../local/logs/web.pid)
else
	(cd apps/web && nohup ../../node_modules/.bin/next dev -p 3100 > ../../local/logs/web.log 2>&1 & echo $! > ../../local/logs/web.pid)
fi
echo "Web: $WEB_URL  Mail: http://localhost:8125  MinIO console: http://localhost:9101"
