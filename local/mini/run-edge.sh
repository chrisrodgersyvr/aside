#!/bin/zsh
exec $HOME/.local/node/bin/node "$(cd "$(dirname "$0")" && pwd)/edge-proxy.mjs"
