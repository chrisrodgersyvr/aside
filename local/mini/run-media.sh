#!/bin/zsh
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; set -a; source "$ROOT/.env"; set +a
export PATH=$HOME/.local/bin:$PATH PORT=3456
cd "$ROOT/apps/media-server" && exec $HOME/.local/bin/bun src/index.ts
