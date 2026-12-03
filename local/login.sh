#!/bin/zsh
# Logs a local test user in from the command line and leaves a cookie jar.
# Usage: local/login.sh chris@video.localhost /tmp/chris.cookies
EMAIL=$1; JAR=$2; BASE=${BASE:-http://localhost:3100}
rm -f "$JAR"
CSRF=$(curl -s -c "$JAR" "$BASE/api/auth/csrf" | python3 -c "import sys,json;print(json.load(sys.stdin)['csrfToken'])")
curl -s -b "$JAR" -c "$JAR" -o /dev/null -X POST "$BASE/api/auth/signin/email" \
  --data-urlencode "csrfToken=$CSRF" --data-urlencode "email=$EMAIL" \
  --data-urlencode "callbackUrl=$BASE/dashboard" --data-urlencode "json=true"
sleep 1
CODE=$(curl -s "http://localhost:8125/api/v1/search?query=to:$EMAIL&limit=1" | python3 -c "import sys,json,re;m=json.load(sys.stdin)['messages'][0];print(re.search(r'Code: (\d{6})',m['Snippet']).group(1))")
curl -s -b "$JAR" -c "$JAR" -o /dev/null -w "%{http_code} %{redirect_url}\n" "$BASE/api/auth/callback/email?email=$EMAIL&token=$CODE&callbackUrl=%2Fdashboard"
