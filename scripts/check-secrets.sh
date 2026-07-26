#!/usr/bin/env bash
#
# check-secrets.sh — planner.md Part 0.6 Step 6 / Part 3.4
#
# Two jobs:
#   1. No secret may be exposed via a VITE_-prefixed variable. Anything with
#      that prefix is bundled into the browser and readable by every visitor.
#   2. No real secret value may be committed anywhere.
#
# ⚠️ The single most dangerous mistake in this project is a VITE_-prefixed
#    SUPABASE_SERVICE_ROLE_KEY or OPENROUTER_API_KEY. One grants full database
#    access; the other grants unlimited AI spending.
#
# Exit 0 = clean. Exit 1 = a leak, and CI must fail.

set -uo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
FAILED=0

# Files we scan. Skip vendored, generated, and doc files.
SCAN_PATHS=(apps packages scripts .github)
EXCLUDES=(--exclude-dir=node_modules --exclude-dir=dist --exclude-dir=build
          --exclude-dir=.turbo --exclude-dir=coverage --exclude-dir=.git)

echo "🔍 Scanning for exposed secrets..."
echo

# ─────────────────────────────────────────────────────────────
# 1. VITE_ prefixed secrets
# ─────────────────────────────────────────────────────────────
# These names are SAFE to expose to the browser.
SAFE_VITE_VARS="VITE_API_URL|VITE_SUPABASE_URL|VITE_SUPABASE_ANON_KEY|VITE_POSTHOG_KEY|VITE_SENTRY_DSN|VITE_APP_VERSION|VITE_ENV"

# Any VITE_ variable containing one of these words is a leak.
DANGEROUS_WORDS="SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|TOKEN|API_KEY|CREDENTIAL|WEBHOOK"

echo "→ Checking for VITE_-prefixed secrets"

# Search .env.example plus all source. A dangerous word after VITE_ is fatal
# unless the full name is on the safe list.
HITS=$(grep -rEno "VITE_[A-Z0-9_]*(${DANGEROUS_WORDS})[A-Z0-9_]*" \
        "${EXCLUDES[@]}" .env.example "${SCAN_PATHS[@]}" 2>/dev/null \
       | grep -vE "(${SAFE_VITE_VARS})" || true)

if [ -n "$HITS" ]; then
  echo -e "${RED}✗ FAIL — secret exposed to the browser via a VITE_ variable:${NC}"
  echo "$HITS" | sed 's/^/    /'
  echo
  echo -e "${YELLOW}  Anything prefixed VITE_ is bundled into the client and is public.${NC}"
  echo -e "${YELLOW}  Move this to a server-only variable (drop the VITE_ prefix).${NC}"
  echo
  FAILED=1
else
  echo -e "${GREEN}  ✓ none found${NC}"
fi

# ─────────────────────────────────────────────────────────────
# 2. Committed secret values
# ─────────────────────────────────────────────────────────────
echo "→ Checking for hardcoded secret values"

# Real-world key shapes. Kept narrow to avoid false positives.
declare -a PATTERNS=(
  "sk-[a-zA-Z0-9]{32,}"                      # OpenAI
  "sk-or-v1-[a-zA-Z0-9]{32,}"                # OpenRouter
  "sk_live_[a-zA-Z0-9]{24,}"                 # Stripe live
  "whsec_[a-zA-Z0-9]{32,}"                   # Stripe webhook
  "re_[a-zA-Z0-9]{24,}"                      # Resend
  "ghp_[a-zA-Z0-9]{36}"                      # GitHub PAT
  "AIza[0-9A-Za-z_-]{35}"                    # Google API
  "eyJhbGciOi[a-zA-Z0-9_-]{20,}"             # JWT (service role keys look like this)
)

for pattern in "${PATTERNS[@]}"; do
  FOUND=$(grep -rEno "$pattern" "${EXCLUDES[@]}" \
            --exclude="*.md" --exclude="check-secrets.sh" \
            . 2>/dev/null || true)
  if [ -n "$FOUND" ]; then
    echo -e "${RED}✗ FAIL — a real secret value appears to be committed:${NC}"
    echo "$FOUND" | sed 's/^/    /' | cut -c1-120
    FAILED=1
  fi
done

[ "$FAILED" -eq 0 ] && echo -e "${GREEN}  ✓ none found${NC}"

# ─────────────────────────────────────────────────────────────
# 3. .env must never be tracked
# ─────────────────────────────────────────────────────────────
echo "→ Checking .env is not tracked by git"

if git ls-files --error-unmatch .env >/dev/null 2>&1; then
  echo -e "${RED}✗ FAIL — .env is tracked by git. Remove it:${NC}"
  echo "    git rm --cached .env"
  FAILED=1
else
  echo -e "${GREEN}  ✓ not tracked${NC}"
fi

echo
if [ "$FAILED" -eq 0 ]; then
  echo -e "${GREEN}✓ Secret check passed${NC}"
  exit 0
else
  echo -e "${RED}✗ Secret check FAILED — do not merge${NC}"
  exit 1
fi
