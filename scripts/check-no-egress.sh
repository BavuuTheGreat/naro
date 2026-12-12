#!/usr/bin/env bash
# Fails if code that could send data out of the deployment appears outside the allow-list.
set -euo pipefail
cd "$(dirname "$0")/.."

fail=0
report() { # label, offending lines
  if [ -n "$2" ]; then echo "no-egress: $1"; echo "$2"; fail=1; fi
}

# Java: only the opt-in local-model explainer may make HTTP calls.
java=$(grep -rnE 'RestClient|WebClient|HttpClient|URLConnection|OkHttp|RestTemplate|HttpRequest|java\.net\.http|java\.net\.Socket|new Socket\(|\.openStream\(|JdkClientHttpRequestFactory' backend/src/main \
  --include='*.java' --exclude=OllamaExplainer.java || true)
report "HTTP client in backend/src/main" "$java"

# Python: HTTP client imports, except tests and the allow-list (repo-relative paths).
hits=$(grep -rnE '^\s*(import|from)\s.*\b(requests|httpx|aiohttp|urllib3|socket|ftplib|smtplib|http\.client|urllib\.request)\b|^\s*from\s+urllib\s+import\s.*\brequest\b|^\s*from\s+http\s+import\s.*\bclient\b' data tools \
  --include='*.py' --exclude-dir=.venv --exclude-dir=tests || true)
py=""
while IFS= read -r l; do
  [ -z "$l" ] && continue
  if ! grep -vE '^\s*(#|$)' scripts/egress-allowlist.txt | grep -qxF "${l%%:*}"; then py+="$l"$'\n'; fi
done <<< "$hits"
report "HTTP client import in data/ or tools/" "${py%$'\n'}"

# Frontend: no analytics or tracking. shortcut: bare "segment" dropped, it matches prose ("road segment").
fe=$(grep -rnE '@vercel/analytics|googletagmanager|gtag\(|posthog|@segment/|segment\.(com|io)' frontend/src || true)
report "analytics in frontend/src" "$fe"

if [ "$fail" -eq 0 ]; then echo "no-egress: OK"; fi
exit "$fail"
