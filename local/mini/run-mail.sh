#!/bin/zsh
exec $HOME/.local/bin/mailpit --smtp 127.0.0.1:1025 --listen 127.0.0.1:8126 --database $HOME/aside-data/mailpit.db
