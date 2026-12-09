#!/usr/bin/env bash
set -euo pipefail

. "$(dirname "$0")/lib.sh"

WRANGLER_VERSION="4.171.0"
TARGET="${1:-}"
KEYS_ROOT="${OTA_KEYS_DIR:-$HOME/.ut-dining/ota-keys}"

case "$TARGET" in
  dev)
    BUCKET=ut-dining-updates-dev
    WORKER_ENV=""
    SECRET_SUFFIX=DEV
    GH_ENV=""
    HOST=updates-dev.utdining.app
    ;;
  prod)
    BUCKET=ut-dining-updates
    WORKER_ENV=production
    SECRET_SUFFIX=PROD
    GH_ENV=app-store
    HOST=updates.utdining.app
    ;;
  *) die "usage: make ota-setup ENV=dev|prod" ;;
esac

KEYS="$KEYS_ROOT/$TARGET"
CERT_DIR="$ROOT/apps/mobile/certs/$TARGET"
wrangler() { (cd "$ROOT/apps/updates" && npx --yes "wrangler@$WRANGLER_VERSION" "$@"); }
worker() { wrangler "$@" --env="$WORKER_ENV"; }
secret() { if [[ -n "$GH_ENV" ]]; then gh secret set "$1" --env "$GH_ENV"; else gh secret set "$1"; fi; }

have gh || die "gh is not installed"
have openssl || die "openssl is not installed"
have jq || die "jq is not installed"

step "R2 bucket $BUCKET"
if wrangler r2 bucket info "$BUCKET" >/dev/null 2>&1; then
  ok "exists"
else
  (cd "$(mktemp -d)" && CI=true npx --yes "wrangler@$WRANGLER_VERSION" r2 bucket create "$BUCKET")
  ok "created"
fi
if [[ "$TARGET" == dev ]]; then
  if wrangler r2 bucket lifecycle list "$BUCKET" 2>/dev/null | grep -q expire-30d; then
    ok "dev files expire after 30 days"
  else
    wrangler r2 bucket lifecycle add "$BUCKET" expire-30d --expire-days 30 --force
    ok "dev files now expire after 30 days"
  fi
fi

step "Signing key and certificate"
if [[ -f "$KEYS/private-key.pem" ]]; then
  ok "kept the key in $KEYS"
  [[ -f "$CERT_DIR/certificate.pem" ]] || die "$CERT_DIR/certificate.pem is missing but the key exists. Restore it from git or delete $KEYS to start over (every app build signed with the old key stops taking updates)."
else
  [[ ! -f "$CERT_DIR/certificate.pem" ]] || die "$CERT_DIR/certificate.pem exists but $KEYS/private-key.pem does not. Restore the key from your backup instead of making a new one."
  mkdir -p "$KEYS" "$CERT_DIR"
  chmod 700 "$KEYS_ROOT" "$KEYS"
  (cd "$ROOT/apps/mobile" && npx expo-updates codesigning:generate \
    --key-output-directory "$KEYS" \
    --certificate-output-directory "$CERT_DIR" \
    --certificate-validity-duration-years 10 \
    --certificate-common-name "UT Dining" >/dev/null)
  chmod 600 "$KEYS"/*.pem
  ok "new key in $KEYS, certificate in apps/mobile/certs/$TARGET"
fi

step "Publish token"
if [[ -f "$KEYS/publish-token" ]]; then
  ok "kept the token in $KEYS/publish-token"
else
  (umask 077 && openssl rand -hex 32 >"$KEYS/publish-token")
  ok "new token in $KEYS/publish-token"
fi

step "Worker $HOST"
worker deploy --message "ota-setup from $(git -C "$ROOT" rev-parse --short HEAD)" >/dev/null
tr -d '\n' <"$KEYS/publish-token" | worker secret put "PUBLISH_TOKEN_$SECRET_SUFFIX" >/dev/null
ok "deployed with PUBLISH_TOKEN_$SECRET_SUFFIX"

step "GitHub secrets"
secret "OTA_PRIVATE_KEY_$SECRET_SUFFIX" <"$KEYS/private-key.pem"
tr -d '\n' <"$KEYS/publish-token" | secret "OTA_PUBLISH_TOKEN_$SECRET_SUFFIX"
ok "OTA_PRIVATE_KEY_$SECRET_SUFFIX and OTA_PUBLISH_TOKEN_$SECRET_SUFFIX${GH_ENV:+ in the $GH_ENV environment}"

step "Check"
note "waiting for https://$HOST to answer (a new domain can take a minute)"
answered=false
for _ in 1 2 3 4 5 6 7 8 9 10 11 12; do
  if curl -fsS --max-time 10 "https://$HOST/health" >/dev/null 2>&1; then
    answered=true
    break
  fi
  sleep 10
done
if [[ "$answered" == true ]]; then
  ok "https://$HOST/health answers"
else
  warn "https://$HOST/health doesn't answer yet. Try curl https://$HOST/health again in a few minutes."
fi

printf '\n%s\n' \
  "Done. Two things only you can do:" \
  "  1. Back up $KEYS (private-key.pem and publish-token) in your password manager." \
  "     Without the key, app builds that carry apps/mobile/certs/$TARGET take no more updates." \
  "  2. Commit apps/mobile/certs/$TARGET/certificate.pem (it's public), or tell Claude it's there."
