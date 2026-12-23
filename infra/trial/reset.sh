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
marker=$(dc exec -T postgres psql -U trial -d mya_store_trial -tAc "select current_database()||':'||state from trial_fixture_marker where singleton") ||
  fail 'Refusing reset: sample marker not verified'
case "$marker" in
  mya_store_trial:READY|mya_store_trial:SEEDING) ;;
  *) fail 'Refusing reset: sample marker not verified' ;;
esac
dc down -v --remove-orphans || fail 'Trial cleanup failed; inspect only the named project'
printf '%s\n' 'Only named sample trial project reset; run setup again.'
