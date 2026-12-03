#!/bin/zsh
# Installs and loads one LaunchAgent per service. Usage: install-agents.sh [mysql minio mail media web]
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LOGS="$HOME/aside-data/logs"; mkdir -p "$LOGS" "$HOME/Library/LaunchAgents"
SVCS=("$@"); [ ${#SVCS[@]} -eq 0 ] && SVCS=(mysql minio mail edge media web)
for s in $SVCS; do
  P="$HOME/Library/LaunchAgents/com.aside.$s.plist"
  cat > "$P" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>com.aside.$s</string>
<key>ProgramArguments</key><array><string>/bin/zsh</string><string>$ROOT/local/mini/run-$s.sh</string></array>
<key>RunAtLoad</key><true/>
<key>KeepAlive</key><true/>
<key>ThrottleInterval</key><integer>5</integer>
<key>StandardOutPath</key><string>$LOGS/$s.log</string>
<key>StandardErrorPath</key><string>$LOGS/$s.log</string>
</dict></plist>
PL
  launchctl bootout gui/$(id -u)/com.aside.$s 2>/dev/null
  launchctl bootstrap gui/$(id -u) "$P" && echo "loaded $s"
done
