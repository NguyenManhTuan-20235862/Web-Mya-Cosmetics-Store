#!/bin/sh
# New, isolated Store bucket only. Run from the one-shot Compose setup profile.
# The administrator never enters the API, worker or realm-provision environment.
set -eu
case "${STORE_BUCKET:-}" in
  trial-private|mya-store-stage-private) ;;
  *) echo 'Refusing an unexpected Store bucket' >&2; exit 1 ;;
esac
if [ -z "${STORE_ADMIN_KEY:-}" ] || [ -z "${STORE_ADMIN_SECRET:-}" ] ||
   [ -z "${STORE_APP_KEY:-}" ] || [ -z "${STORE_APP_SECRET:-}" ] ||
   [ "$STORE_ADMIN_KEY" = "$STORE_APP_KEY" ] || [ "$STORE_ADMIN_SECRET" = "$STORE_APP_SECRET" ]; then
  echo 'Distinct storage administrator and app credentials required' >&2
  exit 1
fi
# Ephemeral CLI credentials/policy file, removed on any result; never print CLI output.
HOME="$(mktemp -d)"
export HOME
trap 'rm -rf "$HOME"' EXIT
step() {
  name="$1"; shift
  if ! "$@" >/dev/null 2>&1; then
    echo "Storage setup failed at $name" >&2
    exit 1
  fi
}
attempt=0
while ! rc alias set admin http://storage:9000 "$STORE_ADMIN_KEY" "$STORE_ADMIN_SECRET" >/dev/null 2>&1 ||
      ! rc bucket list admin/ >/dev/null 2>&1; do
  attempt=$((attempt+1))
  if [ "$attempt" -ge 60 ]; then
    echo 'Storage administrator could not connect' >&2; exit 1
  fi
  sleep 1
done
if rc bucket list "admin/$STORE_BUCKET" >/dev/null 2>&1 ||
   rc admin user info admin "$STORE_APP_KEY" >/dev/null 2>&1 ||
   rc admin policy info admin mya-store-runtime >/dev/null 2>&1; then
  echo 'Refusing to overwrite existing bucket, IAM user or policy' >&2
  exit 1
fi
# Default deny all bucket administration / listing and all other buckets.
# The runtime only operates on object keys, never on buckets or IAM.
cat > "$HOME/policy.json" <<EOF
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["s3:GetObject","s3:PutObject","s3:DeleteObject"],"Resource":["arn:aws:s3:::$STORE_BUCKET/*"]}]}
EOF
step bucket rc bucket create "admin/$STORE_BUCKET"
step policy rc admin policy create admin mya-store-runtime "$HOME/policy.json"
step user rc admin user add admin "$STORE_APP_KEY" "$STORE_APP_SECRET"
step attach rc admin policy attach admin mya-store-runtime --user "$STORE_APP_KEY"
# Newly created buckets are private by default. Probe the actual runtime credentials.
step app_alias rc alias set app http://storage:9000 "$STORE_APP_KEY" "$STORE_APP_SECRET"
printf 'synthetic-storage-setup-probe' > "$HOME/probe"
step put rc object copy "$HOME/probe" "app/$STORE_BUCKET/.mya-setup-probe"
step get rc object copy "app/$STORE_BUCKET/.mya-setup-probe" "$HOME/probe-read"
step compare cmp "$HOME/probe" "$HOME/probe-read"
step delete rc object remove "app/$STORE_BUCKET/.mya-setup-probe"
echo 'Store private bucket and scoped object principal ready.'
