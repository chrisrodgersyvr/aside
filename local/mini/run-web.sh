#!/bin/zsh
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; set -a; source "$ROOT/.env"; set +a
export PATH=$HOME/.local/bin:$HOME/.local/node/bin:$PATH
cd "$ROOT/apps/web" && exec $HOME/.local/node/bin/node ../../node_modules/next/dist/bin/next start -p 3100 -H 0.0.0.0
