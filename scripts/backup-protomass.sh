#!/usr/bin/env bash

set -euo pipefail

RESTIC_ENV_FILE="${RESTIC_ENV_FILE:-/etc/protomass/restic.env}"
BACKUP_SOURCE="${BACKUP_SOURCE:-/var/lib/protomass}"
APP_TAG="${APP_TAG:-protomass}"
RETENTION_DAILY="${RETENTION_DAILY:-7}"
RETENTION_WEEKLY="${RETENTION_WEEKLY:-4}"
RETENTION_MONTHLY="${RETENTION_MONTHLY:-6}"

log() {
	printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

fail() {
	log "ERROR: $*"
	exit 1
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

require_directory() {
	local directory_path="$1"

	if [ ! -d "$directory_path" ]; then
		fail "Backup source directory does not exist: $directory_path"
	fi
}

main() {
	require_command hostname
	require_command restic

	load_env_file

	require_env RESTIC_REPOSITORY
	require_env RESTIC_PASSWORD
	require_env AWS_ACCESS_KEY_ID
	require_env AWS_SECRET_ACCESS_KEY
	require_directory "$BACKUP_SOURCE"

	local backup_host="${RESTIC_HOST:-$(hostname -f 2>/dev/null || hostname)}"
	local host_tag="host-${backup_host}"

	log "Starting restic backup for $BACKUP_SOURCE"
	log "Repository: $RESTIC_REPOSITORY"
	log "Snapshot host: $backup_host"

	restic backup "$BACKUP_SOURCE" \
		--host "$backup_host" \
		--one-file-system \
		--tag "$APP_TAG" \
		--tag "$host_tag"

	log "Backup finished. Applying retention policy (${RETENTION_DAILY} daily / ${RETENTION_WEEKLY} weekly / ${RETENTION_MONTHLY} monthly)"

	restic forget \
		--prune \
		--tag "$APP_TAG" \
		--group-by host,tags,paths \
		--keep-daily "$RETENTION_DAILY" \
		--keep-weekly "$RETENTION_WEEKLY" \
		--keep-monthly "$RETENTION_MONTHLY"

	log "Restic backup and prune completed successfully"
}

main "$@"
