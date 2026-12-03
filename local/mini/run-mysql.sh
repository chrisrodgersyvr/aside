#!/bin/zsh
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; set -a; source "$ROOT/.env"; set +a
exec $HOME/.local/opt/mysql/bin/mysqld --basedir=$HOME/.local/opt/mysql --datadir=$VIDEO_DATA_DIR/mysql --bind-address=127.0.0.1 --port=3317 --mysqlx=OFF --socket=$VIDEO_DATA_DIR/mysql.sock --max_connections=300 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci --innodb-buffer-pool-size=256M --default-time-zone=+00:00
