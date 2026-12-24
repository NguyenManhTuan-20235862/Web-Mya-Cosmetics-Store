#!/bin/sh
# Reset only the explicitly named, marked disposable trial; never a generic project.
set -eu
fail() { printf '%s\n' "$1" >&2; exit 1; }
[ "$#" -eq 2 ] || fail 'Usage: TRIAL_MODE=1 sh infra/trial/reset.sh <trial-env-file> mya-store-trial'
[ "${TRIAL_MODE:-}" = 1 ] && [ "$2" = mya-store-trial ] ||
  fail 'Only explicit TRIAL_MODE=1 and mya-store-trial confirmation allowed'
[ -f "$1" ] || fail 'Dedicated trial env file required'
case "$1" in
  /*) env_file=$1 ;;
  *) env_file=$PWD/$1 ;;
esac
script_dir=$(CDPATH= cd "$(dirname "$0")" && pwd -P)
dc() { docker compose --project-name mya-store-trial --env-file "$env_file" -f "$script_dir/compose.yaml" "$@"; }

names=$(docker volume ls --filter 'label=com.docker.compose.project=mya-store-trial' --format '{{.Name}}') ||
  fail 'Refusing reset: trial volume inventory unavailable'
expected=$(printf '%s\n' mya-store-trial_db mya-store-trial_identity mya-store-trial_objects mya-store-trial_public_ca mya-store-trial_tls | LC_ALL=C sort)
actual=$(printf '%s\n' "$names" | LC_ALL=C sort)
[ "$actual" = "$expected" ] || fail 'Refusing reset: unexpected or missing trial-owned volumes'
# The database name comes from the running container, so TRIAL_DB_NAME is honoured.
marker=$(dc exec -T postgres sh -c 'psql -X -v ON_ERROR_STOP=1 -U trial -d $POSTGRES_DB -tA' <"$script_dir/reset-state.sql") ||
  fail 'Refusing reset: sample state not verified; start postgres first'
printf '%s\n' "$marker" | grep -Eqx 'mya_[a-z0-9_]+_(trial|test):(READY|SEEDING|EMPTY)' ||
  fail 'Refusing reset: database is not a marked sample or an empty trial'
dc down -v --remove-orphans || fail 'Trial cleanup failed; inspect only the named project'
printf '%s\n' 'Only named sample trial project reset; run setup again.'
