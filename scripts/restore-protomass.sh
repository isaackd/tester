#!/usr/bin/env bash

set -euo pipefail

RESTIC_ENV_FILE="${RESTIC_ENV_FILE:-/etc/protomass/restic.env}"
LIVE_TARGET="/var/lib/protomass"

log() {
	printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

fail() {
	log "ERROR: $*"
	exit 1
}

usage() {
	cat <<'EOF'
Usage: restore-protomass.sh <snapshot> <target-dir> [--allow-live-target]

Examples:
  restore-protomass.sh latest /tmp/protomass-restore
  restore-protomass.sh 8f4ab2c1 /srv/restore/protomass
  restore-protomass.sh latest /var/lib/protomass --allow-live-target
EOF
}

require_command() {
	local command_name="$1"

	if ! command -v "$command_name" >/dev/null 2>&1; then
		fail "Required command not found: $command_name"
	fi
}

load_env_file() {
	if [ ! -f "$RESTIC_ENV_FILE" ]; then
		fail "Restic environment file not found at $RESTIC_ENV_FILE"
	fi

	set -a
	# shellcheck disable=SC1090
	. "$RESTIC_ENV_FILE"
	set +a
}

require_env() {
	local env_name="$1"

	if [ -z "${!env_name:-}" ]; then
		fail "Missing required environment variable: $env_name"
	fi
}

main() {
	if [ "$#" -lt 2 ] || [ "$#" -gt 3 ]; then
		usage
		exit 1
	fi

	local snapshot_id="$1"
	local target_dir="$2"
	local allow_live_target="${3:-}"

	require_command mkdir
	require_command realpath
	require_command restic

	load_env_file

	require_env RESTIC_REPOSITORY
	require_env RESTIC_PASSWORD
	require_env AWS_ACCESS_KEY_ID
	require_env AWS_SECRET_ACCESS_KEY

	if [ -z "$target_dir" ]; then
		fail "Target directory is required"
	fi

	if [ "$allow_live_target" != "" ] && [ "$allow_live_target" != "--allow-live-target" ]; then
		fail "Unknown option: $allow_live_target"
	fi

	mkdir -p "$target_dir"

	local resolved_target
	resolved_target="$(realpath "$target_dir")"
	local resolved_live_target
	resolved_live_target="$(realpath -m "$LIVE_TARGET")"

	if [ "$allow_live_target" != "--allow-live-target" ] && {
		[ "$resolved_target" = "$resolved_live_target" ] ||
		[[ "$resolved_target" = "$resolved_live_target/"* ]]
	}; then
		fail "Refusing to restore into the live data tree at $resolved_live_target without --allow-live-target"
	fi

	log "Restoring snapshot $snapshot_id into $resolved_target"
	restic restore "$snapshot_id" --target "$resolved_target"
	log "Restore completed successfully"
}

main "$@"
