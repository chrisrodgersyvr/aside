#!/bin/zsh
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; set -a; source "$ROOT/.env"; set +a
export MINIO_ROOT_USER="$CAP_AWS_ACCESS_KEY" MINIO_ROOT_PASSWORD="$CAP_AWS_SECRET_KEY"
exec $HOME/.local/bin/minio server $VIDEO_DATA_DIR/minio --address 127.0.0.1:9102 --console-address 127.0.0.1:9101
