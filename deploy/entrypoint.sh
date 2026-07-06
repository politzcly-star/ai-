#!/bin/sh
# Ensure the .od data directory is accessible from the daemon's working directory.
# The Docker volume is mounted at /app/.od, but the daemon (running from
# /app/apps/daemon) looks for /app/apps/.od. Create the symlink if missing.
if [ ! -L /app/apps/.od ] && [ ! -d /app/apps/.od ]; then
    mkdir -p /app/apps
    ln -s /app/.od /app/apps/.od
fi

exec /sbin/tini -- "$@"
