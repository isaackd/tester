#!/usr/bin/env bash

set -euo pipefail

CACHE_DIR="${CACHE_DIR:-${PROTOMASS_SLICE_OUTPUT_DIR:-/var/cache/protomass/slices}}"
CACHE_RETENTION_DAYS="${CACHE_RETENTION_DAYS:-2}"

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

validate_retention_days() {
	if ! [[ "$CACHE_RETENTION_DAYS" =~ ^[0-9]+$ ]]; then
		fail "CACHE_RETENTION_DAYS must be a non-negative integer. Received: $CACHE_RETENTION_DAYS"
	fi
}

validate_cache_dir() {
	if [ -z "$CACHE_DIR" ]; then
		fail "CACHE_DIR must not be empty"
	fi

	local resolved_cache_dir
	resolved_cache_dir="$(realpath "$CACHE_DIR" 2>/dev/null || true)"

	if [ -z "$resolved_cache_dir" ]; then
		fail "Unable to resolve cache directory path: $CACHE_DIR"
	fi

	if [ "$resolved_cache_dir" = "/" ]; then
		fail "Refusing to operate on the filesystem root"
	fi

	CACHE_DIR="$resolved_cache_dir"
}

remove_stale_files() {
	local deleted_files
	deleted_files="$(
		find "$CACHE_DIR" -type f -mtime +"$CACHE_RETENTION_DAYS" -print -delete | wc -l | tr -d ' '
	)"

	local removed_dirs
	removed_dirs="$(
		find "$CACHE_DIR" -depth -mindepth 1 -type d -empty -print -delete | wc -l | tr -d ' '
	)"

	log "Removed $deleted_files stale file(s) and $removed_dirs empty directories from $CACHE_DIR"
}

main() {
	require_command find
	require_command wc
	validate_retention_days

	if [ -z "$CACHE_DIR" ]; then
		fail "CACHE_DIR must not be empty"
	fi

	if [ ! -d "$CACHE_DIR" ]; then
		log "Cache directory does not exist, nothing to clean: $CACHE_DIR"
		exit 0
	fi

	require_command realpath
	validate_cache_dir

	log "Cleaning cache directory $CACHE_DIR (retention: $CACHE_RETENTION_DAYS day(s))"
	remove_stale_files
	log "Cache cleanup completed successfully"
}

main "$@"
