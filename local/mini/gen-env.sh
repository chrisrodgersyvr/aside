#!/bin/zsh
# Writes ~/work/aside/.env with fresh random secrets. Refuses to overwrite.
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/.env"
[ -e "$OUT" ] && { echo ".env exists, not touching it"; exit 0; }
HOST="${ASIDE_HOST:-127.0.0.1}"
r() { openssl rand -hex "$1"; }
umask 077
cat > "$OUT" <<ENV
NODE_ENV=production
VIDEO_DATA_DIR=$HOME/aside-data
WEB_URL=http://$HOST:3100
NEXT_PUBLIC_WEB_URL=http://$HOST:3100
NEXTAUTH_URL=http://$HOST:3100
NEXTAUTH_SECRET=$(openssl rand -base64 32)
DATABASE_ENCRYPTION_KEY=$(r 32)
DATABASE_URL=mysql://aside:$(r 16)@127.0.0.1:3317/aside
MYSQL_ROOT_PASSWORD=$(r 16)
CAP_AWS_BUCKET=aside
CAP_AWS_REGION=us-east-1
CAP_AWS_ACCESS_KEY=$(r 10)
CAP_AWS_SECRET_KEY=$(r 24)
S3_PATH_STYLE=true
S3_INTERNAL_ENDPOINT=http://127.0.0.1:9100
S3_PUBLIC_ENDPOINT=http://$HOST:9100
MEDIA_SERVER_URL=http://127.0.0.1:3456
MEDIA_SERVER_WEBHOOK_URL=http://127.0.0.1:3100
MEDIA_SERVER_WEBHOOK_SECRET=$(r 24)
TRANSCRIBE_PROVIDER=whisper
WHISPER_CLI_PATH=$HOME/aside-tools/whisper.cpp/build/bin/whisper-cli
WHISPER_MODEL_PATH=$HOME/aside-data/models/ggml-small.en.bin
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
EMAIL_FROM="Aside <aside@aside.local>"
CAP_SIGNUP_MODE=invite-only
CAP_SIGNUP_ALLOWLIST=owner@example.com,teammate@example.com
CAP_VIDEOS_DEFAULT_PUBLIC=false
SESSION_MAX_AGE_HOURS=168
NEXT_TELEMETRY_DISABLED=1
ENV
echo "wrote $OUT"
