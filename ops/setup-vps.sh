#!/usr/bin/env bash

set -euo pipefail

ARCH="$(uname -m)"
NODE_MAJOR="${NODE_MAJOR:-24}"
PM2_USER="${PM2_USER:-${SUDO_USER:-$(logname 2>/dev/null || echo ubuntu)}}"
PM2_LOGROTATE_MAX_SIZE="${PM2_LOGROTATE_MAX_SIZE:-25M}"
PM2_LOGROTATE_RETAIN="${PM2_LOGROTATE_RETAIN:-14}"
PM2_LOGROTATE_COMPRESS="${PM2_LOGROTATE_COMPRESS:-true}"
PM2_LOGROTATE_ROTATE_INTERVAL="${PM2_LOGROTATE_ROTATE_INTERVAL:-0 0 * * *}"
PROTOMASS_APP_DIR="${PROTOMASS_APP_DIR:-/opt/protomass/app}"
PROTOMASS_ETC_DIR="${PROTOMASS_ETC_DIR:-/etc/protomass}"
PRINTER_PROFILE_SOURCE="${PRINTER_PROFILE_SOURCE:-$PROTOMASS_APP_DIR/ops/printer.ini}"
PRINTER_PROFILE_TARGET="${PRINTER_PROFILE_TARGET:-$PROTOMASS_ETC_DIR/printer.ini}"

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

quote_arg() {
    printf '%q' "$1"
}

require_root() {
    if [ "${EUID}" -ne 0 ]; then
        echo "This script must be run as root, for example: sudo bash setup-vps.sh"
        exit 1
    fi
}

require_pm2_user() {
    if ! id "$PM2_USER" >/dev/null 2>&1; then
        echo "PM2_USER '$PM2_USER' does not exist. Set PM2_USER explicitly, for example:"
        echo "  sudo PM2_USER=ubuntu bash setup-vps.sh"
        exit 1
    fi
}

run_as_pm2_user() {
    sudo -H -u "$PM2_USER" bash -lc "$1"
}

ensure_directory() {
    local path="$1"
    local mode="$2"
    local owner="$3"
    local group="$4"

    install -d -m "$mode" -o "$owner" -g "$group" "$path"
    log "Ensured directory exists: $path ($owner:$group $mode)"
}

apt_install_if_missing() {
    local packages=("$@")
    local missing=()

    for package in "${packages[@]}"; do
        if dpkg -s "$package" >/dev/null 2>&1; then
            log "$package already installed. Skipping."
        else
            missing+=("$package")
        fi
    done

    if [ "${#missing[@]}" -eq 0 ]; then
        log "All required apt packages already installed. Skipping apt install."
        return
    fi

    log "Installing missing apt packages: ${missing[*]}"
    apt-get update
    apt-get install -y "${missing[@]}"
}

install_node() {
    log "Checking Node.js and npm..."

    if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
        log "Node.js already installed: $(node --version)."
        log "npm already installed: $(npm --version). Skipping Node.js install."
        return
    fi

    log "Installing Node.js ${NODE_MAJOR}.x from NodeSource..."
    curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash -
    apt-get install -y nodejs

    log "Node.js installed: $(node --version)."
    log "npm installed: $(npm --version)."
}

install_pm2() {
    log "Checking PM2..."

    if command -v pm2 >/dev/null 2>&1; then
        log "PM2 already installed: $(pm2 --version). Skipping."
        return
    fi

    log "Installing PM2 globally..."
    npm install -g pm2@latest

    log "PM2 installed: $(pm2 --version)."
}

install_pm2_logrotate() {
    log "Checking pm2-logrotate for user '$PM2_USER'..."

    if run_as_pm2_user '[ -d "$HOME/.pm2/modules/pm2-logrotate" ]'; then
        log "pm2-logrotate already installed for user '$PM2_USER'. Skipping."
    else
        log "Installing pm2-logrotate for user '$PM2_USER'..."
        run_as_pm2_user 'pm2 install pm2-logrotate'
        log "pm2-logrotate installed for user '$PM2_USER'."
    fi
}

set_pm2_logrotate_setting() {
    local key="$1"
    local expected="$2"
    local current=""

    current="$(run_as_pm2_user "pm2 get pm2-logrotate:${key} 2>/dev/null | tail -n 1 | xargs" || true)"

    if [ "$current" = "$expected" ]; then
        log "pm2-logrotate:${key} already set to '${expected}'. Skipping."
        return
    fi

    log "Setting pm2-logrotate:${key} to '${expected}'..."
    run_as_pm2_user "pm2 set pm2-logrotate:${key} $(quote_arg "$expected")"
}

configure_pm2_logrotate() {
    log "Configuring pm2-logrotate for user '$PM2_USER'..."

    set_pm2_logrotate_setting "max_size" "$PM2_LOGROTATE_MAX_SIZE"
    set_pm2_logrotate_setting "retain" "$PM2_LOGROTATE_RETAIN"
    set_pm2_logrotate_setting "compress" "$PM2_LOGROTATE_COMPRESS"
    set_pm2_logrotate_setting "rotateInterval" "$PM2_LOGROTATE_ROTATE_INTERVAL"

    log "pm2-logrotate configuration complete."
}

# =========================
# Start
# =========================

require_root
require_pm2_user

log "Detected architecture: $ARCH"
log "Using PM2 user: $PM2_USER"
log "Using Node.js major version: $NODE_MAJOR"
log "Using app directory: $PROTOMASS_APP_DIR"
log "Using config directory: $PROTOMASS_ETC_DIR"
log "Using printer profile target: $PRINTER_PROFILE_TARGET"

# =========================
# Install prerequisites
# =========================

apt_install_if_missing curl ca-certificates gnupg restic sudo

# =========================
# Create production directories
# =========================

ensure_directory "$(dirname "$PROTOMASS_APP_DIR")" 0755 root root
ensure_directory "$PROTOMASS_APP_DIR" 0755 "$PM2_USER" "$PM2_USER"
ensure_directory "$PROTOMASS_ETC_DIR" 0750 root root

if [ -f "$PRINTER_PROFILE_SOURCE" ] && [ ! -f "$PRINTER_PROFILE_TARGET" ]; then
    install -m 0640 -o root -g root "$PRINTER_PROFILE_SOURCE" "$PRINTER_PROFILE_TARGET"
    log "Installed printer profile to $PRINTER_PROFILE_TARGET from $PRINTER_PROFILE_SOURCE"
elif [ -f "$PRINTER_PROFILE_TARGET" ]; then
    log "Printer profile already exists at $PRINTER_PROFILE_TARGET. Leaving it unchanged."
else
    log "Printer profile source not found at $PRINTER_PROFILE_SOURCE. Skipping seed copy."
fi

# =========================
# Install Node.js
# =========================

install_node

# =========================
# Install PM2
# =========================

install_pm2

# =========================
# Install and configure pm2-logrotate
# =========================

install_pm2_logrotate
configure_pm2_logrotate

# =========================
# Install PrusaSlicer
# =========================

if [ -x /usr/local/bin/PrusaSlicer ]; then
    log "PrusaSlicer already installed. Skipping."
else
    log "Downloading PrusaSlicer..."

    if [ "$ARCH" = "x86_64" ]; then
        curl -L -o /usr/local/bin/PrusaSlicer \
            https://github.com/isaackd/prusaslicer-binaries/releases/download/v2.9.3/prusa-slicer-linux-amd64

        curl -L -o /usr/local/bin/OCCTWrapper.so \
            https://github.com/isaackd/prusaslicer-binaries/releases/download/v2.9.3/OCCTWrapper-linux-amd64.so

    elif [ "$ARCH" = "aarch64" ] || [ "$ARCH" = "arm64" ]; then
        curl -L -o /usr/local/bin/PrusaSlicer \
            https://github.com/isaackd/prusaslicer-binaries/releases/download/v2.9.3/prusa-slicer-linux-arm64

        curl -L -o /usr/local/bin/OCCTWrapper.so \
            https://github.com/isaackd/prusaslicer-binaries/releases/download/v2.9.3/OCCTWrapper-linux-arm64.so

    else
        echo "Unsupported architecture: $ARCH"
        exit 1
    fi

    chmod +x /usr/local/bin/PrusaSlicer

    log "PrusaSlicer installed."
fi

# =========================
# Install stl-thumb
# =========================

if [ -x /usr/local/bin/stl-thumb ]; then
    log "stl-thumb already installed. Skipping."
else
    log "Downloading stl-thumb..."

    if [ "$ARCH" = "x86_64" ]; then
        curl -L -o /usr/local/bin/stl-thumb \
            https://github.com/isaackd/stl-thumb/releases/download/0.5.0/stl-thumb-linux-amd64

    elif [ "$ARCH" = "aarch64" ] || [ "$ARCH" = "arm64" ]; then
        curl -L -o /usr/local/bin/stl-thumb \
            https://github.com/isaackd/stl-thumb/releases/download/0.5.0/stl-thumb-linux-arm64

    else
        echo "Unsupported architecture: $ARCH"
        exit 1
    fi

    chmod +x /usr/local/bin/stl-thumb

    log "stl-thumb installed."
fi

# =========================
# Verify installs
# =========================

cat <<EOF_VERIFY

Installed binaries:
$(which node || true)
$(which npm || true)
$(which pm2 || true)
$(which PrusaSlicer || true)
$(which stl-thumb || true)
$(which restic || true)
EOF_VERIFY

log "Versions:"
node --version || true
npm --version || true
pm2 --version || true
PrusaSlicer --version || true
stl-thumb --version || true
restic version || true

log "pm2-logrotate config for user '$PM2_USER':"
run_as_pm2_user 'pm2 conf | grep -A20 pm2-logrotate || true'

log "Done."
